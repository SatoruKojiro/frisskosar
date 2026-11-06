import { Injectable, inject } from '@angular/core';
import {
  getFirestore,
  Firestore,
  collection,
  query,
  where,
  getDocs,
  getDoc,
  doc
} from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { FirebaseService } from './firebase.service';
import { Order, OrderItem, OrderStatus, Substitution } from '../models/order.model';

export interface InventorySnapshot {
  id: string;
  productId: string;
  orderId?: string;
  quantity: number;
  change: number;
  reason: string;
  createdAt: Date | any;
}

@Injectable({
  providedIn: 'root'
})
export class OrdersService {
  private firebaseService = inject(FirebaseService);
  private firestore: Firestore;

  constructor() {
    this.firestore = getFirestore(this.firebaseService.getApp());
  }

  /**
   * Create a new order
   */
  async createOrder(order: Order): Promise<string> {
    try {
      const functions = getFunctions(this.firebaseService.getApp(), 'europe-west1');
      const createOrder = httpsCallable<{
        items: Array<Pick<OrderItem, 'productId' | 'quantity'>>;
        idempotencyKey: string;
        fulfillment: Order['fulfillment'];
        fulfillmentPoint?: string;
        deliveryAddress?: string;
        customerNote?: string;
        timeSlotId?: string;
      }, { success: boolean; orderId: string }>(functions, 'createOrderWithInventoryReservation');
      const result = await createOrder({
        items: order.items.map(item => ({ productId: item.productId, quantity: item.quantity })),
        idempotencyKey: order.idempotencyKey ?? crypto.randomUUID(),
        fulfillment: order.fulfillment,
        fulfillmentPoint: order.fulfillmentPoint,
        deliveryAddress: order.deliveryAddress,
        customerNote: order.customerNote
        , timeSlotId: order.timeSlotId
      });
      return result.data.orderId;
    } catch (error: any) {
      console.error('Error creating order:', error);
      const message = typeof error?.message === 'string' && error.message.trim()
        ? error.message
        : 'Failed to create order';
      throw new Error(message);
    }

  }

  async cancelOrder(orderId: string): Promise<void> {
    const functions = getFunctions(this.firebaseService.getApp(), 'europe-west1');
    const cancel = httpsCallable<{ orderId: string }, { success: boolean }>(functions, 'cancelOrder');
    await cancel({ orderId });
  }

