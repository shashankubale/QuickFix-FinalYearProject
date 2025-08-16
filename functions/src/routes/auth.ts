import { Router } from 'express';
import * as admin from 'firebase-admin';
import { z } from 'zod';
import { authenticate, requireRole, AuthedRequest } from '../middleware/auth';

export const authRouter = Router();

const signUpSchema = z.object({
	name: z.string().min(1),
	email: z.string().email().optional(),
	phone: z.string().optional(),
	role: z.enum(['customer', 'provider', 'admin']).default('customer'),
});

authRouter.post('/signup', async (req, res) => {
	try {
		const parsed = signUpSchema.parse(req.body);
		const { name, email, phone, role } = parsed;

		let userRecord: admin.auth.UserRecord | undefined;
		if (email) {
			userRecord = await admin.auth().createUser({ email, displayName: name });
		} else if (phone) {
			userRecord = await admin.auth().createUser({ phoneNumber: phone, displayName: name });
		} else {
			return res.status(400).json({ error: 'email or phone required' });
		}

		await admin.auth().setCustomUserClaims(userRecord.uid, { role });
		await admin.firestore().collection('users').doc(userRecord.uid).set({
			name,
			email: email || null,
			phone: phone || null,
			role,
			createdAt: admin.firestore.FieldValue.serverTimestamp(),
		});

		return res.json({ uid: userRecord.uid, role });
	} catch (err: any) {
		return res.status(400).json({ error: err.message });
	}
});

const loginSchema = z.object({
	uuid: z.string().optional(),
});

authRouter.post('/login', async (req, res) => {
	try {
		// In typical Firebase apps, login is done client-side. Here we mint a custom token for demo/testing.
		const { uuid } = loginSchema.parse(req.body);
		if (!uuid) return res.status(400).json({ error: 'uuid required for custom token' });
		const customToken = await admin.auth().createCustomToken(uuid);
		return res.json({ customToken });
	} catch (err: any) {
		return res.status(400).json({ error: err.message });
	}
});

// Save FCM token for push notifications
const tokenSchema = z.object({ token: z.string().min(10) });
authRouter.post('/fcmToken', authenticate, async (req: AuthedRequest, res) => {
	try {
		const { token } = tokenSchema.parse(req.body);
		const userRef = admin.firestore().collection('users').doc(req.user!.uid);
		await userRef.set({ fcmTokens: admin.firestore.FieldValue.arrayUnion(token) }, { merge: true });
		return res.json({ ok: true });
	} catch (err: any) {
		return res.status(400).json({ error: err.message });
	}
});

// Admin: set role
const setRoleSchema = z.object({ role: z.enum(['customer', 'provider', 'admin']) });
authRouter.put('/users/:id/role', authenticate, requireRole(['admin']), async (req: AuthedRequest, res) => {
	try {
		const id = req.params.id;
		const { role } = setRoleSchema.parse(req.body);
		await admin.auth().setCustomUserClaims(id, { role });
		await admin.firestore().collection('users').doc(id).set({ role }, { merge: true });
		return res.json({ ok: true });
	} catch (err: any) {
		return res.status(400).json({ error: err.message });
	}
});