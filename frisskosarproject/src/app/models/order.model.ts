export interface OrderItem {
  itemId?: string;
  productId: string;
  productName: string;
  price: number;
  quantity: number;
  fulfilledQuantity?: number;
  shortageQuantity?: number;
  substitutionProductId?: string;
  substitutionQuantity?: number;
  substitutionPrice?: number;
  reservedQuantity?: number;
  image?: string;
  producerId?: string;
  packed?: boolean;
}

export type OrderStatus =
  | 'draft'
  | 'submitted'
  | 'inventory_reserved'
  | 'confirmed'
  | 'processing'
  | 'substitution_required'
  | 'packed'
  | 'ready_for_pickup'
  | 'out_for_delivery'
  | 'completed'
  | 'cancelled'
  | 'rejected';

export interface OrderStatusEvent {
  status: OrderStatus;
  at: Date | any;
  note?: string;
}

export interface Order {
  id?: string;
  userId: string;
  userEmail: string;
  userName: string;
  items: OrderItem[];
  totalPrice: number;
  status: OrderStatus;
  fulfillment: 'pickup' | 'delivery';
  fulfillmentPoint?: string;
  timeSlotId?: string;
  deliveryAddress?: string;
  customerNote?: string;
  statusHistory?: OrderStatusEvent[];
  createdAt: Date | any;
  updatedAt?: Date | any;
  idempotencyKey?: string;
  inventoryReleasedAt?: Date | any;
}

export interface TimeSlot {
  id: string;
  producerId?: string;
  label?: string;
  startTime: string;
  endTime: string;
  active: boolean;
}

export interface Substitution {
  id: string;
  orderId: string;
  orderItemId: string;
  originalProductId: string;
  substitutionProductId: string;
  quantity: number;
  price: number;
  status: 'pending_customer' | 'accepted' | 'rejected' | 'cancelled';
}
