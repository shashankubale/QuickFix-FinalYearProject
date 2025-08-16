import * as admin from 'firebase-admin';

async function main() {
	admin.initializeApp();
	const db = admin.firestore();

	const provider = await admin.auth().createUser({ email: 'pro@quickfix.app', displayName: 'Pro One' }).catch(async (e) => {
		const existing = await admin.auth().getUserByEmail('pro@quickfix.app');
		return existing;
	});
	await admin.auth().setCustomUserClaims(provider.uid, { role: 'provider' });
	await db.collection('users').doc(provider.uid).set({ name: 'Pro One', email: 'pro@quickfix.app', role: 'provider', createdAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });

	const customer = await admin.auth().createUser({ email: 'cust@quickfix.app', displayName: 'Cust One' }).catch(async (e) => {
		const existing = await admin.auth().getUserByEmail('cust@quickfix.app');
		return existing;
	});
	await admin.auth().setCustomUserClaims(customer.uid, { role: 'customer' });
	await db.collection('users').doc(customer.uid).set({ name: 'Cust One', email: 'cust@quickfix.app', role: 'customer', createdAt: admin.firestore.FieldValue.serverTimestamp() }, { merge: true });

	await db.collection('services').add({
		title: 'Electrician - Fan Installation',
		description: 'Install and repair ceiling fans',
		category: 'electrician',
		price: 499,
		availability: [{ date: '2025-08-01', slots: ['10:00', '14:00'] }],
		location: { city: 'Mumbai', pincode: '400001' },
		rating: 4.7,
		providerId: provider.uid,
		createdAt: admin.firestore.FieldValue.serverTimestamp(),
	});

	console.log('Seeded provider:', provider.uid, 'customer:', customer.uid);
}

main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });