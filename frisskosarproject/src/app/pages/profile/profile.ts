import { Component, signal, computed, inject, OnInit, effect } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../services/auth.service';
import { OrdersService } from '../../services/orders.service';
import { Order } from '../../models/order.model';
import { Substitution } from '../../models/order.model';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { FormsModule } from '@angular/forms';
import { PushNotificationService } from '../../services/push-notification.service';
import { ProductsService } from '../../services/products.service';

@Component({
  selector: 'app-profile',
  standalone: true,
  imports: [CommonModule, RouterLink, TranslatePipe, FormsModule],
  templateUrl: './profile.html',
  styleUrl: './profile.scss',
})
export class Profile implements OnInit {
  private authService = inject(AuthService);
  private ordersService = inject(OrdersService);
  private pushNotificationService = inject(PushNotificationService);
  private productsService = inject(ProductsService);

  currentUser = this.authService.currentUser;
  orders = signal<Order[]>([]);
  substitutions = signal<Substitution[]>([]);
  notifications = computed(() => this.orders()
    .flatMap(order => (order.statusHistory || []).map(event => ({
      orderId: order.id,
      status: event.status,
      at: event.at
    })))
    .sort((left, right) => this.toTime(right.at) - this.toTime(left.at)));
  isLoadingOrders = signal(false);
  isEditing = signal(false);
  isSavingProfile = signal(false);
  profileName = signal('');
  profileError = signal('');
  profileSuccess = signal('');
  notificationError = signal('');
  orderActionError = signal('');
  cancellingOrderId = signal<string | null>(null);
  isEnablingNotifications = signal(false);
  notificationsEnabled = signal(false);

  private syncProfileName = effect(() => {
    if (!this.isEditing()) {
      this.profileName.set(this.currentUser()?.name || '');
    }
  });

  ngOnInit() {
    this.notificationsEnabled.set(this.pushNotificationService.isEnabledForCurrentUser());
    this.loadUserOrders();
  }

  async loadUserOrders() {
    if (this.isLoadingOrders()) {
      return;
    }
    try {
      this.isLoadingOrders.set(true);
      const user = this.authService.currentUser();
      
      if (user) {
        const userOrders = await this.ordersService.getUserOrders(user.uid);
        this.orders.set(userOrders);
        this.substitutions.set(await this.ordersService.getUserSubstitutions(user.uid, userOrders));
      }
    } catch (error) {
      console.error('Error loading orders:', error);
    } finally {
      this.isLoadingOrders.set(false);
    }
  }

  startEditing() {
    this.profileError.set('');
    this.profileSuccess.set('');
    this.profileName.set(this.currentUser()?.name || '');
    this.isEditing.set(true);
  }

  cancelEditing() {
    this.profileError.set('');
    this.profileSuccess.set('');
    this.profileName.set(this.currentUser()?.name || '');
    this.isEditing.set(false);
  }

  async saveProfile() {
    const trimmedName = this.profileName().trim();

    if (!trimmedName) {
      this.profileError.set('profile.nameRequired');
      return;
    }

    try {
      this.isSavingProfile.set(true);
      this.profileError.set('');

      await this.authService.updateCurrentUserProfile({ name: trimmedName });

      this.profileSuccess.set('profile.saveSuccess');
      this.isEditing.set(false);
    } catch (error) {
      console.error('Error saving profile:', error);
      this.profileError.set('profile.saveFailed');
    } finally {
      this.isSavingProfile.set(false);
    }
  }

  async cancelOrder(order: Order): Promise<void> {
    if (!order.id || this.cancellingOrderId()) {
      return;
    }

    if (!confirm('Biztosan lemondod ezt a rendelést?')) {
      return;
    }

    this.orderActionError.set('');
    this.cancellingOrderId.set(order.id);
    try {
      await this.ordersService.cancelOrder(order.id);
      await this.loadUserOrders();
    } catch (error) {
      console.error('Error cancelling order:', error);
      const firebaseError = error as { message?: string; code?: string };
      this.orderActionError.set(firebaseError.message || firebaseError.code || 'A rendelés lemondása sikertelen.');
    } finally {
      this.cancellingOrderId.set(null);
    }
  }

  async decideSubstitution(substitution: Substitution, accepted: boolean): Promise<void> {
    try {
      await this.ordersService.decideSubstitution(substitution.id, accepted);
      const user = this.authService.currentUser();
      if (user) {
        await this.loadUserOrders();
      }
    } catch (error) {
      console.error('Error deciding substitution:', error);
    }
  }

  getOriginalProductName(substitution: Substitution): string {
    const order = this.orders().find(entry => entry.id === substitution.orderId);
    const item = order?.items.find(entry => entry.itemId === substitution.orderItemId)
      ?? order?.items.find(entry => entry.productId === substitution.originalProductId);
    return item?.productName ?? substitution.originalProductId;
  }

  getSubstitutionProductName(substitution: Substitution): string {
    return this.productsService.getProductById(substitution.substitutionProductId)?.name
      ?? substitution.substitutionProductId;
  }

  async enablePushNotifications() {
    try {
      this.isEnablingNotifications.set(true);
      this.notificationError.set('');
      this.notificationsEnabled.set(await this.pushNotificationService.enableForCurrentUser());
      if (!this.notificationsEnabled()) {
        this.notificationError.set('profile.notificationsEnableFailed');
      }
    } catch (error) {
      console.error('Error enabling push notifications:', error);
      this.notificationError.set('profile.notificationsEnableFailed');
    } finally {
      this.isEnablingNotifications.set(false);
    }
  }

  memberSinceDate(): Date | null {
    const value = this.currentUser()?.createdAt;

    if (!value) {
      return null;
    }

    if (value instanceof Date) {
      return value;
    }

    if (typeof value === 'string' || typeof value === 'number') {
      const parsed = new Date(value);
      return Number.isNaN(parsed.getTime()) ? null : parsed;
    }

    if (typeof value === 'object' && 'toDate' in value && typeof (value as { toDate: () => Date }).toDate === 'function') {
      return (value as { toDate: () => Date }).toDate();
    }

    return null;
  }

  getStatusColor(status: string): string {
    switch (status) {
      case 'pending':
        return '#f59e0b';
      case 'confirmed':
        return '#3b82f6';
      case 'shipped':
        return '#8b5cf6';
      case 'delivered':
        return '#10b981';
      case 'cancelled':
        return '#ef4444';
      default:
        return '#6b7280';
    }
  }

  private toTime(value: Date | string | number | { toDate?: () => Date }): number {
    if (value instanceof Date) {
      return value.getTime();
    }

    if (typeof value === 'object' && value?.toDate) {
      return value.toDate().getTime();
    }

    if (typeof value === 'string' || typeof value === 'number') {
      return new Date(value).getTime();
    }

    return 0;
  }
}
