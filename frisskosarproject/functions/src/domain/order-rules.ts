export type OrderStatus =
  | "draft"
  | "submitted"
  | "inventory_reserved"
  | "confirmed"
  | "processing"
  | "substitution_required"
  | "packed"
  | "ready_for_pickup"
  | "out_for_delivery"
  | "completed"
  | "cancelled"
  | "rejected";

export interface OrderLineForCalculation {
  price?: number;
  quantity?: number;
}

export interface StatusActor {
  isAdmin: boolean;
  isProducer: boolean;
  isProducerForOrder: boolean;
  isOrderOwner: boolean;
}

export const statusTransitions: Readonly<Record<OrderStatus, readonly OrderStatus[]>> = {
  draft: [],
  submitted: [],
  inventory_reserved: ["confirmed", "cancelled"],
  confirmed: ["processing", "cancelled"],
  processing: ["substitution_required", "packed", "cancelled"],
  substitution_required: ["processing", "cancelled"],
  packed: ["ready_for_pickup", "out_for_delivery"],
  ready_for_pickup: ["completed"],
  out_for_delivery: ["completed"],
  completed: [],
  cancelled: [],
  rejected: [],
};

export function isAllowedStatusTransition(from: OrderStatus, to: OrderStatus): boolean {
  return statusTransitions[from]?.includes(to) ?? false;
}

export function canUpdateOrderStatus(
  from: OrderStatus,
  to: OrderStatus,
  actor: StatusActor,
): boolean {
  if (!isAllowedStatusTransition(from, to)) {
    return false;
  }
  return actor.isAdmin ||
    (actor.isProducer && actor.isProducerForOrder) ||
    (actor.isOrderOwner && to === "cancelled");
}

export function calculateOrderTotal(lines: readonly OrderLineForCalculation[]): number {
  return lines.reduce((total, line) =>
    total + Number(line.price ?? 0) * Number(line.quantity ?? 0), 0);
}

export function calculateShortage(
  requestedQuantity: number,
  availableQuantity: number,
): { fulfilledQuantity: number; shortageQuantity: number } {
  if (!Number.isInteger(requestedQuantity) || requestedQuantity < 0 ||
      !Number.isInteger(availableQuantity) || availableQuantity < 0 ||
      availableQuantity > requestedQuantity) {
    throw new Error("Available quantity must be an integer between zero and requested quantity.");
  }
  return {
    fulfilledQuantity: availableQuantity,
    shortageQuantity: requestedQuantity - availableQuantity,
  };
}

export function reserveStock(currentStock: number, quantity: number): number {
  if (!Number.isFinite(currentStock) || !Number.isInteger(quantity) || quantity < 0 ||
      currentStock < quantity) {
    throw new Error("Insufficient stock for reservation.");
  }
  return currentStock - quantity;
}

export function releaseStock(currentStock: number, quantity: number): number {
  if (!Number.isFinite(currentStock) || !Number.isInteger(quantity) || quantity < 0) {
    throw new Error("Stock release quantity must be a non-negative integer.");
  }
  return currentStock + quantity;
}
