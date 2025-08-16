import * as functions from 'firebase-functions';
import * as admin from 'firebase-admin';
import Stripe from 'stripe';
import { notifyUser } from '../services/notify';

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || 'sk_test_placeholder', {
	typescript: true,
});

export const stripeWebhook = functions.https.onRequest(async (req, res) => {
	const signature = req.headers['stripe-signature'] as string | undefined;
	const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
	if (!signature || !webhookSecret) {
		res.status(400).send('Missing signature or secret');
		return;
	}
	let event: Stripe.Event;
	try {
		event = stripe.webhooks.constructEvent(req.rawBody, signature, webhookSecret);
	} catch (err: any) {
		res.status(400).send(`Webhook Error: ${err.message}`);
		return;
	}

	try {
		if (event.type === 'payment_intent.succeeded' || event.type === 'payment_intent.payment_failed') {
			const intent = event.data.object as Stripe.PaymentIntent;
			const status = event.type === 'payment_intent.succeeded' ? 'succeeded' : 'failed';
			const payments = await admin.firestore().collection('payments').where('stripePaymentIntentId', '==', intent.id).limit(1).get();
			if (!payments.empty) {
				const payDoc = payments.docs[0];
				await payDoc.ref.update({ status, updatedAt: admin.firestore.FieldValue.serverTimestamp() });
				const pay = payDoc.data() as any;

				// Update booking paymentStatus
				if (pay.bookingId) {
					await admin.firestore().collection('bookings').doc(pay.bookingId).update({ paymentStatus: status === 'succeeded' ? 'paid' : 'failed' });
					if (status === 'succeeded') {
						await notifyUser(pay.providerId, {
							title: 'Payment Received',
							body: `You have received a payment for booking ${pay.bookingId}`,
							data: { bookingId: pay.bookingId },
						});
					}
				}
			}
		}
		res.json({ received: true });
		return;
	} catch (err: any) {
		res.status(500).json({ error: err.message });
	}
});