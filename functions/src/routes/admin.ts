import { Router } from 'express';
import * as admin from 'firebase-admin';
import { authenticate, requireRole, AuthedRequest } from '../middleware/auth';

export const adminRouter = Router();

adminRouter.use(authenticate, requireRole(['admin']));

adminRouter.get('/users', async (_req, res) => {
	try {
		const snap = await admin.firestore().collection('users').limit(100).get();
		return res.json({ users: snap.docs.map((d) => ({ userId: d.id, ...d.data() })) });
	} catch (err: any) {
		return res.status(400).json({ error: err.message });
	}
});

adminRouter.put('/users/:id/ban', async (req: AuthedRequest, res) => {
	try {
		const id = req.params.id;
		await admin.auth().updateUser(id, { disabled: true });
		await admin.firestore().collection('users').doc(id).update({ banned: true });
		return res.json({ ok: true });
	} catch (err: any) {
		return res.status(400).json({ error: err.message });
	}
});

adminRouter.get('/analytics', async (_req, res) => {
	try {
		const [bookingsSnap, paymentsSnap, providersSnap] = await Promise.all([
			admin.firestore().collection('bookings').get(),
			admin.firestore().collection('payments').get(),
			admin.firestore().collection('users').where('role', '==', 'provider').get(),
		]);
		const revenue = paymentsSnap.docs.reduce((sum, d) => sum + (d.data().amount || 0), 0);
		return res.json({
			totalBookings: bookingsSnap.size,
			totalRevenue: revenue,
			activeProviders: providersSnap.size,
		});
	} catch (err: any) {
		return res.status(400).json({ error: err.message });
	}
});