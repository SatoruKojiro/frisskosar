import { describe, expect, it } from "vitest";
import {
  calculateOrderTotal,
  calculateShortage,
  canUpdateOrderStatus,
  isAllowedStatusTransition,
  releaseStock,
  reserveStock,
  StatusActor,
} from "./order-rules";

const admin: StatusActor = {
  isAdmin: true,
  isProducer: false,
  isProducerForOrder: false,
  isOrderOwner: false,
};
const orderProducer: StatusActor = {
  isAdmin: false,
  isProducer: true,
  isProducerForOrder: true,
  isOrderOwner: false,
};
const unrelatedProducer: StatusActor = {
  isAdmin: false,
  isProducer: true,
  isProducerForOrder: false,
  isOrderOwner: false,
};
const customer: StatusActor = {
  isAdmin: false,
  isProducer: false,
  isProducerForOrder: false,
  isOrderOwner: true,
};

describe("order state machine", () => {
  it("allows inventory reservation to be confirmed", () => {
    expect(isAllowedStatusTransition("inventory_reserved", "confirmed")).toBe(true);
  });

  it("allows processing to require substitution", () => {
    expect(isAllowedStatusTransition("processing", "substitution_required")).toBe(true);
  });

  it("rejects skipping from processing to completed", () => {
    expect(isAllowedStatusTransition("processing", "completed")).toBe(false);
  });

  it("rejects transitions out of a completed order", () => {
    expect(isAllowedStatusTransition("completed", "cancelled")).toBe(false);
  });

  it("rejects an unknown persisted status without throwing", () => {
    expect(isAllowedStatusTransition("unknown" as never, "confirmed")).toBe(false);
  });
});

describe("order pricing and inventory", () => {
  it("calculates the total from every fulfilled line", () => {
    expect(calculateOrderTotal([
      { price: 799, quantity: 2 },
      { price: 1250, quantity: 1 },
    ])).toBe(2848);
  });

  it("reduces the total when a shortage lowers the fulfilled quantity", () => {
    const shortage = calculateShortage(5, 3);
    expect(shortage).toEqual({ fulfilledQuantity: 3, shortageQuantity: 2 });
    expect(calculateOrderTotal([{ price: 900, quantity: shortage.fulfilledQuantity }])).toBe(2700);
  });

  it("keeps the original line and adds the accepted substitution price", () => {
    expect(calculateOrderTotal([
      { price: 900, quantity: 3 },
      { price: 1100, quantity: 2 },
    ])).toBe(4900);
  });

  it("decreases stock by the reserved quantity", () => {
    expect(reserveStock(10, 4)).toBe(6);
  });

  it("rejects a reservation larger than available stock", () => {
    expect(() => reserveStock(3, 4)).toThrow("Insufficient stock");
  });

  it("returns shortage stock to inventory", () => {
    expect(releaseStock(2, 3)).toBe(5);
  });

  it("rejects an impossible shortage quantity", () => {
    expect(() => calculateShortage(2, 3)).toThrow("between zero and requested");
  });
});

describe("order permissions", () => {
  it("lets an admin advance an otherwise valid transition", () => {
    expect(canUpdateOrderStatus("confirmed", "processing", admin)).toBe(true);
  });

  it("lets the assigned producer advance the order", () => {
    expect(canUpdateOrderStatus("processing", "packed", orderProducer)).toBe(true);
  });

  it("denies an unrelated producer", () => {
    expect(canUpdateOrderStatus("processing", "packed", unrelatedProducer)).toBe(false);
  });

  it("lets the customer cancel their order", () => {
    expect(canUpdateOrderStatus("confirmed", "cancelled", customer)).toBe(true);
  });

  it("does not let the customer advance fulfillment", () => {
    expect(canUpdateOrderStatus("confirmed", "processing", customer)).toBe(false);
  });
});