  async updateOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
    const functions = getFunctions(this.firebaseService.getApp(), 'europe-west1');
    const update = httpsCallable<{ orderId: string; status: OrderStatus }, { success: boolean }>(functions, 'updateOrderStatus');
    await update({ orderId, status });
  }

  async rollbackOrderStatus(orderId: string): Promise<void> {
    const functions = getFunctions(this.firebaseService.getApp(), 'europe-west1');
    const rollback = httpsCallable<{ orderId: string }, { success: boolean }>(
      functions, 'rollbackOrderStatus');
    await rollback({ orderId });
  }

  async updateOrderItemPacking(orderId: string, itemIndex: number, packed: boolean): Promise<void> {
    const functions = getFunctions(this.firebaseService.getApp(), 'europe-west1');
    const update = httpsCallable<{ orderId: string; itemIndex: number; packed: boolean }, { success: boolean }>(
      functions, 'updateOrderItemPacking');
    await update({ orderId, itemIndex, packed });
  }

  async reportItemShortage(orderId: string, itemIndex: number, availableQuantity: number): Promise<void> {
    const functions = getFunctions(this.firebaseService.getApp(), 'europe-west1');
    const report = httpsCallable<{
      orderId: string;
      itemIndex: number;
      availableQuantity: number;
    }, { success: boolean }>(functions, 'reportOrderItemShortage');
    await report({ orderId, itemIndex, availableQuantity });
  }

  async proposeSubstitution(
    orderId: string,
    orderItemId: string,
    substitutionProductId: string,
    quantity: number
  ): Promise<void> {
    const functions = getFunctions(this.firebaseService.getApp(), 'europe-west1');
    const propose = httpsCallable<{
      orderId: string;
      orderItemId: string;
      substitutionProductId: string;
      quantity: number;
    }, { success: boolean }>(
      functions, 'proposeSubstitution');
    await propose({ orderId, orderItemId, substitutionProductId, quantity });
  }

  async decideSubstitution(substitutionId: string, accepted: boolean): Promise<void> {
    const functions = getFunctions(this.firebaseService.getApp(), 'europe-west1');
    const decide = httpsCallable<{ substitutionId: string; accepted: boolean }, { success: boolean }>(
      functions, 'decideSubstitution');
    await decide({ substitutionId, accepted });
  }

  async getUserSubstitutions(userId: string, userOrders?: Order[]): Promise<Substitution[]> {
    const orders = userOrders ?? await this.getUserOrders(userId);
    const substitutions: Substitution[] = [];
    for (const order of orders) {
      if (order.id) {
        substitutions.push(...await this.getOrderSubstitutions(order.id));
      }
    }
    return substitutions;
  }

  async getOrderSubstitutions(orderId: string): Promise<Substitution[]> {
    const snapshot = await getDocs(query(
      collection(this.firestore, 'substitutions'),
      where('orderId', '==', orderId)
    ));
    return snapshot.docs.map(entry => {
      const data = entry.data() as Record<string, any>;
      return {
        id: entry.id,
        orderId: String(data['orderId'] ?? ''),
        orderItemId: String(data['orderItemId'] ?? ''),
        originalProductId: String(data['originalProductId'] ?? ''),
        substitutionProductId: String(data['substitutionProductId'] ?? ''),
        quantity: Number(data['quantity'] ?? 1),
        price: Number(data['price'] ?? 0),
        status: data['status'] ?? 'pending_customer'
      };
    });
  }

  /**
   * Get all orders for a specific user
   */
  async getUserOrders(userId: string): Promise<Order[]> {
    try {
      const q = query(
        collection(this.firestore, 'orders'),
        where('userId', '==', userId)
      );

      const querySnapshot = await getDocs(q);
      const orders: Order[] = [];

      for (const orderDoc of querySnapshot.docs) {
        orders.push(await this.normalizeOrder(orderDoc.id, orderDoc.data()));
      }

      return orders.sort((left, right) => this.getOrderTime(right) - this.getOrderTime(left));
    } catch (error: any) {
      console.error('Error fetching user orders:', error);
      return [];
    }
  }

  /**
   * Get all orders (admin only)
   */
  async getAllOrders(): Promise<Order[]> {
    try {
      const q = query(
        collection(this.firestore, 'orders'),
      );

      const querySnapshot = await getDocs(q);
      const orders: Order[] = [];

      for (const orderDoc of querySnapshot.docs) {
        orders.push(await this.normalizeOrder(orderDoc.id, orderDoc.data()));
      }

      return orders;
    } catch (error: any) {
      console.error('Error fetching all orders:', error);
      return [];
    }
  }

  async getProducerOrders(producerId: string): Promise<Order[]> {
    try {
      const querySnapshot = await getDocs(query(
        collection(this.firestore, 'orders'),
        where('producerIds', 'array-contains', producerId)
      ));
      const orders = await Promise.all(querySnapshot.docs.map(orderDoc => this.normalizeOrder(orderDoc.id, orderDoc.data())));
      return orders.sort((left, right) => this.getOrderTime(right) - this.getOrderTime(left));
    } catch (error) {
      console.error('Error fetching producer orders:', error);
      return [];
    }
  }

  async getInventorySnapshots(productIds: string[]): Promise<InventorySnapshot[]> {
      const snapshots = await Promise.all([...new Set(productIds)].map(productId => getDocs(query(
        collection(this.firestore, 'inventorySnapshots'),
        where('productId', '==', productId)
      ))));
      return snapshots.flatMap(snapshot => snapshot.docs.map(entry => {
        const data = entry.data() as Record<string, any>;
        return {
          id: entry.id,
          productId: String(data['productId'] ?? ''),
          orderId: data['orderId'],
          quantity: Number(data['quantity'] ?? 0),
          change: Number(data['change'] ?? 0),
          reason: String(data['reason'] ?? ''),
          createdAt: this.toDate(data['createdAt'])
        };
      })).sort((left, right) => this.getOrderTime({ createdAt: right.createdAt } as Order) -
        this.getOrderTime({ createdAt: left.createdAt } as Order));
  }

  /**
   * Get order by id
   */
  async getOrder(orderId: string): Promise<Order | null> {
    try {
      const q = query(
        collection(this.firestore, 'orders'),
        where('__name__', '==', orderId)
      );

      const querySnapshot = await getDocs(q);
      if (querySnapshot.empty) {
        return null;
      }

      const doc = querySnapshot.docs[0];
      return this.normalizeOrder(doc.id, doc.data());
    } catch (error: any) {
      console.error('Error fetching order:', error);
      return null;
    }
  }

  private toDate(value: any): Date | any {
    if (value?.toDate) {
      return value.toDate();
    }

    return value;
  }

  private async normalizeOrder(id: string, data: Record<string, any>): Promise<Order> {
    const items = Array.isArray(data['items'])
      ? data['items']
      : await this.getOrderItems(id);
    const user = await this.getUser(data['userId']);
    const status = this.normalizeStatus(data['status']);

    return {
      id,
      userId: data['userId'] ?? '',
      userEmail: data['userEmail'] ?? user?.['email'] ?? '',
      userName: data['userName'] ?? user?.['name'] ?? data['userId'] ?? 'Unknown customer',
      items: items.map((item: Record<string, any>) => ({
        itemId: item['itemId'],
        productId: item['productId'] ?? item['productID'] ?? '',
        productName: item['productName'] ?? item['name'] ?? 'Product',
        price: Number(item['price'] ?? 0),
        quantity: Number(item['quantity'] ?? item['unit'] ?? 1),
        fulfilledQuantity: item['fulfilledQuantity'] == null
          ? undefined : Number(item['fulfilledQuantity']),
        shortageQuantity: item['shortageQuantity'] == null
          ? undefined : Number(item['shortageQuantity']),
        reservedQuantity: item['reservedQuantity'] == null
          ? undefined : Number(item['reservedQuantity']),
        substitutionProductId: item['substitutionProductId'],
        substitutionQuantity: item['substitutionQuantity'] == null
          ? undefined : Number(item['substitutionQuantity']),
        substitutionPrice: item['substitutionPrice'] == null
          ? undefined : Number(item['substitutionPrice']),
        image: item['image'] ?? item['imgUrl'],
        producerId: item['producerId']
        , packed: item['packed'] === true
      })),
      totalPrice: Number(data['totalPrice'] ?? 0),
      status,
      fulfillment: data['fulfillment'] ?? (data['deliveryZoneId'] ? 'delivery' : 'pickup'),
      fulfillmentPoint: data['fulfillmentPoint'] ?? data['pickupPointId'] ?? data['deliveryZoneId'],
      timeSlotId: data['timeSlotId'] ?? '',
      deliveryAddress: data['deliveryAddress'] ?? '',
      customerNote: data['customerNote'] ?? '',
      idempotencyKey: data['idempotencyKey'],
      statusHistory: (data['statusHistory'] ?? []).map((event: Record<string, any>) => ({
        ...event,
        status: this.normalizeStatus(event['status']),
        at: this.toDate(event['at'])
      })),
      createdAt: this.toDate(data['createdAt']),
      updatedAt: this.toDate(data['updatedAt'])
    };
  }

  private async getOrderItems(orderId: string): Promise<Record<string, any>[]> {
    try {
      const itemsSnapshot = await getDocs(query(
        collection(this.firestore, 'orderItems'),
        where('orderId', '==', orderId)
      ));

      return itemsSnapshot.docs.map((itemDoc) => itemDoc.data());
    } catch (error) {
      console.warn('Order items unavailable:', error);
      return [];
    }
  }

  private async getUser(userId: string): Promise<Record<string, any> | null> {
    if (!userId) {
      return null;
    }

    try {
      const userSnapshot = await getDoc(doc(this.firestore, 'users', userId));
      return userSnapshot.exists() ? userSnapshot.data() : null;
    } catch {
      return null;
    }
  }

  private normalizeStatus(status: string | undefined): Order['status'] {
    const statusMap: Record<string, Order['status']> = {
      draft: 'draft',
      submitted: 'submitted',
      pending: 'submitted',
      inventory_reserved: 'inventory_reserved',
      processing: 'processing',
      preparing: 'processing',
      substitution_required: 'substitution_required',
      packed: 'packed',
      ready_for_pickup: 'ready_for_pickup',
      ready: 'ready_for_pickup',
      out_for_delivery: 'out_for_delivery',
      picked_up: 'completed',
      completed: 'completed',
      delivered: 'completed',
      rejected: 'rejected',
      cancelled: 'cancelled',
      confirmed: 'confirmed'
    };

    return statusMap[status ?? ''] ?? 'submitted';
  }

  private getOrderTime(order: Order): number {
    const createdAt = order.createdAt as Date | string | number | undefined;

    if (createdAt instanceof Date) {
      return createdAt.getTime();
    }

    if (typeof createdAt === 'string' || typeof createdAt === 'number') {
      return new Date(createdAt).getTime();
    }

    return 0;
  }
}
