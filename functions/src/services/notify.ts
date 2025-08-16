import * as admin from 'firebase-admin';
import nodemailer from 'nodemailer';

const mailTransport = nodemailer.createTransport({
	host: process.env.SMTP_HOST || 'smtp.example.com',
	port: Number(process.env.SMTP_PORT || 587),
	secure: false,
	auth: process.env.SMTP_USER && process.env.SMTP_PASS ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
});

export async function notifyUser(userId: string, message: { title: string; body: string; data?: Record<string, string> }) {
	const userDoc = await admin.firestore().collection('users').doc(userId).get();
	if (!userDoc.exists) return;
	const user = userDoc.data() as any;

	const tokens: string[] = (user.fcmTokens || []) as string[];
	if (tokens.length > 0) {
		await admin.messaging().sendEachForMulticast({
			notification: { title: message.title, body: message.body },
			tokens,
			data: message.data || {},
		});
	}

	if (user.email) {
		try {
			await mailTransport.sendMail({
				from: process.env.MAIL_FROM || 'noreply@quickfix.app',
				to: user.email,
				subject: message.title,
				text: message.body,
			});
		} catch (e) {}
	}
}