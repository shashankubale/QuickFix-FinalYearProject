import { Router } from 'express';
import * as admin from 'firebase-admin';
import { z } from 'zod';
import { authenticate, requireRole, AuthedRequest } from '../middleware/auth';

export const servicesRouter = Router();

const serviceSchema = z.object({
	title: z.string().min(1),
	description: z.string().min(1),
	category: z.string().min(1),
	price: z.number().nonnegative(),
	availability: z.array(z.object({ date: z.string(), slots: z.array(z.string()) })).default([]),
	location: z.object({ city: z.string(), pincode: z.string(), geo: z.object({ lat: z.number(), lng: z.number() }).optional() }),
});

servicesRouter.post('/', authenticate, requireRole(['provider', 'admin']), async (req: AuthedRequest, res) => {
	try {
		const data = serviceSchema.parse(req.body);
		const providerId = req.user!.uid;
		const ref = await admin.firestore().collection('services').add({
			providerId,
			...data,
			rating: 0,
			isActive: true,
			createdAt: admin.firestore.FieldValue.serverTimestamp(),
		});
		return res.json({ id: ref.id });
	} catch (err: any) {
		return res.status(400).json({ error: err.message });
	}
});

servicesRouter.get('/', async (req, res) => {
	try {
		const { category, minPrice, maxPrice, minRating, city, pincode } = req.query as Record<string, string>;
		let query: FirebaseFirestore.Query = admin.firestore().collection('services').where('isActive', '==', true);

		if (category) query = query.where('category', '==', category);
		if (city) query = query.where('location.city', '==', city);
		if (pincode) query = query.where('location.pincode', '==', pincode);
		if (minRating) query = query.where('rating', '>=', Number(minRating));
		if (minPrice) query = query.where('price', '>=', Number(minPrice));
		if (maxPrice) query = query.where('price', '<=', Number(maxPrice));

		const snap = await query.limit(50).get();
		const results = snap.docs.map((d) => ({ serviceId: d.id, ...d.data() }));
		return res.json({ services: results });
	} catch (err: any) {
		return res.status(400).json({ error: err.message });
	}
});

servicesRouter.put('/:id', authenticate, requireRole(['provider', 'admin']), async (req: AuthedRequest, res) => {
	try {
		const id = req.params.id;
		const data = serviceSchema.partial().parse(req.body);
		const doc = await admin.firestore().collection('services').doc(id).get();
		if (!doc.exists) return res.status(404).json({ error: 'Not found' });
		const service = doc.data()!;
		if (req.user!.role !== 'admin' && service.providerId !== req.user!.uid) {
			return res.status(403).json({ error: 'Forbidden' });
		}
		await doc.ref.update({ ...data });
		return res.json({ ok: true });
	} catch (err: any) {
		return res.status(400).json({ error: err.message });
	}
});

servicesRouter.delete('/:id', authenticate, requireRole(['provider', 'admin']), async (req: AuthedRequest, res) => {
	try {
		const id = req.params.id;
		const doc = await admin.firestore().collection('services').doc(id).get();
		if (!doc.exists) return res.status(404).json({ error: 'Not found' });
		const service = doc.data()!;
		if (req.user!.role !== 'admin' && service.providerId !== req.user!.uid) {
			return res.status(403).json({ error: 'Forbidden' });
		}
		await doc.ref.delete();
		return res.json({ ok: true });
	} catch (err: any) {
		return res.status(400).json({ error: err.message });
	}
});

// Admin moderation: toggle active state
servicesRouter.put('/:id/moderate', authenticate, requireRole(['admin']), async (req: AuthedRequest, res) => {
	try {
		const id = req.params.id;
		const { isActive } = z.object({ isActive: z.boolean() }).parse(req.body);
		const doc = admin.firestore().collection('services').doc(id);
		await doc.update({ isActive });
		return res.json({ ok: true });
	} catch (err: any) {
		return res.status(400).json({ error: err.message });
	}
});