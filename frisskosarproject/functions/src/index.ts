/**
 * Import function triggers from their respective submodules:
 *
 * import {onCall} from "firebase-functions/v2/https";
 * import {onDocumentWritten} from "firebase-functions/v2/firestore";
 *
 * See a full list of supported triggers at https://firebase.google.com/docs/functions
 */

import {setGlobalOptions} from "firebase-functions";
import {onCall, HttpsError} from "firebase-functions/v2/https";
import {getFirestore, Timestamp} from "firebase-admin/firestore";
import {getAuth} from "firebase-admin/auth";
import {initializeApp} from "firebase-admin/app";
import {
  calculateOrderTotal,
  canUpdateOrderStatus,
  type OrderStatus as DomainOrderStatus,
} from "./domain/order-rules";
// import {onRequest} from "firebase-functions/https";
// import * as logger from "firebase-functions/logger";

// Start writing functions
// https://firebase.google.com/docs/functions/typescript

// For cost control, you can set the maximum number of containers that can be
// running at the same time. This helps mitigate the impact of unexpected
// traffic spikes by instead downgrading performance. This limit is a
// per-function limit. You can override the limit for each function using the
// `maxInstances` option in the function's options, e.g.
// `onRequest({ maxInstances: 5 }, (req, res) => { ... })`.
// NOTE: setGlobalOptions does not apply to functions using the v1 API. V1
// functions should each use functions.runWith({ maxInstances: 10 }) instead.
// In the v1 API, each function can only serve one request per container, so
// this will be the maximum concurrent request count.
setGlobalOptions({maxInstances: 10});

initializeApp();
const db = getFirestore();

interface OrderItemInput {
  productId: string;
  quantity: number;
}

interface CreateOrderInput {
  items: OrderItemInput[];
  totalPrice: number;
  fulfillment: "pickup" | "delivery";
  fulfillmentPoint?: string;
  customerNote?: string;
  deliveryAddress?: string;
  idempotencyKey: string;
  timeSlotId?: string;
}

/**
 * Checks whether delivery is available in the requested address.
 * @param {string} address Address to validate.
 * @return {boolean} Whether delivery is available for the address.
 */
function isAllowedDeliveryAddress(address: string): boolean {
  const normalizedAddress = address.trim().toLocaleLowerCase("hu-HU")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const allowedPlaces = [
    "szeged", "algyo", "bordany", "deszk", "domaszek", "kistelek",
    "kubekhaza", "morahalom", "roszke", "sandorfalva", "szatymaz",
    "tiszasziget", "ujszentivan", "zsombo",
  ];

  return allowedPlaces.some((place) => normalizedAddress.includes(place));
}

