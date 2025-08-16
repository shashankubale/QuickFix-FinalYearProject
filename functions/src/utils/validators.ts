import { z } from "zod";

export const SignupSchema = z.object({
  name: z.string().min(1),
  email: z.string().email().optional(),
  phone: z.string().optional(),
  password: z.string().min(6).optional(),
  role: z.enum(["customer", "provider", "admin"]).default("customer"),
  location: z.any().optional(),
});

export const LoginSchema = z.union([
  z.object({ email: z.string().email(), password: z.string().min(6) }),
  z.object({ idToken: z.string().min(10) }),
]);

export const ServiceCreateSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  category: z.string().min(1),
  price: z.number().nonnegative(),
  availability: z.array(z.object({ day: z.string(), slots: z.array(z.string()) })).optional(),
  location: z.object({ city: z.string().min(1).optional(), lat: z.number().optional(), lng: z.number().optional() }).optional(),
});

export const ServiceUpdateSchema = ServiceCreateSchema.partial();

export const ServiceQuerySchema = z.object({
  category: z.string().optional(),
  minPrice: z.coerce.number().optional(),
  maxPrice: z.coerce.number().optional(),
  minRating: z.coerce.number().optional(),
  location: z.string().optional(), // city
  limit: z.coerce.number().min(1).max(50).default(20),
  pageToken: z.string().optional(),
});

export const BookingCreateSchema = z.object({
  serviceId: z.string().min(1),
  providerId: z.string().min(1),
  timestamp: z.coerce.number().int().positive(),
  notes: z.string().optional(),
});

export const BookingStatusUpdateSchema = z.object({
  status: z.enum(["pending", "accepted", "in-progress", "completed", "cancelled"]),
});

export const PaymentInitSchema = z.object({
  bookingId: z.string().min(1),
  amount: z.number().int().positive(),
  currency: z.string().default("usd"),
  method: z.enum(["stripe", "razorpay"]).default("stripe"),
});

export type Infer<T extends z.ZodTypeAny> = z.infer<T>;

export function parseBody<T extends z.ZodTypeAny>(schema: T, data: unknown): z.infer<T> {
  const parsed = schema.safeParse(data);
  if (!parsed.success) {
    const message = parsed.error.errors.map((e) => `${e.path.join(".")}: ${e.message}`).join(", ");
    const error = new Error(`Invalid request body: ${message}`);
    (error as any).status = 400;
    throw error;
  }
  return parsed.data as z.infer<T>;
}