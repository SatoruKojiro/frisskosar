import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { CartService } from '../../services/cart.service';
import { AuthService } from '../../services/auth.service';
import { OrdersService } from '../../services/orders.service';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { LanguageService } from '../../services/language.service';
import { LogisticsOption, LogisticsService } from '../../services/logistics.service';
import { TimeSlot } from '../../models/order.model';

@Component({
  selector: 'app-cart',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, TranslatePipe],
  templateUrl: './cart.html',
  styleUrl: './cart.scss',
})
export class Cart implements OnInit {
  private cartService = inject(CartService);
  private authService = inject(AuthService);
  private ordersService = inject(OrdersService);
  private languageService = inject(LanguageService);
  private router = inject(Router);
  private logisticsService = inject(LogisticsService);

  cartItems = this.cartService.cartItems;
  cartTotal = this.cartService.cartTotal;
  isLoggedIn = this.authService.isLoggedIn;
  currentUser = this.authService.currentUser;

  isProcessing = signal(false);
  orderError = signal('');
  fulfillment = 'pickup' as 'pickup' | 'delivery';
  fulfillmentPoint = '';
  deliveryAddress = '';
  customerNote = '';
  pickupPoints = signal<LogisticsOption[]>([]);
  deliveryZones = signal<LogisticsOption[]>([]);
  timeSlots = signal<TimeSlot[]>([]);
  timeSlotId = '';

  async ngOnInit() {
    const [pickupPoints, deliveryZones, timeSlots] = await Promise.all([
      this.logisticsService.getPickupPoints(),
      this.logisticsService.getDeliveryZones(),
      this.logisticsService.getTimeSlots()
    ]);

    this.pickupPoints.set(pickupPoints);
    this.deliveryZones.set(deliveryZones);
    this.timeSlots.set(timeSlots);
  }

  removeFromCart(productId: string) {
    this.cartService.removeFromCart(productId);
  }

  updateQuantity(productId: string, quantity: number) {
    if (quantity > 0) {
      this.cartService.updateQuantity(productId, quantity);
    } else {
      this.removeFromCart(productId);
    }
  }

  increaseQuantity(productId: string) {
    const item = this.cartItems().find(i => i.id === productId);
    if (item) {
      this.updateQuantity(productId, item.quantity + 1);
    }
  }

  decreaseQuantity(productId: string) {
    const item = this.cartItems().find(i => i.id === productId);
    if (item && item.quantity > 1) {
      this.updateQuantity(productId, item.quantity - 1);
    }
  }

  clearCart() {
    if (confirm(this.languageService.t('msg.cart.confirmClear'))) {
      this.cartService.clearCart();
    }
  }

  async checkout() {
    this.orderError.set('');

    if (!this.isLoggedIn()) {
      this.router.navigate(['/login']);
      return;
    }

    if (this.cartItems().length === 0) {
      this.orderError.set(this.languageService.t('msg.cart.empty'));
      return;
    }

    if (!this.fulfillmentPoint.trim()) {
      this.orderError.set(this.languageService.t('msg.cart.fulfillmentRequired'));
      return;
    }
    if (this.timeSlots().length > 0 && !this.timeSlotId) {
      this.orderError.set(this.languageService.t('msg.cart.timeSlotRequired'));
      return;
    }

    if (this.fulfillment === 'delivery' && !this.isSzegedAreaAddress(this.deliveryAddress)) {
      this.orderError.set(this.languageService.t('msg.cart.deliveryAddressOutsideArea'));
      return;
    }

    try {
      this.isProcessing.set(true);
      const user = this.currentUser();

      if (!user) {
        this.orderError.set(this.languageService.t('msg.cart.userNotFound'));
        return;
      }

      // Create order from cart items
      const storageKey = 'frisskosar-checkout-request';
      const existingRequest = typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(storageKey) : null;
      const idempotencyKey = existingRequest || crypto.randomUUID();
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(storageKey, idempotencyKey);
      }
      const order = {
        userId: user.uid,
        userEmail: user.email,
        userName: user.name,
        items: this.cartItems().map(item => ({
          productId: item.id,
          productName: item.name,
          price: item.price,
          quantity: item.quantity,
          image: item.image,
          producerId: item.createdBy
        })),
        totalPrice: this.cartTotal(),
        status: 'submitted' as const,
        fulfillment: this.fulfillment,
        fulfillmentPoint: this.fulfillmentPoint.trim(),
        timeSlotId: this.timeSlotId,
        deliveryAddress: this.fulfillment === 'delivery' ? this.deliveryAddress.trim() : '',
        customerNote: this.customerNote.trim(),
        statusHistory: [{ status: 'submitted' as const, at: new Date() }],
        createdAt: new Date(),
        idempotencyKey
      };

      const orderId = await this.ordersService.createOrder(order);

      // Clear cart after successful order
      this.cartService.clearCart();
      if (typeof sessionStorage !== 'undefined') {
        sessionStorage.removeItem(storageKey);
      }

      alert(this.languageService.t('msg.cart.orderPlaced', { id: orderId }));
      this.router.navigate(['/profile']);
    } catch (error: any) {
      const message = typeof error?.message === 'string' && error.message.trim()
        ? error.message
        : this.languageService.t('msg.cart.orderFailed');
      this.orderError.set(message);
      console.error('Checkout error:', error);
    } finally {
      this.isProcessing.set(false);
    }
  }

  private isSzegedAreaAddress(address: string): boolean {
    const normalizedAddress = address
      .trim()
      .toLocaleLowerCase('hu-HU')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    const allowedPlaces = [
      'szeged', 'algyo', 'bordany', 'deszk', 'domaszék', 'domaszek',
      'kistelek', 'kubekhaza', 'morahalom', 'roszke', 'sandorfalva',
      'szatymaz', 'tiszasziget', 'ujszentivan', 'zsombo'
    ];

    return allowedPlaces.some(place => normalizedAddress.includes(
      place.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    ));
  }
}