/** Atomically reserves product stock and creates the order. */
export const createOrderWithInventoryReservation = onCall({region: "europe-west1"}, async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Bejelentkezés szükséges a rendeléshez.");
  }

  const input = request.data as Partial<CreateOrderInput>;
  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new HttpsError("invalid-argument", "A rendelésnek legalább egy tételt kell tartalmaznia.");
  }
  if (typeof input.idempotencyKey !== "string" || !/^[A-Za-z0-9_-]{16,128}$/.test(input.idempotencyKey)) {
    throw new HttpsError("invalid-argument", "Hiányzó vagy érvénytelen rendelési azonosító.");
  }
  if (input.fulfillment !== "pickup" && input.fulfillment !== "delivery") {
    throw new HttpsError("invalid-argument", "Érvénytelen teljesítési mód.");
  }
  if (!input.fulfillmentPoint || typeof input.fulfillmentPoint !== "string") {
    throw new HttpsError("invalid-argument", "Az átvételi pont megadása kötelező.");
  }
  if (input.fulfillment === "delivery" && !isAllowedDeliveryAddress(input.deliveryAddress ?? "")) {
    throw new HttpsError("failed-precondition", "A kiszállítás csak Szeged és a támogatott környékbeli települések területén érhető el.");
  }

  const quantities = new Map<string, number>();
  for (const item of input.items) {
    if (!item.productId || !Number.isInteger(item.quantity) || item.quantity < 1) {
      throw new HttpsError("invalid-argument", "Érvénytelen termék vagy mennyiség.");
    }
    quantities.set(item.productId, (quantities.get(item.productId) ?? 0) + item.quantity);
  }

  const requestRef = db.collection("orderRequests").doc(`${request.auth.uid}_${input.idempotencyKey}`);
  const orderRef = db.collection("orders").doc();
  const now = Timestamp.now();
  let existingOrderId: string | undefined;

  await db.runTransaction(async (transaction) => {
    const requestDoc = await transaction.get(requestRef);
    if (requestDoc.exists) {
      existingOrderId = requestDoc.data()?.orderId;
      return;
    }
    const productRefs = [...quantities.keys()].map((productId) =>
      db.collection("products").doc(productId),
    );
    const timeSlotRef = input.timeSlotId ? db.collection("timeSlots").doc(input.timeSlotId) : undefined;
    const timeSlotDoc = timeSlotRef ? await transaction.get(timeSlotRef) : undefined;
    if (input.timeSlotId && (!timeSlotDoc?.exists || timeSlotDoc.data()?.active === false)) {
      throw new HttpsError("failed-precondition", "A választott időablak nem érhető el.");
    }
    const productDocs = await Promise.all(productRefs.map((productRef) => transaction.get(productRef)));
    const stockUpdates: Array<{ref: FirebaseFirestore.DocumentReference; stockQuantity: number}> = [];
    const producerIds = new Set<string>();
    const orderItems: Array<Record<string, unknown>> = [];

    productDocs.forEach((productDoc, index) => {
      if (!productDoc.exists) {
        throw new HttpsError("not-found", "A termék nem létezik.");
      }

      const data = productDoc.data() ?? {};
      const producerId = data.producerId ?? data.createdBy;
      if (typeof producerId === "string" && producerId) {
        producerIds.add(producerId);
      }
      const currentStock = Number(data.stockQuantity ?? data.stock ?? data.unit ?? 0);
      const requestedQuantity = quantities.get(productRefs[index].id) ?? 0;
      if (!Number.isFinite(currentStock) || currentStock < requestedQuantity) {
        throw new HttpsError("failed-precondition", "Nincs elég készlet a foglaláshoz.");
      }
      orderItems.push({
        productId: productDoc.id,
        productName: String(data.name ?? "Product"),
        price: Number(data.price ?? 0),
        quantity: requestedQuantity,
        fulfilledQuantity: requestedQuantity,
        reservedQuantity: requestedQuantity,
        shortageQuantity: 0,
        packed: false,
        image: data.image ?? data.imgUrl ?? "",
        producerId,
      });

      stockUpdates.push({
        ref: productRefs[index],
        stockQuantity: currentStock - requestedQuantity,
      });
    });

    for (const update of stockUpdates) {
      transaction.update(update.ref, {
        stockQuantity: update.stockQuantity,
        inStock: update.stockQuantity > 0,
        updatedAt: now,
      });
    }

    transaction.set(orderRef, {
      userId: request.auth!.uid,
      userEmail: request.auth!.token.email ?? "",
      userName: request.auth!.token.name ?? request.auth!.token.email ?? request.auth!.uid,
      items: orderItems,
      totalPrice: calculateOrderTotal(orderItems),
      status: "inventory_reserved",
      fulfillment: input.fulfillment,
      fulfillmentPoint: input.fulfillmentPoint ?? "",
      deliveryAddress: input.deliveryAddress ?? "",
      timeSlotId: input.timeSlotId ?? "",
      customerNote: input.customerNote ?? "",
      producerIds: [...producerIds],
      statusHistory: [{status: "inventory_reserved", at: now}],
      createdAt: now,
      updatedAt: now,
    });
    for (const item of orderItems) {
      const itemRef = db.collection("orderItems").doc();
      item.itemId = itemRef.id;
      transaction.set(itemRef, {
        orderId: orderRef.id,
        productId: item.productId,
        productName: item.productName,
        price: item.price,
        quantity: item.quantity,
        fulfilledQuantity: item.fulfilledQuantity ?? item.quantity,
        reservedQuantity: item.reservedQuantity ?? item.quantity,
        shortageQuantity: item.shortageQuantity ?? 0,
        producerId: item.producerId ?? "",
        packed: false,
        createdAt: now,
      });
      const snapshotRef = db.collection("inventorySnapshots").doc();
      const product = productDocs.find((entry) => entry.id === item.productId);
      const currentStock = Number(product?.data()?.stockQuantity ?? product?.data()?.stock ?? product?.data()?.unit ?? 0);
      transaction.set(snapshotRef, {
        productId: item.productId,
        orderId: orderRef.id,
        quantity: currentStock - Number(item.quantity),
        change: -Number(item.quantity),
        reason: "order_reserved",
        createdAt: now,
      });
    }
    transaction.set(orderRef, {items: orderItems}, {merge: true});
    transaction.set(db.collection("orderEvents").doc(), {
      orderId: orderRef.id,
      fromStatus: null,
      status: "inventory_reserved",
      note: "Rendelés és készletfoglalás létrehozva.",
      actorId: request.auth!.uid,
      createdAt: now,
    });
    transaction.create(requestRef, {orderId: orderRef.id, createdAt: now});
  });

  if (existingOrderId) {
    return {success: true, orderId: existingOrderId};
  }

  const recipientEmail = request.auth.token.email ?? "";
  if (recipientEmail) {
    const createdOrder = await orderRef.get();
    const createdItems = (createdOrder.data()?.items ?? []) as Array<{productName: string; price: number; quantity: number}>;
    const itemLines = createdItems.map((item) =>
      `- ${item.productName} x ${item.quantity}: ${item.price * item.quantity} HUF`,
    ).join("\n");
    const deliveryLine = input.fulfillment === "delivery" ?
      `Delivery address: ${input.deliveryAddress ?? ""}` :
      `Pickup point: ${input.fulfillmentPoint ?? ""}`;

    try {
      await db.collection("mails").add({
        to: recipientEmail,
        message: {
          subject: `Order confirmation - ${orderRef.id}`,
          text: [
            `Thank you for your order, ${request.auth.token.name ?? "customer"}!`,
            `Order ID: ${orderRef.id}`,
            "",
            itemLines,
            "",
            `Total: ${createdOrder.data()?.totalPrice ?? 0} HUF`,
            deliveryLine,
          ].join("\n"),
        },
        createdAt: now,
      });
    } catch (error) {
      console.error("Order created but confirmation email could not be queued:", error);
    }
  }

  return {success: true, orderId: orderRef.id};
});

