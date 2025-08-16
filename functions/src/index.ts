import * as functions from "firebase-functions";
import express from "express";
import cors from "cors";
import { json } from "express";
import authRouter from "./routes/auth";
import servicesRouter from "./routes/services";
import bookingsRouter from "./routes/bookings";
import paymentsRouter, { stripeWebhookHandler } from "./routes/payments";
import adminRouter from "./routes/admin";

const app = express();
app.use(cors({ origin: true }));
app.use(json());

app.use("/auth", authRouter);
app.use("/services", servicesRouter);
app.use("/bookings", bookingsRouter);
app.use("/payments", paymentsRouter);
app.use("/admin", adminRouter);

export const api = functions.https.onRequest(app);
export const stripeWebhook = functions.https.onRequest(stripeWebhookHandler);