import { Router } from 'express';
import * as admin from 'firebase-admin';
import { z } from 'zod';
import { authenticate, requireRole, AuthedRequest } from '../middleware/auth';
import { notifyUser } from '../services/notify';

export const bookingsRouter = Router();

const bookingCreateSchema = z.object({
	serviceId: z.string().min(1),
	providerId: z.string().min(1),
	time: z.string().min(1),
});

bookingsRouter.post('/', authenticate, requireRole(['customer']), async (req: AuthedRequest, res) => {
	try {
		const { serviceId, providerId, time } = bookingCreateSchema.parse(req.body);
		const bookingRef = await admin.firestore().collection('bookings').add({
			customerId: req.user!.uid,
			providerId,
			serviceId,
			status: 'pending',
			timestamp: admin.firestore.FieldValue.serverTimestamp(),
			time,
			paymentStatus: 'unpaid',
		});

		// Notify provider
		await notifyUser(providerId, {
			title: 'New Booking Request',
			body: `You have a new booking request for service ${serviceId}`,
			data: { bookingId: bookingRef.id },
		});

		return res.json({ bookingId: bookingRef.id });
	} catch (err: any) {
		return res.status(400).json({ error: err.message });
	}
});

const statusSchema = z.object({ status: z.enum(['pending', 'accepted', 'in-progress', 'completed', 'cancelled']) });

bookingsRouter.put('/:id/status', authenticate, requireRole(['provider', 'admin']), async (req: AuthedRequest, res) => {
	try {
		const id = req.params.id;
		const { status } = statusSchema.parse(req.body);
		const doc = await admin.firestore().collection('bookings').doc(id).get();
		if (!doc.exists) return res.status(404).json({ error: 'Not found' });
		const booking = doc.data()!;
		if (req.user!.role !== 'admin' && booking.providerId !== req.user!.uid) return res.status(403).json({ error: 'Forbidden' });
		await doc.ref.update({ status });

		// Notify customer
		await notifyUser(booking.customerId, {
			title: 'Booking Update',
			body: `Your booking status is now ${status}`,
			data: { bookingId: id, status },
		});

		return res.json({ ok: true });
	} catch (err: any) {
		return res.status(400).json({ error: err.message });
	}
});

// Customer cancels own booking
bookingsRouter.put('/:id/cancel', authenticate, requireRole(['customer', 'admin']), async (req: AuthedRequest, res) => {
	try {
		const id = req.params.id;
		const doc = await admin.firestore().collection('bookings').doc(id).get();
		if (!doc.exists) return res.status(404).json({ error: 'Not found' });
		const booking = doc.data()!;
		if (req.user!.role !== 'admin' && booking.customerId !== req.user!.uid) return res.status(403).json({ error: 'Forbidden' });
		await doc.ref.update({ status: 'cancelled' });
		await notifyUser(booking.providerId, {
			title: 'Booking Cancelled',
			body: `Customer cancelled booking ${id}`,
			data: { bookingId: id, status: 'cancelled' },
		});
		return res.json({ ok: true });
	} catch (err: any) {
		return res.status(400).json({ error: err.message });
	}
});

bookingsRouter.get('/:id', authenticate, async (req: AuthedRequest, res) => {
	try {
		const id = req.params.id;
		const doc = await admin.firestore().collection('bookings').doc(id).get();
		if (!doc.exists) return res.status(404).json({ error: 'Not found' });
		const booking = { bookingId: doc.id, ...doc.data() } as any;
		if (
			req.user!.role !== 'admin' &&
			booking.customerId !== req.user!.uid &&
			booking.providerId !== req.user!.uid
		) {
			return res.status(403).json({ error: 'Forbidden' });
		}
		return res.json(booking);
	} catch (err: any) {
		return res.status(400).json({ error: err.message });
	}
});