/**
 * Checks whether a user has producer privileges.
 * @param {string} uid User ID to check.
 * @return {Promise<boolean>} Whether the user is a producer.
 */
async function isProducer(uid: string): Promise<boolean> {
  return (await db.collection("users").doc(uid).get()).data()?.isProductowner === true;
}

export const updateOrderStatus = onCall({region: "europe-west1"}, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Bejelentkezés szükséges.");
  const orderId = typeof request.data?.orderId === "string" ? request.data.orderId : "";
  const status = typeof request.data?.status === "string" ? request.data.status : "";
  if (!orderId || !status) throw new HttpsError("invalid-argument", "Hiányzó rendelési adat.");
  const orderRef = db.collection("orders").doc(orderId);
  const callerIsAdmin = (await db.collection("users").doc(request.auth.uid).get()).data()?.isAdmin === true;
  const callerIsProducer = await isProducer(request.auth.uid);

  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(orderRef);
    if (!snapshot.exists) throw new HttpsError("not-found", "A rendelés nem található.");
    const order = snapshot.data() ?? {};
    const isOwner = order.userId === request.auth!.uid;
    const producerForOrder = Array.isArray(order.producerIds) && order.producerIds.includes(request.auth!.uid);
    const actor = {
      isAdmin: callerIsAdmin,
      isProducer: callerIsProducer,
      isProducerForOrder: producerForOrder,
      isOrderOwner: isOwner,
    };
    if (!canUpdateOrderStatus(
      String(order.status) as DomainOrderStatus,
      status as DomainOrderStatus,
      actor,
    )) {
      throw new HttpsError("permission-denied", "Ez az állapotváltás nem engedélyezett.");
    }
    if (status === "processing") {
      const pendingSubstitutions = await transaction.get(db.collection("substitutions")
        .where("orderId", "==", orderId)
        .where("status", "==", "pending_customer"));
      if (!pendingSubstitutions.empty) {
        throw new HttpsError("failed-precondition", "A rendelés a vásárló helyettesítési döntésére vár.");
      }
    }
    if (status === "packed") {
      const items = Array.isArray(order.items) ? order.items : [];
      if (items.length === 0 || items.some((item: {packed?: boolean; quantity?: number}) =>
        Number(item.quantity ?? 0) > 0 && item.packed !== true)) {
        throw new HttpsError("failed-precondition", "Minden rendelési tételt össze kell készíteni.");
      }
    }
    const history = Array.isArray(order.statusHistory) ? order.statusHistory : [];
    transaction.update(orderRef, {
      status,
      statusHistory: [...history, {status, at: Timestamp.now(), by: request.auth!.uid}],
      updatedAt: Timestamp.now(),
    });
    transaction.set(db.collection("orderEvents").doc(), {
      orderId,
      fromStatus: order.status,
      status,
      actorId: request.auth!.uid,
      createdAt: Timestamp.now(),
    });
  });
  return {success: true};
});

const reversibleStatuses: Record<string, string> = {
  confirmed: "inventory_reserved",
  processing: "confirmed",
  packed: "processing",
  ready_for_pickup: "packed",
  out_for_delivery: "packed",
};

