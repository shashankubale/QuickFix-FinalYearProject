import { Router } from "express";
import { db } from "../lib/firebase";
import { requireAuth, requireRole, AuthedRequest } from "../lib/authMiddleware";
import { parseBody, ServiceCreateSchema, ServiceUpdateSchema, ServiceQuerySchema } from "../utils/validators";

const router = Router();

// Create service (provider only)
router.post("/", requireAuth, requireRole("provider"), async (req: AuthedRequest, res) => {
  try {
    const data = parseBody(ServiceCreateSchema, req.body);
    const serviceRef = db.collection("services").doc();
    const doc = {
      serviceId: serviceRef.id,
      providerId: req.user!.uid,
      title: data.title,
      description: data.description,
      category: data.category,
      price: data.price,
      availability: data.availability || [],
      location: data.location || null,
      rating: 0,
      createdAt: Date.now(),
      approved: false,
    };
    await serviceRef.set(doc);
    res.status(201).json(doc);
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// List/filter/search services
router.get("/", async (req, res) => {
  try {
    const query = parseBody(ServiceQuerySchema, req.query);

    let ref = db.collection("services").where("approved", "==", true) as FirebaseFirestore.Query;

    if (query.category) ref = ref.where("category", "==", query.category);
    if (query.minRating) ref = ref.where("rating", ">=", query.minRating);

    if (query.location) ref = ref.where("location.city", "==", query.location);

    // Price range: Firestore requires composite indexes for multiple range filters; we handle basic cases
    if (query.minPrice !== undefined && query.maxPrice !== undefined) {
      ref = ref.where("price", ">=", query.minPrice).where("price", "<=", query.maxPrice);
    } else if (query.minPrice !== undefined) {
      ref = ref.where("price", ">=", query.minPrice);
    } else if (query.maxPrice !== undefined) {
      ref = ref.where("price", "<=", query.maxPrice);
    }

    ref = ref.orderBy("createdAt", "desc").limit(query.limit);

    const snap = await ref.get();
    const items = snap.docs.map((d) => d.data());
    res.json({ items });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Update service
router.put("/:id", requireAuth, requireRole("provider"), async (req: AuthedRequest, res) => {
  try {
    const id = req.params.id;
    const data = parseBody(ServiceUpdateSchema, req.body);
    const ref = db.collection("services").doc(id);
    const snap = await ref.get();
    if (!snap.exists) return res.status(404).json({ error: "Service not found" });
    if (snap.get("providerId") !== req.user!.uid) return res.status(403).json({ error: "Forbidden" });

    const updates: any = { ...data };
    if ("rating" in updates) delete updates.rating;
    if ("providerId" in updates) delete updates.providerId;
    updates.updatedAt = Date.now();
    updates.approved = false; // re-approval required on edit

    await ref.update(updates);
    const updated = await ref.get();
    res.json(updated.data());
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

// Delete service
router.delete("/:id", requireAuth, requireRole("provider"), async (req: AuthedRequest, res) => {
  try {
    const id = req.params.id;
    const ref = db.collection("services").doc(id);
    const snap = await ref.get();
    if (!snap.exists) return res.status(404).json({ error: "Service not found" });
    if (snap.get("providerId") !== req.user!.uid) return res.status(403).json({ error: "Forbidden" });

    await ref.delete();
    res.json({ success: true });
  } catch (err: any) {
    res.status(400).json({ error: err.message });
  }
});

export default router;