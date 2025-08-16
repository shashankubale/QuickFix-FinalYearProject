import { Router } from "express";
import { auth, db } from "../lib/firebase";
import { parseBody, SignupSchema, LoginSchema } from "../utils/validators";
import fetch from "node-fetch";

const router = Router();

const apiKey = process.env.FIREBASE_WEB_API_KEY;

router.post("/signup", async (req, res) => {
  try {
    const body = parseBody(SignupSchema, req.body);
    let userRecord;

    if (body.email && body.password) {
      userRecord = await auth.createUser({
        email: body.email,
        password: body.password,
        displayName: body.name,
      });
    } else if (body.phone) {
      userRecord = await auth
        .createUser({
          phoneNumber: body.phone,
          displayName: body.name,
        })
        .catch(async (e) => {
          if (e.errorInfo?.code === "auth/phone-number-already-exists") {
            const existing = await auth.getUserByPhoneNumber(body.phone!);
            return existing;
          }
          throw e;
        });
    } else {
      return res.status(400).json({ error: "Provide email+password or phone" });
    }

    await auth.setCustomUserClaims(userRecord.uid, { role: body.role });

    await db
      .collection("users")
      .doc(userRecord.uid)
      .set(
        {
          name: body.name,
          email: body.email || userRecord.email || null,
          phone: body.phone || userRecord.phoneNumber || null,
          role: body.role,
          location: body.location || null,
          rating: 0,
          createdAt: Date.now(),
          approved: body.role === "provider" ? false : true,
          banned: false,
        },
        { merge: true }
      );

    return res.status(201).json({
      userId: userRecord.uid,
      role: body.role,
      message:
        "Account created. For email/password, use client SDK to sign-in. For phone/google, handle via client and ID token.",
    });
  } catch (err: any) {
    return res.status(err.status || 500).json({ error: err.message || "Signup failed" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const body = parseBody(LoginSchema, req.body);
    if ("idToken" in body) {
      const decoded = await auth.verifyIdToken(body.idToken);
      const user = await auth.getUser(decoded.uid);
      return res.json({ userId: user.uid, email: user.email, role: (decoded as any).role });
    }
    if ("email" in body && apiKey) {
      const resp = await fetch(
        `https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: body.email, password: body.password, returnSecureToken: true }),
        }
      );
      const json = await resp.json();
      if (!resp.ok) return res.status(400).json({ error: json.error?.message || "Login failed" });
      // Decode to read role from custom claims is not available on client ID token directly; return token and user info
      return res.json({ idToken: json.idToken, refreshToken: json.refreshToken, localId: json.localId });
    }
    return res.status(400).json({ error: "Use Firebase client SDK for email/password login." });
  } catch (err: any) {
    return res.status(err.status || 500).json({ error: err.message || "Login failed" });
  }
});

export default router;