export const rollbackOrderStatus = onCall({region: "europe-west1"}, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Bejelentkezés szükséges.");
  const orderId = typeof request.data?.orderId === "string" ? request.data.orderId : "";
  if (!orderId) throw new HttpsError("invalid-argument", "Hiányzó rendelési azonosító.");
  const orderRef = db.collection("orders").doc(orderId);
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(orderRef);
    if (!snapshot.exists) throw new HttpsError("not-found", "A rendelés nem található.");
    const order = snapshot.data() ?? {};
    const producerForOrder = Array.isArray(order.producerIds) && order.producerIds.includes(request.auth!.uid);
    if (!(await isProducer(request.auth!.uid)) || !producerForOrder) {
      throw new HttpsError("permission-denied", "Ezt a rendelést csak a hozzá tartozó termelő módosíthatja.");
    }
    const currentStatus = String(order.status);
    const previousStatus = reversibleStatuses[currentStatus];
    if (!previousStatus) {
      throw new HttpsError("failed-precondition", "Ez az állapot már nem vonható vissza.");
    }
    const items = Array.isArray(order.items) ? order.items.map((item: Record<string, unknown>) =>
      (currentStatus === "packed" || currentStatus === "ready_for_pickup" || currentStatus === "out_for_delivery") ?
        {...item, packed: false} :
        item) : [];
    const now = Timestamp.now();
    transaction.update(orderRef, {
      status: previousStatus,
      items,
      statusHistory: [...(Array.isArray(order.statusHistory) ? order.statusHistory : []),
        {status: previousStatus, at: now, by: request.auth!.uid, note: "Állapot visszavonva."}],
      updatedAt: now,
    });
    transaction.set(db.collection("orderEvents").doc(), {
      orderId,
      fromStatus: currentStatus,
      status: previousStatus,
      note: "A termelő visszavonta az előző állapotváltást.",
      actorId: request.auth!.uid,
      createdAt: now,
    });
  });
  return {success: true};
});

export const cancelOrder = onCall({region: "europe-west1"}, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Bejelentkezés szükséges.");
  const orderId = typeof request.data?.orderId === "string" ? request.data.orderId : "";
  if (!orderId) throw new HttpsError("invalid-argument", "Hiányzó rendelési azonosító.");
  const orderRef = db.collection("orders").doc(orderId);
  await db.runTransaction(async (transaction) => {
    const orderSnapshot = await transaction.get(orderRef);
    if (!orderSnapshot.exists) throw new HttpsError("not-found", "A rendelés nem található.");
    const order = orderSnapshot.data() ?? {};
    if (order.userId !== request.auth!.uid) throw new HttpsError("permission-denied", "Idegen rendelés nem mondható le.");
    if (!["inventory_reserved", "confirmed", "processing", "substitution_required"].includes(String(order.status))) {
      throw new HttpsError("failed-precondition", "A rendelés ebben az állapotban már nem mondható le.");
    }
    const orderItems = Array.isArray(order.items) ? order.items : [];
    const substitutionSnapshot = await transaction.get(
      db.collection("substitutions").where("orderId", "==", orderId).where("status", "==", "accepted"),
    );
    const productIds = orderItems.map((item: {productId?: string; productID?: string}) =>
      String(item.productId ?? item.productID ?? ""));
    if (productIds.some((productId) => !productId)) {
      throw new HttpsError("failed-precondition", "A rendelés egyik tétele nem azonosítható.");
    }
    const itemRefs = productIds.map((productId) => db.collection("products").doc(productId));
    const productSnapshots = await Promise.all(itemRefs.map((ref) => transaction.get(ref)));
    productSnapshots.forEach((productSnapshot, index) => {
      if (!productSnapshot.exists) throw new HttpsError("failed-precondition", "A termék már nem található.");
      const item = orderItems[index];
      const data = productSnapshot.data() ?? {};
      const stockQuantity = Number(data.stockQuantity ?? data.stock ?? data.unit ?? 0);
      const releasedQuantity = Number(item.reservedQuantity ?? item.fulfilledQuantity ?? item.quantity ?? 0);
      const updatedStockQuantity = stockQuantity + releasedQuantity;
      transaction.update(itemRefs[index], {
        stockQuantity: updatedStockQuantity,
        inStock: true,
        updatedAt: Timestamp.now(),
      });
      transaction.set(db.collection("inventorySnapshots").doc(), {
        productId: item.productId ?? item.productID,
        orderId,
        quantity: updatedStockQuantity,
        change: releasedQuantity,
        reason: "order_cancelled",
        createdAt: Timestamp.now(),
      });
    });
    for (const substitution of substitutionSnapshot.docs) {
      transaction.update(substitution.ref, {status: "cancelled", decidedAt: Timestamp.now()});
    }
    const history = Array.isArray(order.statusHistory) ? order.statusHistory : [];
    transaction.update(orderRef, {
      status: "cancelled",
      statusHistory: [...history, {status: "cancelled", at: Timestamp.now(), by: request.auth!.uid}],
      updatedAt: Timestamp.now(),
      inventoryReleasedAt: Timestamp.now(),
    });
    transaction.set(db.collection("orderEvents").doc(), {
      orderId,
      fromStatus: order.status,
      status: "cancelled",
      note: "A készlet visszakerült az elérhető készletbe.",
      actorId: request.auth!.uid,
      createdAt: Timestamp.now(),
    });
  });
  return {success: true};
});

