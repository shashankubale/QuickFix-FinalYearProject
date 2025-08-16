import { Router } from "express";
import { db } from "../lib/firebase";
import { requireAuth, requireRole, AuthedRequest } from "../lib/authMiddleware";
import { parseBody, BookingCreateSchema, BookingStatusUpdateSchema } from "../utils/validators";
import { canTransition, BookingStatus } from "../utils/roles";
import { sendPushToUser, sendEmail } from "../lib/notify";

const router = Router();

// Create booking (customer)
router.post("/", requireAuth, requireRole("customer"), async (req: AuthedRequest, res) => {
  try {
    const data = parseBody(BookingCreateSchema, req.body);
    const serviceSnap = await db.collection("services").doc(data.serviceId).get();
    if (!serviceSnap.exists) return res.status(404).json({ error: "Service not found" });
    if (serviceSnap.get("providerId") !== data.providerId) {
      return res.status(400).json({ error: "Provider mismatch" });
    }

    const bookingRef = db.collection("bookings").doc();
    const bookingDoc = {
      bookingId: bookingRef.id,
      customerId: req.user!.uid,
      providerId: data.providerId,
      serviceId: data.serviceId,
      status: "pending" as BookingStatus,
      timestamp: data.timestamp,
      paymentStatus: "unpaid",
      createdAt: Date.now(),
      notes: data.notes || null,
    };
    await bookingRef.set(bookingDoc);

    // Notify provider
    await sendPushToUser(data.providerId, "New booking request", `You have a new booking request`, {
      type: "booking_created",
      bookingId: bookingRef.id,
    });

    // Email provider
    const provider = await db.collection("users").doc(data.providerId).get();
    const customer = await db.collection("users").doc(req.user!.uid).get();
    const to = provider.get("email");
    if (to) {
      await sendEmail(
        to,
        "QuickFix: New booking request",
        `<p>Hello ${provider.get("name") || ""},</p>
         <p>You have a new booking from ${customer.get("name") || "a customer"} for service ${serviceSnap.get("title")}.</p>
         <p>Requested time: ${new Date(data.timestamp).toUTCString()}</p>`
      );
    }

    res.status(201).json(bookingDoc);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Update booking status
router.put("/:id/status", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const id = req.params.id;
    const body = parseBody(BookingStatusUpdateSchema, req.body);
    const ref = db.collection("bookings").doc(id);
    const snap = await ref.get();
    if (!snap.exists) return res.status(404).json({ error: "Booking not found" });

    const current: BookingStatus = snap.get("status");
    const next: BookingStatus = body.status;

    // Authorization: provider can move forward; customer can cancel; admin can anything
    const uid = req.user!.uid;
    const role = req.user!.role;
    const isProvider = role === "provider" && snap.get("providerId") === uid;
    const isCustomer = role === "customer" && snap.get("customerId") === uid;
    const isAdmin = role === "admin";

    if (isAdmin) {
      // allow
    } else if (isProvider) {
      if (!canTransition(current, next)) return res.status(400).json({ error: "Invalid transition" });
      if (next === "cancelled") {
        // provider can cancel only if pending or accepted
        if (!(current === "pending" || current === "accepted")) {
          return res.status(400).json({ error: "Cannot cancel at this stage" });
        }
      }
    } else if (isCustomer) {
      if (next !== "cancelled") return res.status(403).json({ error: "Customers can only cancel" });
      if (!(current === "pending" || current === "accepted")) {
        return res.status(400).json({ error: "Cannot cancel at this stage" });
      }
    } else {
      return res.status(403).json({ error: "Forbidden" });
    }

    await ref.update({ status: next, updatedAt: Date.now() });

    // Notify both parties
    await Promise.all([
      sendPushToUser(snap.get("customerId"), "Booking updated", `Status: ${next}`, { type: "booking_status", bookingId: id, status: next }),
      sendPushToUser(snap.get("providerId"), "Booking updated", `Status: ${next}`, { type: "booking_status", bookingId: id, status: next }),
    ]);

    res.json({ success: true, status: next });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Get booking details
router.get("/:id", requireAuth, async (req: AuthedRequest, res) => {
  try {
    const id = req.params.id;
    const snap = await db.collection("bookings").doc(id).get();
    if (!snap.exists) return res.status(404).json({ error: "Not found" });
    const uid = req.user!.uid;
    const role = req.user!.role;
    if (!(snap.get("customerId") === uid || snap.get("providerId") === uid || role === "admin")) {
      return res.status(403).json({ error: "Forbidden" });
    }
    res.json(snap.data());
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;