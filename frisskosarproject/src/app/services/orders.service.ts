import { Injectable, inject } from '@angular/core';
import {
  getFirestore,
  Firestore,
  collection,
  query,
  where,
  getDocs,
  getDoc,
  Timestamp,
  updateDoc,
  doc
} from 'firebase/firestore';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { FirebaseService } from './firebase.service';
import { Order, OrderItem, OrderStatus } from '../models/order.model';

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
        items: OrderItem[];
        totalPrice: number;
        fulfillment: Order['fulfillment'];
        fulfillmentPoint?: string;
        deliveryAddress?: string;
        customerNote?: string;
      }, { success: boolean; orderId: string }>(functions, 'createOrderWithInventoryReservation');
      const result = await createOrder({
        items: order.items,
        totalPrice: order.totalPrice,
        fulfillment: order.fulfillment,
        fulfillmentPoint: order.fulfillmentPoint,
        deliveryAddress: order.deliveryAddress,
        customerNote: order.customerNote
      });
      return result.data.orderId;
    } catch (error: any) {
      console.error('Error creating order:', error);
      throw new Error('Failed to create order');
    }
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

  /**
   * Update order status (admin only)
   */
  async updateOrderStatus(orderId: string, status: Order['status']): Promise<void> {
    try {
      const orderRef = doc(this.firestore, 'orders', orderId);
      const currentOrder = await this.getOrder(orderId);
      if (!currentOrder || !this.canTransition(currentOrder.status, status)) {
        throw new Error(`Invalid order transition: ${currentOrder?.status} -> ${status}`);
      }
      const statusHistory = [
        ...(currentOrder?.statusHistory || []),
        { status, at: Timestamp.now() }
      ];
      await updateDoc(orderRef, {
        status: status,
        statusHistory,
        updatedAt: Timestamp.now()
      });
    } catch (error: any) {
      console.error('Error updating order status:', error);
      throw new Error('Failed to update order status');
    }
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
        productId: item['productId'] ?? item['productID'] ?? '',
        productName: item['productName'] ?? item['name'] ?? 'Product',
        price: Number(item['price'] ?? 0),
        quantity: Number(item['quantity'] ?? item['unit'] ?? 1),
        image: item['image'] ?? item['imgUrl'],
        producerId: item['producerId']
      })),
      totalPrice: Number(data['totalPrice'] ?? 0),
      status,
      fulfillment: data['fulfillment'] ?? (data['deliveryZoneId'] ? 'delivery' : 'pickup'),
      fulfillmentPoint: data['fulfillmentPoint'] ?? data['pickupPointId'] ?? data['deliveryZoneId'],
      deliveryAddress: data['deliveryAddress'] ?? '',
      customerNote: data['customerNote'] ?? '',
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

  private canTransition(from: Order['status'], to: Order['status']): boolean {
    const transitions: Record<Order['status'], Order['status'][]> = {
      draft: ['submitted', 'cancelled'],
      submitted: ['inventory_reserved', 'rejected', 'cancelled'],
      inventory_reserved: ['confirmed'],
      confirmed: ['processing', 'cancelled'],
      processing: ['substitution_required', 'packed', 'cancelled'],
      substitution_required: ['processing'],
      packed: ['ready_for_pickup', 'out_for_delivery'],
      ready_for_pickup: ['completed'],
      out_for_delivery: ['completed'],
      completed: [],
      cancelled: [],
      rejected: []
    };

    return transitions[from]?.includes(to) ?? false;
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