export const updateOrderItemPacking = onCall({region: "europe-west1"}, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Bejelentkezés szükséges.");
  const orderId = typeof request.data?.orderId === "string" ? request.data.orderId : "";
  const itemIndex = request.data?.itemIndex;
  const packed = request.data?.packed;
  if (!orderId || !Number.isInteger(itemIndex) || typeof packed !== "boolean") {
    throw new HttpsError("invalid-argument", "Hiányzó összekészítési adat.");
  }
  const orderRef = db.collection("orders").doc(orderId);
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(orderRef);
    if (!snapshot.exists) throw new HttpsError("not-found", "A rendelés nem található.");
    const order = snapshot.data() ?? {};
    const producerForOrder = Array.isArray(order.producerIds) && order.producerIds.includes(request.auth!.uid);
    if (!(await isProducer(request.auth!.uid)) || !producerForOrder) {
      throw new HttpsError("permission-denied", "A rendelés tételeit csak a hozzá tartozó termelő kezelheti.");
    }
    if (order.status !== "processing") {
      throw new HttpsError("failed-precondition", "Tétel csak összekészítés alatt jelölhető.");
    }
    const items = Array.isArray(order.items) ? [...order.items] : [];
    if (itemIndex < 0 || itemIndex >= items.length) throw new HttpsError("invalid-argument", "Érvénytelen tétel.");
    const orderItemId = typeof items[itemIndex].itemId === "string" ? items[itemIndex].itemId : "";
    const itemRef = orderItemId ? db.collection("orderItems").doc(orderItemId) : null;
    const itemSnapshot = itemRef ? await transaction.get(itemRef) : null;
    items[itemIndex] = {...items[itemIndex], packed};
    transaction.update(orderRef, {items, updatedAt: Timestamp.now()});
    if (itemSnapshot?.exists && itemRef) {
      transaction.update(itemRef, {packed, updatedAt: Timestamp.now()});
    }
  });
  return {success: true};
});

export const reportOrderItemShortage = onCall({region: "europe-west1"}, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Bejelentkezés szükséges.");
  const orderId = typeof request.data?.orderId === "string" ? request.data.orderId : "";
  const itemIndex = request.data?.itemIndex;
  const availableQuantity = request.data?.availableQuantity;
  if (!orderId || !Number.isInteger(itemIndex) || !Number.isInteger(availableQuantity) || availableQuantity < 0) {
    throw new HttpsError("invalid-argument", "Érvénytelen hiánymennyiség.");
  }
  const orderRef = db.collection("orders").doc(orderId);
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(orderRef);
    if (!snapshot.exists) throw new HttpsError("not-found", "A rendelés nem található.");
    const order = snapshot.data() ?? {};
    const producerForOrder = Array.isArray(order.producerIds) && order.producerIds.includes(request.auth!.uid);
    if (!(await isProducer(request.auth!.uid)) || !producerForOrder) {
      throw new HttpsError("permission-denied", "A hiányt csak a rendeléshez tartozó termelő jelezheti.");
    }
    if (order.status !== "processing") {
      throw new HttpsError("failed-precondition", "Hiány csak összekészítés alatt jelezhető.");
    }
    const items = Array.isArray(order.items) ? [...order.items] : [];
    const item = items[itemIndex];
    if (!item) throw new HttpsError("invalid-argument", "Érvénytelen rendelési tétel.");
    const requestedQuantity = Number(item.quantity ?? 0);
    if (availableQuantity > requestedQuantity) {
      throw new HttpsError("invalid-argument", "Az összekészíthető mennyiség nem lehet nagyobb a rendelésnél.");
    }
    const shortageQuantity = requestedQuantity - availableQuantity;
    if (shortageQuantity === 0) {
      items[itemIndex] = {...item, fulfilledQuantity: requestedQuantity, shortageQuantity: 0, reservedQuantity: requestedQuantity, packed: true};
      transaction.update(orderRef, {items, updatedAt: Timestamp.now()});
      return;
    }
    const productId = String(item.productId ?? "");
    const productRef = db.collection("products").doc(productId);
    const productSnapshot = await transaction.get(productRef);
    if (!productSnapshot.exists) throw new HttpsError("not-found", "Az eredeti termék nem található.");
    const productData = productSnapshot.data() ?? {};
    const stock = Number(productData.stockQuantity ?? productData.stock ?? productData.unit ?? 0);
    transaction.update(productRef, {
      stockQuantity: stock + shortageQuantity,
      inStock: true,
      updatedAt: Timestamp.now(),
    });
    items[itemIndex] = {
      ...item,
      quantity: availableQuantity,
      fulfilledQuantity: availableQuantity,
      shortageQuantity,
      reservedQuantity: availableQuantity,
      packed: availableQuantity === requestedQuantity,
    };
    const itemRef = db.collection("orderItems").doc(String(item.itemId ?? ""));
    if (item.itemId) {
      transaction.update(itemRef, {
        quantity: availableQuantity,
        fulfilledQuantity: availableQuantity,
        shortageQuantity,
        reservedQuantity: availableQuantity,
        packed: false,
        updatedAt: Timestamp.now(),
      });
    }
    const totalPrice = calculateOrderTotal(items);
    transaction.update(orderRef, {
      items,
      totalPrice,
      status: "substitution_required",
      statusHistory: [...(Array.isArray(order.statusHistory) ? order.statusHistory : []),
        {status: "substitution_required", at: Timestamp.now(), by: request.auth!.uid}],
      updatedAt: Timestamp.now(),
    });
    transaction.set(db.collection("inventorySnapshots").doc(), {
      productId,
      orderId,
      quantity: stock + shortageQuantity,
      change: shortageQuantity,
      reason: "shortage_reservation_released",
      createdAt: Timestamp.now(),
    });
    transaction.set(db.collection("orderEvents").doc(), {
      orderId,
      fromStatus: "processing",
      status: "substitution_required",
      note: `Hiány jelzése: ${shortageQuantity} egység helyettesítés szükséges.`,
      actorId: request.auth!.uid,
      createdAt: Timestamp.now(),
    });
  });
  return {success: true};
});

