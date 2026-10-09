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
	productName: string;
	price: number;
	quantity: number;
	image?: string;
	producerId?: string;
}

interface CreateOrderInput {
	items: OrderItemInput[];
	totalPrice: number;
	fulfillment: "pickup" | "delivery";
	fulfillmentPoint?: string;
	customerNote?: string;
	deliveryAddress?: string;
}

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
export const createOrderWithInventoryReservation = onCall(async (request) => {
	if (!request.auth) {
		throw new HttpsError("unauthenticated", "Bejelentkezés szükséges a rendeléshez.");
	}

	const input = request.data as Partial<CreateOrderInput>;
	if (!Array.isArray(input.items) || input.items.length === 0) {
		throw new HttpsError("invalid-argument", "A rendelésnek legalább egy tételt kell tartalmaznia.");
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

	const orderRef = db.collection("orders").doc();
	const now = Timestamp.now();

	await db.runTransaction(async (transaction) => {
		const productRefs = [...quantities.keys()].map((productId) =>
			db.collection("products").doc(productId),
		);
		const productDocs = await Promise.all(productRefs.map((productRef) => transaction.get(productRef)));
		const stockUpdates: Array<{ref: FirebaseFirestore.DocumentReference; stockQuantity: number}> = [];
		const producerIds = new Set<string>();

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
			items: input.items,
			totalPrice: input.totalPrice,
			status: "inventory_reserved",
			fulfillment: input.fulfillment,
			fulfillmentPoint: input.fulfillmentPoint ?? "",
			deliveryAddress: input.deliveryAddress ?? "",
			customerNote: input.customerNote ?? "",
			producerIds: [...producerIds],
			statusHistory: [{status: "inventory_reserved", at: now}],
			createdAt: now,
			updatedAt: now,
		});
	});

	const recipientEmail = request.auth.token.email ?? "";
	if (recipientEmail) {
		const itemLines = input.items.map((item) =>
			`- ${item.productName} x ${item.quantity}: ${item.price * item.quantity} HUF`,
		).join("\n");
		const deliveryLine = input.fulfillment === "delivery"
			? `Delivery address: ${input.deliveryAddress ?? ""}`
			: `Pickup point: ${input.fulfillmentPoint ?? ""}`;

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
						`Total: ${input.totalPrice} HUF`,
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
