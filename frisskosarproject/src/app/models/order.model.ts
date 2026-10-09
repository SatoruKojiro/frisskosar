export interface OrderItem {
  productId: string;
  productName: string;
  price: number;
  quantity: number;
  image?: string;
  producerId?: string;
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
  deliveryAddress?: string;
  customerNote?: string;
  statusHistory?: OrderStatusEvent[];
  createdAt: Date | any;
  updatedAt?: Date | any;
}