export const proposeSubstitution = onCall({region: "europe-west1"}, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Bejelentkezés szükséges.");
  const orderId = typeof request.data?.orderId === "string" ? request.data.orderId : "";
  const orderItemId = typeof request.data?.orderItemId === "string" ? request.data.orderItemId : "";
  const substitutionProductId = typeof request.data?.substitutionProductId === "string" ?
    request.data.substitutionProductId : "";
  const requestedQuantity = request.data?.quantity;
  if (!orderId || !orderItemId || !substitutionProductId ||
    !Number.isInteger(requestedQuantity) || requestedQuantity < 1) {
    throw new HttpsError("invalid-argument", "Hiányzó helyettesítési adat.");
  }
  const orderRef = db.collection("orders").doc(orderId);
  const order = await orderRef.get();
  if (!order.exists || !Array.isArray(order.data()?.producerIds) ||
    !order.data()?.producerIds.includes(request.auth.uid) ||
    !(await isProducer(request.auth.uid))) {
    throw new HttpsError("permission-denied", "Csak a rendeléshez tartozó termelő javasolhat helyettesítést.");
  }
  const substitutionRef = db.collection("substitutions").doc();
  await db.runTransaction(async (transaction) => {
    const pendingSubstitutions = await transaction.get(db.collection("substitutions")
      .where("orderId", "==", orderId)
      .where("status", "==", "pending_customer"));
    if (pendingSubstitutions.docs.some((pending) => pending.data().orderItemId === orderItemId)) {
      throw new HttpsError("already-exists", "Ehhez a rendelési tételhez már van függőben lévő helyettesítés.");
    }
    const substituteRef = db.collection("products").doc(substitutionProductId);
    const itemRef = db.collection("orderItems").doc(orderItemId);
    const substitute = await transaction.get(substituteRef);
    if (!substitute.exists) throw new HttpsError("not-found", "A helyettesítő termék nem található.");
    const item = await transaction.get(itemRef);
    if (!item.exists || item.data()?.orderId !== orderId) {
      throw new HttpsError("not-found", "A rendelési tétel nem található.");
    }
    const itemData = item.data() ?? {};
    const shortageQuantity = Number(itemData.shortageQuantity ?? 0);
    if (shortageQuantity <= 0 || requestedQuantity > shortageQuantity) {
      throw new HttpsError("failed-precondition", "Ehhez a tételhez nincs rögzített hiány.");
    }
    transaction.create(substitutionRef, {
      orderId,
      orderItemId,
      originalProductId: itemData.productId ?? "",
      substitutionProductId,
      quantity: requestedQuantity,
      price: Number(substitute.data()?.price ?? 0),
      status: "pending_customer",
      proposedBy: request.auth!.uid,
      createdAt: Timestamp.now(),
    });
    transaction.update(orderRef, {
      status: "substitution_required",
      updatedAt: Timestamp.now(),
    });
  });
  return {success: true, substitutionId: substitutionRef.id};
});

