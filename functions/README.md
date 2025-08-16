# QuickFix Firebase Backend

Express on Firebase Functions, Firestore, Auth, FCM, Stripe.

## Setup

- Install Firebase CLI and login
- Copy `.env.example` to `.env` and fill secrets or set `firebase functions:config:set stripe.secret_key=... stripe.webhook_secret=...`
- Install deps:

```bash
cd functions && npm i && npm run build
```

- Deploy:

```bash
firebase deploy --only functions,firestore:rules
```

- Local emulators:

```bash
firebase emulators:start
```

## HTTPS Endpoints

Base URL: `https://us-central1-<project-id>.cloudfunctions.net/api`

- POST `/auth/signup`
- POST `/auth/login`
- POST `/services`
- GET `/services`
- PUT `/services/{id}`
- DELETE `/services/{id}`
- POST `/bookings`
- PUT `/bookings/{id}/status`
- GET `/bookings/{id}`
- POST `/payments`
- GET `/admin/users`
- PUT `/admin/users/{id}/ban`
- PUT `/admin/providers/{id}/approve`
- PUT `/admin/services/{id}/moderate`
- GET `/admin/analytics`

## Example JSON

- Signup
```json
{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "secret123",
  "role": "customer"
}
```

- Create Service
```json
{
  "title": "AC Repair",
  "description": "Fix AC issues",
  "category": "HVAC",
  "price": 150,
  "availability": [{"day":"Mon","slots":["10:00","14:00"]}],
  "location": {"city":"NYC"}
}
```

- Create Booking
```json
{
  "serviceId": "<serviceId>",
  "providerId": "<providerId>",
  "timestamp": 1735689600000
}
```

- Update Booking Status
```json
{ "status": "accepted" }
```

- Init Payment
```json
{
  "bookingId": "<bookingId>",
  "amount": 15000,
  "currency": "usd",
  "method": "stripe"
}
```