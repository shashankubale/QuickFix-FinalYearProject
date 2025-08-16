import * as admin from 'firebase-admin';
import { Request, Response, NextFunction } from 'express';

export type UserRole = 'customer' | 'provider' | 'admin';

export interface AuthedRequest extends Request {
	user?: admin.auth.DecodedIdToken & { role?: UserRole };
}

export async function authenticate(req: AuthedRequest, res: Response, next: NextFunction) {
	try {
		const authHeader = req.headers.authorization || '';
		const match = authHeader.match(/^Bearer (.*)$/);
		if (!match) {
			return res.status(401).json({ error: 'Missing Authorization header' });
		}
		const idToken = match[1];
		const decoded = await admin.auth().verifyIdToken(idToken);
		req.user = decoded as any;
		return next();
	} catch (err: any) {
		return res.status(401).json({ error: 'Invalid token', details: err?.message });
	}
}

export function requireRole(allowed: UserRole[]) {
	return (req: AuthedRequest, res: Response, next: NextFunction) => {
		if (!req.user) return res.status(401).json({ error: 'Unauthenticated' });
		const role = (req.user.role || 'customer') as UserRole;
		if (!allowed.includes(role)) {
			return res.status(403).json({ error: 'Forbidden: insufficient role' });
		}
		next();
	};
}