export const decideSubstitution = onCall({region: "europe-west1"}, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Bejelentkezés szükséges.");
  const substitutionId = typeof request.data?.substitutionId === "string" ? request.data.substitutionId : "";
  const accepted = request.data?.accepted;
  if (!substitutionId || typeof accepted !== "boolean") {
    throw new HttpsError("invalid-argument", "Hiányzó helyettesítési döntés.");
  }
  const substitutionRef = db.collection("substitutions").doc(substitutionId);
  await db.runTransaction(async (transaction) => {
    const substitution = await transaction.get(substitutionRef);
    if (!substitution.exists) throw new HttpsError("not-found", "A helyettesítési javaslat nem található.");
    const data = substitution.data() ?? {};
    const orderRef = db.collection("orders").doc(String(data.orderId));
    const order = await transaction.get(orderRef);
    if (!order.exists || order.data()?.userId !== request.auth!.uid || data.status !== "pending_customer") {
      throw new HttpsError("permission-denied", "Ez a helyettesítési döntés nem engedélyezett.");
    }
    const pendingSubstitutions = await transaction.get(db.collection("substitutions")
      .where("orderId", "==", String(data.orderId))
      .where("status", "==", "pending_customer"));
    const hasOtherPendingSubstitution = pendingSubstitutions.docs.some((entry) => entry.id !== substitutionId);
    if (accepted) {
      const substituteRef = db.collection("products").doc(String(data.substitutionProductId));
      const substitute = await transaction.get(substituteRef);
      const substituteData = substitute.data() ?? {};
      const quantity = Number(data.quantity ?? 1);
      const stock = Number(substituteData.stockQuantity ?? substituteData.stock ?? substituteData.unit ?? 0);
      if (!substitute.exists || stock < quantity) {
        throw new HttpsError("failed-precondition", "A helyettesítő termék készlete időközben elfogyott.");
      }
      const orderData = order.data() ?? {};
      const items = Array.isArray(orderData.items) ? [...orderData.items] : [];
      const itemIndex = items.findIndex((entry: {itemId?: string}) => entry.itemId === data.orderItemId);
      if (itemIndex >= 0) {
        items[itemIndex] = {
          ...items[itemIndex],
          shortageQuantity: 0,
        };
      }
      const totalPrice = calculateOrderTotal(items) +
        Number(substituteData.price ?? data.price ?? 0) * quantity;
      const substituteItemRef = db.collection("orderItems").doc();
      const substituteItem = {
        itemId: substituteItemRef.id,
        productId: data.substitutionProductId,
        productName: substituteData.name ?? "Helyettesítő termék",
        price: Number(substituteData.price ?? data.price ?? 0),
        quantity,
        fulfilledQuantity: quantity,
        reservedQuantity: quantity,
        shortageQuantity: 0,
        packed: false,
        image: substituteData.image ?? substituteData.imgUrl ?? "",
        producerId: substituteData.producerId ?? substituteData.createdBy ?? "",
      };
      items.push(substituteItem);
      transaction.update(substituteRef, {
        stockQuantity: stock - quantity,
        inStock: stock - quantity > 0,
        updatedAt: Timestamp.now(),
      });
      transaction.update(orderRef, {items, totalPrice, updatedAt: Timestamp.now()});
      transaction.update(db.collection("orderItems").doc(String(data.orderItemId)), {
        quantity: itemIndex >= 0 ? Number(items[itemIndex]?.quantity ?? 0) : 0,
        fulfilledQuantity: itemIndex >= 0 ? Number(items[itemIndex]?.quantity ?? 0) : 0,
        shortageQuantity: 0,
        updatedAt: Timestamp.now(),
      });
      transaction.set(substituteItemRef, {
        orderId: data.orderId,
        productId: substituteItem.productId,
        productName: substituteItem.productName,
        price: substituteItem.price,
        quantity: substituteItem.quantity,
        fulfilledQuantity: substituteItem.fulfilledQuantity,
        reservedQuantity: substituteItem.reservedQuantity,
        shortageQuantity: 0,
        producerId: substituteItem.producerId,
        packed: false,
        createdAt: Timestamp.now(),
      });
      transaction.set(db.collection("inventorySnapshots").doc(), {
        productId: data.substitutionProductId,
        orderId: data.orderId,
        quantity: stock - quantity,
        change: -quantity,
        reason: "substitution_accepted",
        createdAt: Timestamp.now(),
      });
    }
    if (!accepted) {
      const orderData = order.data() ?? {};
      const items = Array.isArray(orderData.items) ? [...orderData.items] : [];
      const itemIndex = items.findIndex((entry: {itemId?: string}) => entry.itemId === data.orderItemId);
      if (itemIndex >= 0) {
        const item = items[itemIndex];
        const fulfilledQuantity = Number(item.fulfilledQuantity ?? item.quantity ?? 0);
        items[itemIndex] = {
          ...item,
          quantity: fulfilledQuantity,
          shortageQuantity: 0,
          reservedQuantity: fulfilledQuantity,
        };
        const totalPrice = calculateOrderTotal(items);
        transaction.update(orderRef, {items, totalPrice, updatedAt: Timestamp.now()});
        transaction.update(db.collection("orderItems").doc(String(data.orderItemId)), {
          quantity: fulfilledQuantity,
          shortageQuantity: 0,
          reservedQuantity: fulfilledQuantity,
          updatedAt: Timestamp.now(),
        });
      }
    }
    transaction.update(substitutionRef, {
      status: accepted ? "accepted" : "rejected",
      decidedBy: request.auth!.uid,
      decidedAt: Timestamp.now(),
    });
    const nextStatus = hasOtherPendingSubstitution ? "substitution_required" : "processing";
    const now = Timestamp.now();
    const statusHistory = order.data()?.statusHistory;
    transaction.update(orderRef, {
      status: nextStatus,
      statusHistory: [...(Array.isArray(statusHistory) ? statusHistory : []),
        {status: nextStatus, at: now, by: request.auth!.uid}],
      updatedAt: now,
    });
    transaction.set(db.collection("orderEvents").doc(), {
      orderId: String(data.orderId),
      fromStatus: "substitution_required",
      status: nextStatus,
      note: accepted ? "A vásárló elfogadta a helyettesítést." : "A vásárló a hiányzó mennyiséget elutasította.",
      actorId: request.auth!.uid,
      createdAt: now,
    });
  });
  return {success: true};
});

