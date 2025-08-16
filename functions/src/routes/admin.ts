import { Router } from "express";
import { db, auth } from "../lib/firebase";
import { requireAuth, requireRole, AuthedRequest } from "../lib/authMiddleware";

const router = Router();

// List users
router.get("/users", requireAuth, requireRole("admin"), async (_req, res) => {
  try {
    const snap = await db.collection("users").limit(1000).get();
    res.json({ users: snap.docs.map((d) => ({ id: d.id, ...d.data() })) });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Ban/unban user
router.put("/users/:id/ban", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const id = req.params.id;
    const banned = !!req.body?.banned;
    await db.collection("users").doc(id).set({ banned }, { merge: true });
    await auth.updateUser(id, { disabled: banned });
    res.json({ success: true, banned });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Approve provider
router.put("/providers/:id/approve", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const id = req.params.id;
    const approved = !!req.body?.approved;
    await db.collection("users").doc(id).set({ approved }, { merge: true });
    res.json({ success: true, approved });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Moderate service (approve/reject)
router.put("/services/:id/moderate", requireAuth, requireRole("admin"), async (req, res) => {
  try {
    const id = req.params.id;
    const approved = !!req.body?.approved;
    await db.collection("services").doc(id).set({ approved }, { merge: true });
    res.json({ success: true, approved });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// Analytics
router.get("/analytics", requireAuth, requireRole("admin"), async (_req: AuthedRequest, res) => {
  try {
    const [bookingsSnap, paymentsSnap, providersSnap] = await Promise.all([
      db.collection("bookings").get(),
      db.collection("payments").where("status", "==", "succeeded").get(),
      db.collection("users").where("role", "==", "provider").where("approved", "==", true).get(),
    ]);

    const totalBookings = bookingsSnap.size;
    const revenue = paymentsSnap.docs.reduce((sum, d) => sum + (d.get("amount") || 0), 0);
    const activeProviders = providersSnap.size;

    res.json({ totalBookings, revenue, activeProviders });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;