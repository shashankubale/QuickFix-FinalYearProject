import { db, auth } from "./lib/firebase";

export async function seedSampleData() {
  // Users
  const users = [
    { id: "u_admin", name: "Alice Admin", email: "admin@quickfix.app", role: "admin", phone: null, location: { city: "NYC" }, rating: 5 },
    { id: "u_cust1", name: "Bob Buyer", email: "bob@example.com", role: "customer", phone: "+1999999999", location: { city: "NYC" }, rating: 4.6 },
    { id: "u_prov1", name: "Paula Plumber", email: "paula@example.com", role: "provider", phone: "+1888888888", location: { city: "NYC" }, rating: 4.8 },
  ];
  for (const u of users) {
    await db.collection("users").doc(u.id).set({
      name: u.name,
      email: u.email,
      phone: u.phone,
      role: u.role,
      location: u.location,
      rating: u.rating,
      createdAt: Date.now(),
      approved: u.role === "provider" ? true : true,
      banned: false,
    }, { merge: true });
    await auth.setCustomUserClaims(u.id, { role: u.role });
  }

  // Services
  const services = [
    { id: "s1", providerId: "u_prov1", title: "Emergency Plumbing", description: "Fix leaks and clogs", category: "Plumbing", price: 100, rating: 4.8, location: { city: "NYC" } },
    { id: "s2", providerId: "u_prov1", title: "Pipe Installation", description: "Install/replace pipes", category: "Plumbing", price: 200, rating: 4.7, location: { city: "NYC" } },
  ];
  for (const s of services) {
    await db.collection("services").doc(s.id).set({
      serviceId: s.id,
      providerId: s.providerId,
      title: s.title,
      description: s.description,
      category: s.category,
      price: s.price,
      availability: [],
      location: s.location,
      rating: s.rating,
      createdAt: Date.now(),
      approved: true,
    });
  }

  // Booking
  const bookingId = "b1";
  await db.collection("bookings").doc(bookingId).set({
    bookingId,
    customerId: "u_cust1",
    providerId: "u_prov1",
    serviceId: "s1",
    status: "pending",
    timestamp: Date.now() + 86400000,
    paymentStatus: "unpaid",
    createdAt: Date.now(),
  });

  // Payment sample
  await db.collection("payments").doc("p1").set({
    paymentId: "p1",
    bookingId,
    amount: 10000,
    status: "requires_payment_method",
    method: "stripe",
    createdAt: Date.now(),
  });
}