export const getWeeklyRecommendations = onCall({region: "europe-west1"}, async (request) => {
  if (!request.auth) throw new HttpsError("unauthenticated", "Bejelentkezés szükséges.");
  const userSnapshot = await db.collection("users").doc(request.auth.uid).get();
  const userData = userSnapshot.data() ?? {};
  if (userData.isAdmin === true || userData.isProductowner === true ||
    request.auth.token.email === "teszt@gmail.com") {
    throw new HttpsError("failed-precondition", "Ajánlás csak vásárlói fiókokhoz érhető el.");
  }
  const [orderSnapshot, ownOrderSnapshot] = await Promise.all([
    db.collection("orders").limit(100).get(),
    db.collection("orders").where("userId", "==", request.auth.uid).get(),
  ]);
  const validOrders = orderSnapshot.docs
    .map((entry) => ({id: entry.id, data: entry.data()}))
    .filter((entry) => !["draft", "cancelled", "rejected"].includes(String(entry.data.status)))
    .sort((left, right) => {
      const leftTime = left.data.createdAt?.toMillis?.() ?? 0;
      const rightTime = right.data.createdAt?.toMillis?.() ?? 0;
      return rightTime - leftTime;
    });
  const otherOrders = validOrders
    .filter((entry) => entry.data.userId !== request.auth!.uid)
    .slice(0, 20);
  const otherProductFrequency = new Map<string, number>();
  otherOrders.forEach((entry) => {
    const items = entry.data.items;
    if (!Array.isArray(items)) return;
    items.forEach((item: {productId?: unknown}) => {
      if (typeof item.productId !== "string") return;
      otherProductFrequency.set(item.productId, (otherProductFrequency.get(item.productId) ?? 0) + 1);
    });
  });
  const otherProductIds = [...otherProductFrequency.entries()]
    .sort((left, right) => right[1] - left[1])
    .map(([productId]) => productId);
  const ownOrders = ownOrderSnapshot.docs
    .map((entry) => ({id: entry.id, data: entry.data()}))
    .filter((entry) => !["draft", "cancelled", "rejected"].includes(String(entry.data.status)));
  const ownProductIds = [...new Set(ownOrders.flatMap((entry) => {
    const items = entry.data.items;
    return Array.isArray(items) ? items
      .map((item: {productId?: unknown}) => item.productId)
      .filter((id): id is string => typeof id === "string") : [];
  }))];
  const ownProductIdSet = new Set(ownProductIds);
  const recommendedOtherProductIds = otherProductIds.filter((id) => !ownProductIdSet.has(id));
  await db.collection("recommendationProfiles").doc(request.auth.uid).set({
    userId: request.auth.uid,
    preferredProducts: ownProductIds,
    updatedAt: Timestamp.now(),
  }, {merge: true});
  const [ownProductSnapshots, otherProductSnapshots] = await Promise.all([
    Promise.all(ownProductIds.map((id) => db.collection("products").doc(id).get())),
    Promise.all(recommendedOtherProductIds.map((id) => db.collection("products").doc(id).get())),
  ]);
  const toAvailableProducts = (snapshots: FirebaseFirestore.DocumentSnapshot[]) => snapshots
    .filter((entry) => entry.exists && entry.data()?.inStock === true)
    .map((entry) => ({id: entry.id, ...entry.data()}))
    .slice(0, 6);
  return {
    products: toAvailableProducts(ownProductSnapshots),
    othersProducts: toAvailableProducts(otherProductSnapshots),
  };
});

export const deleteUserByAdmin = onCall(async (request) => {
  if (!request.auth) {
    throw new HttpsError("unauthenticated", "Bejelentkezés szükséges.");
  }

  const caller = await db.collection("users").doc(request.auth.uid).get();
  const isAdmin = caller.data()?.isAdmin === true || request.auth.token.email === "teszt@gmail.com";
  if (!isAdmin) {
    throw new HttpsError("permission-denied", "Admin jogosultság szükséges.");
  }

  const uid = typeof request.data?.uid === "string" ? request.data.uid : "";
  if (!uid || uid === request.auth.uid) {
    throw new HttpsError("invalid-argument", "Érvénytelen felhasználó.");
  }

  await getAuth().deleteUser(uid);
  await db.collection("users").doc(uid).delete();
  return {success: true};
});

// export const helloWorld = onRequest((request, response) => {
//   logger.info("Hello logs!", {structuredData: true});
//   response.send("Hello from Firebase!");
// });
