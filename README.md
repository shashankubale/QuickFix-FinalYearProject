# QuickFix Backend (Firebase)

This is the Firebase backend (Cloud Functions + Firestore rules + indexes) for QuickFix.

## Setup

1. Install Firebase CLI and login

```bash
npm i -g firebase-tools
firebase login
```

2. Install dependencies

```bash
cd functions
npm i
```

3. Configure env

- Copy `functions/.env.example` to `.env` and fill values.

4. Emulate locally

```bash
npm run build
firebase emulators:start --only functions,firestore
```

5. Deploy

```bash
firebase deploy --only functions,firestore
```

## Firestore Rules

See `firestore.rules` for role-based access control.

## Indexes

See `firestore.indexes.json`.

## HTTP API (Cloud Functions)

Deployed entry: `https://<region>-<project>.cloudfunctions.net/api`

- Auth
  - POST `/auth/signup`
  - POST `/auth/login` (custom token for testing)
  - POST `/auth/fcmToken`
  - PUT `/auth/users/{id}/role` (admin)
- Services
  - POST `/services` (provider)
  - GET `/services`
  - PUT `/services/{id}` (provider/admin)
  - PUT `/services/{id}/moderate` (admin)
  - DELETE `/services/{id}` (provider/admin)
- Bookings
  - POST `/bookings` (customer)
  - PUT `/bookings/{id}/status` (provider/admin)
  - GET `/bookings/{id}`
- Payments
  - POST `/payments`
  - GET `/payments/{id}`
- Admin
  - GET `/admin/users`
  - PUT `/admin/users/{id}/ban`
  - GET `/admin/analytics`

## Seeding

```bash
cd functions
npm run build
npm run seed
```
