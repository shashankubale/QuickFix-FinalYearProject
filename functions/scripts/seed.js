"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
const admin = __importStar(require("firebase-admin"));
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
//# sourceMappingURL=seed.js.map