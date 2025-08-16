import { Router } from "express";
import { db } from "../lib/firebase";
import { parseBody, PaymentInitSchema } from "../utils/validators";
import Stripe from "stripe";
import * as functions from "firebase-functions";

const router = Router();

const stripeSecret = process.env.STRIPE_SECRET_KEY || functions.config().stripe?.secret_key;
const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET || functions.config().stripe?.webhook_secret;
const stripe = stripeSecret ? new Stripe(stripeSecret, { apiVersion: "2024-06-20" }) : null;

router.post("/", async (req, res) => {
  try {
    const body = parseBody(PaymentInitSchema, req.body);

    const bookingSnap = await db.collection("bookings").doc(body.bookingId).get();
    if (!bookingSnap.exists) return res.status(404).json({ error: "Booking not found" });

    if (body.method === "stripe") {
      if (!stripe) return res.status(500).json({ error: "Stripe not configured" });
      const intent = await stripe.paymentIntents.create({
        amount: body.amount,
        currency: body.currency,
        metadata: { bookingId: body.bookingId },
        automatic_payment_methods: { enabled: true },
      });

      const paymentRef = db.collection("payments").doc(intent.id);
      await paymentRef.set({
        paymentId: intent.id,
        bookingId: body.bookingId,
        amount: body.amount,
        status: intent.status,
        method: "stripe",
        createdAt: Date.now(),
      });

      return res.status(201).json({ clientSecret: intent.client_secret, paymentId: intent.id });
    }

    // Razorpay placeholder
    return res.status(400).json({ error: "Razorpay not implemented in this sample" });
  } catch (err: any) {
    return res.status(400).json({ error: err.message });
  }
});

router.get("/:id", async (req, res) => {
  try {
    const id = req.params.id;
    const snap = await db.collection("payments").doc(id).get();
    if (!snap.exists) return res.status(404).json({ error: "Not found" });
    res.json(snap.data());
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export async function stripeWebhookHandler(req: any, res: any) {
  try {
    if (!stripe || !stripeWebhookSecret) return res.status(500).send("Stripe not configured");
    const sig = req.headers["stripe-signature"] as string;
    let event: Stripe.Event;

    try {
      event = stripe.webhooks.constructEvent(req.rawBody, sig, stripeWebhookSecret);
    } catch (err: any) {
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    switch (event.type) {
      case "payment_intent.succeeded": {
        const pi = event.data.object as Stripe.PaymentIntent;
        await db.collection("payments").doc(pi.id).set({ status: pi.status }, { merge: true });
        if (pi.metadata?.bookingId) {
          await db.collection("bookings").doc(pi.metadata.bookingId).set({ paymentStatus: "paid" }, { merge: true });
        }
        break;
      }
      case "payment_intent.payment_failed": {
        const pi = event.data.object as Stripe.PaymentIntent;
        await db.collection("payments").doc(pi.id).set({ status: pi.status }, { merge: true });
        if (pi.metadata?.bookingId) {
          await db.collection("bookings").doc(pi.metadata.bookingId).set({ paymentStatus: "failed" }, { merge: true });
        }
        break;
      }
      default:
        break;
    }

    res.json({ received: true });
  } catch (err: any) {
    res.status(500).send("Webhook handler error");
  }
}

export default router;