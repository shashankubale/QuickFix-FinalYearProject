import { Router } from 'express';
import * as admin from 'firebase-admin';
import Stripe from 'stripe';
import { z } from 'zod';
import { authenticate, AuthedRequest } from '../middleware/auth';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_placeholder', {
	typescript: true,
});

export const paymentsRouter = Router();

const paymentInitSchema = z.object({
	bookingId: z.string().min(1),
	amount: z.number().positive(),
	currency: z.string().default('INR'),
	method: z.enum(['card']).default('card'),
});

paymentsRouter.post('/', authenticate, async (req: AuthedRequest, res) => {
	try {
		const { bookingId, amount, currency, method } = paymentInitSchema.parse(req.body);

		const bookingDoc = await admin.firestore().collection('bookings').doc(bookingId).get();
		if (!bookingDoc.exists) return res.status(404).json({ error: 'Booking not found' });
		const booking = bookingDoc.data()!;
		if (booking.customerId !== req.user!.uid) return res.status(403).json({ error: 'Forbidden' });

		const paymentIntent = await stripe.paymentIntents.create({
			amount: Math.round(amount * 100),
			currency: currency.toLowerCase(),
			metadata: { bookingId },
			automatic_payment_methods: { enabled: true },
		});

		const payRef = await admin.firestore().collection('payments').add({
			bookingId,
			amount,
			status: 'initiated',
			method,
			stripePaymentIntentId: paymentIntent.id,
			createdAt: admin.firestore.FieldValue.serverTimestamp(),
			payerId: req.user!.uid,
			providerId: booking.providerId,
		});

		await bookingDoc.ref.update({ paymentStatus: 'initiated' });
		return res.json({ paymentId: payRef.id, clientSecret: paymentIntent.client_secret });
	} catch (err: any) {
		return res.status(400).json({ error: err.message });
	}
});

paymentsRouter.get('/:id', authenticate, async (req: AuthedRequest, res) => {
	try {
		const id = req.params.id;
		const doc = await admin.firestore().collection('payments').doc(id).get();
		if (!doc.exists) return res.status(404).json({ error: 'Not found' });
		const payment = { paymentId: doc.id, ...doc.data() } as any;
		if (
			req.user!.role !== 'admin' &&
			payment.payerId !== req.user!.uid &&
			payment.providerId !== req.user!.uid
		) return res.status(403).json({ error: 'Forbidden' });

		if (payment.stripePaymentIntentId) {
			const pi = await stripe.paymentIntents.retrieve(payment.stripePaymentIntentId);
			payment.gatewayStatus = pi.status;
		}
		return res.json(payment);
	} catch (err: any) {
		return res.status(400).json({ error: err.message });
	}
});