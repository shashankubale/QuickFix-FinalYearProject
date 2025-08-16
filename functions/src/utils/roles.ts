export type UserRole = "customer" | "provider" | "admin";

export type BookingStatus =
  | "pending"
  | "accepted"
  | "in-progress"
  | "completed"
  | "cancelled";

const allowedTransitions: Record<BookingStatus, BookingStatus[]> = {
  pending: ["accepted", "cancelled"],
  accepted: ["in-progress", "cancelled"],
  "in-progress": ["completed", "cancelled"],
  completed: [],
  cancelled: [],
};

export function canTransition(current: BookingStatus, next: BookingStatus): boolean {
  return allowedTransitions[current]?.includes(next) ?? false;
}