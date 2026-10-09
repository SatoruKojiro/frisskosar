import { Component, signal, inject, OnInit, effect, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { OrdersService } from '../../services/orders.service';
import { ProductsService, Product } from '../../services/products.service';
import { ReviewsService } from '../../services/reviews.service';
import { ImageStorageService } from '../../services/image-storage.service';
import { Order, OrderStatus } from '../../models/order.model';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { ProductCategoryPipe } from '../../pipes/product-category.pipe';
import { LanguageService } from '../../services/language.service';
import { AuthService } from '../../services/auth.service';
import { UserData } from '../../models/user.model';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslatePipe, ProductCategoryPipe],
  templateUrl: './admin.html',
  styleUrl: './admin.scss',
})
export class Admin implements OnInit {
  private ordersService = inject(OrdersService);
  private productsService = inject(ProductsService);
  private reviewsService = inject(ReviewsService);
  private imageStorageService = inject(ImageStorageService);
  private languageService = inject(LanguageService);
  private authService = inject(AuthService);

  activeTab = signal<'products' | 'orders' | 'reviews' | 'users'>('reviews');
  showAddForm = signal(false);
  editingProductId = signal<string | null>(null);
  isLoadingOrders = signal(false);
  selectedOrderStatus = signal<{ [key: string]: string }>({});
  selectedOrder = signal<Order | null>(null);
  productSortKey = signal<'name' | 'price' | 'category' | 'stock'>('name');
  productSortDirection = signal<'asc' | 'desc'>('asc');
  orderSortKey = signal<'date' | 'customer' | 'total' | 'status'>('date');
  orderSortDirection = signal<'asc' | 'desc'>('desc');
  selectedProductImage: File | null = null;
  productImagePreview = signal('');
  isUploadingProductImage = signal(false);

  products = this.productsService.products;
  reviews = this.reviewsService.reviews;
  pendingReviews = this.reviewsService.pendingReviews;
  reviewedReviews = this.reviewsService.reviewedReviews;
  sortedProducts = signal<Product[]>([]);
  sortedOrders = signal<Order[]>([]);

  orders = signal<Order[]>([]);
  users = signal<UserData[]>([]);
  userRoleFilter = signal<'all' | 'admin' | 'productowner' | 'customer'>('all');
  filteredUsers = computed(() => {
    const role = this.userRoleFilter();
    return role === 'all'
      ? this.users()
      : this.users().filter(user => this.getUserRole(user) === role);
  });
  selectedUserId = signal<string | null>(null);
  selectedUserName = signal('');

  private syncProducts = effect(() => {
    this.products();
    this.sortProducts();
  });

  private syncOrders = effect(() => {
    this.orders();
    this.sortOrders();
  });

  newProduct: Omit<Product, 'id'> = {
    name: '',
    price: 0,
    description: '',
    category: 'Vegetables',
    image: '',
    inStock: true,
    stockQuantity: 0,
    seasonal: true,
    producerName: ''
  };

  ngOnInit() {
    this.loadUsers();
    this.sortProducts();
  }

  async loadUsers(): Promise<void> {
    try {
      this.users.set(await this.authService.getAllUsers());
    } catch (error) {
      console.error('Error loading users:', error);
    }
  }

  selectUser(user: UserData): void {
    this.selectedUserId.set(user.uid);
    this.selectedUserName.set(user.name || '');
  }

  cancelUserEdit(): void {
    this.selectedUserId.set(null);
    this.selectedUserName.set('');
  }

  getUserRole(user: UserData): 'admin' | 'productowner' | 'customer' {
    if (user.isAdmin) {
      return 'admin';
    }

    return user.isProductowner ? 'productowner' : 'customer';
  }

  async updateUserName(user: UserData): Promise<void> {
    const name = this.selectedUserName();
    if (!name.trim() || name.trim() === user.name) {
      return;
    }

    await this.authService.updateUserName(user.uid, name);
    this.users.update(users => users.map(current => current.uid === user.uid
      ? { ...current, name: name.trim() }
      : current));
    this.selectedUserId.set(null);
    this.selectedUserName.set('');
  }

  async deleteUser(user: UserData): Promise<void> {
    if (!confirm(this.languageService.t('msg.admin.confirmDeleteUser', { name: user.name || user.email }))) {
      return;
    }

    try {
      await this.authService.deleteUserAccount(user.uid);
      this.users.update(users => users.filter(current => current.uid !== user.uid));
      if (this.selectedUserId() === user.uid) {
        this.selectedUserId.set(null);
        this.selectedUserName.set('');
      }
    } catch (error) {
      console.error('Error deleting user:', error);
      alert(this.languageService.t('msg.admin.deleteUserFailed'));
    }
  }

  openAddProductForm(): void {
    this.resetProductForm();
    this.showAddForm.set(true);
  }

  startEditProduct(product: Product): void {
    if (!product.id) {
      return;
    }

    this.editingProductId.set(product.id);
    this.newProduct = {
      name: product.name,
      price: product.price,
      description: product.description,
      category: product.category,
      image: product.image,
      inStock: product.inStock,
      stockQuantity: product.stockQuantity ?? 0,
      seasonal: product.seasonal ?? true,
      producerName: product.producerName ?? ''
    };
    this.selectedProductImage = null;
    this.productImagePreview.set(product.image);
    this.showAddForm.set(true);
  }

  cancelProductForm(): void {
    this.resetProductForm();
    this.showAddForm.set(false);
  }

  private resetProductForm(): void {
    if (this.selectedProductImage && this.productImagePreview().startsWith('blob:')) {
      URL.revokeObjectURL(this.productImagePreview());
    }

    this.editingProductId.set(null);
    this.selectedProductImage = null;
    this.productImagePreview.set('');
    this.newProduct = {
      name: '',
      price: 0,
      description: '',
      category: 'Vegetables',
      image: '',
      inStock: true,
      stockQuantity: 0,
      seasonal: true,
      producerName: ''
    };
  }

  async loadOrders() {
    try {
      this.isLoadingOrders.set(true);
      const allOrders = await this.ordersService.getAllOrders();
      this.orders.set(allOrders);
      this.sortOrders();
      
      // Initialize status map
      const statusMap: { [key: string]: string } = {};
      allOrders.forEach(order => {
        if (order.id) {
          statusMap[order.id] = order.status;
        }
      });
      this.selectedOrderStatus.set(statusMap);
    } catch (error) {
      console.error('Error loading orders:', error);
    } finally {
      this.isLoadingOrders.set(false);
    }
  }

  async saveProduct() {
    if (!this.newProduct.name || !this.newProduct.description || this.newProduct.price <= 0) {
      return;
    }

    try {
      this.isUploadingProductImage.set(true);

      const imageUrl = this.selectedProductImage
        ? await this.imageStorageService.uploadProductImage(this.selectedProductImage)
        : this.newProduct.image;

      if (!imageUrl) {
        alert('Please choose a product image file.');
        return;
      }

      const payload = {
        ...this.newProduct,
        image: imageUrl,
        price: Number(this.newProduct.price)
      };

      if (this.editingProductId()) {
        await this.productsService.updateProduct(this.editingProductId()!, payload);
      } else {
        await this.productsService.addProduct(payload);
      }

      this.cancelProductForm();
    } catch (error) {
      console.error('Error saving product:', error);
      alert(this.editingProductId() ? this.languageService.t('msg.admin.updateProductFailed') : this.languageService.t('msg.admin.addProductFailed'));
    } finally {
      this.isUploadingProductImage.set(false);
    }
  }

  onProductImageSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] || null;

    this.selectedProductImage = file;

    if (this.productImagePreview()) {
      if (this.productImagePreview().startsWith('blob:')) {
        URL.revokeObjectURL(this.productImagePreview());
      }
    }

    if (file) {
      this.productImagePreview.set(URL.createObjectURL(file));
    } else {
      this.productImagePreview.set('');
    }
  }

  async deleteProduct(id: string) {
    if (!confirm(this.languageService.t('msg.admin.confirmDeleteProduct'))) {
      return;
    }

    try {
      await this.productsService.deleteProduct(id);
    } catch (error) {
      console.error('Error deleting product:', error);
      alert(this.languageService.t('msg.admin.deleteProductFailed'));
    }
  }

  onOrderStatusChange(orderId: string, event: any): void {
    const newStatus = event.target?.value || '';
    if (newStatus) {
      const statusMap = { ...this.selectedOrderStatus() };
      statusMap[orderId] = newStatus;
      this.selectedOrderStatus.set(statusMap);
    }
  }

  async updateOrderStatus(orderId: string, newStatus: string) {
    try {
      const status = newStatus as Order['status'];
      await this.ordersService.updateOrderStatus(orderId, status);
      
      // Update local state
      this.orders.update(orders =>
        orders.map(order =>
          order.id === orderId ? { ...order, status } : order
        )
      );
      
      const statusMap = this.selectedOrderStatus();
      statusMap[orderId] = newStatus;
      this.selectedOrderStatus.set(statusMap);
      
      alert(this.languageService.t('msg.admin.orderStatusUpdated'));
    } catch (error) {
      console.error('Error updating order status:', error);
      alert(this.languageService.t('msg.admin.orderStatusFailed'));
    }
  }

  getSelectedOrderStatus(order: Order): string {
    return this.selectedOrderStatus()[order.id || ''] || order.status;
  }

  getAllowedNextStatuses(order: Order): OrderStatus[] {
    const transitions: Record<OrderStatus, OrderStatus[]> = {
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

    return [order.status, ...(transitions[order.status] || [])];
  }

  isOrderStatusDirty(order: Order): boolean {
    return this.getSelectedOrderStatus(order) !== order.status;
  }

  saveOrderStatus(order: Order) {
    const orderId = order.id || '';
    const status = this.getSelectedOrderStatus(order);

    if (!orderId || !this.isOrderStatusDirty(order)) {
      return;
    }

    this.updateOrderStatus(orderId, status);
  }

  openOrderDetails(order: Order): void {
    this.selectedOrder.set(order);
  }

  closeOrderDetails(): void {
    this.selectedOrder.set(null);
  }

  onProductSortChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.productSortKey.set(select.value as 'name' | 'price' | 'category' | 'stock');
    this.sortProducts();
  }

  onProductSortDirectionToggle(): void {
    this.productSortDirection.set(this.productSortDirection() === 'asc' ? 'desc' : 'asc');
    this.sortProducts();
  }

  onOrderSortChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.orderSortKey.set(select.value as 'date' | 'customer' | 'total' | 'status');
    this.sortOrders();
  }

  onOrderSortDirectionToggle(): void {
    this.orderSortDirection.set(this.orderSortDirection() === 'asc' ? 'desc' : 'asc');
    this.sortOrders();
  }

  sortProducts(): void {
    const direction = this.productSortDirection() === 'asc' ? 1 : -1;
    const key = this.productSortKey();

    const sorted = [...this.products()].sort((left, right) => {
      let comparison = 0;

      switch (key) {
        case 'price':
          comparison = left.price - right.price;
          break;
        case 'category':
          comparison = left.category.localeCompare(right.category);
          break;
        case 'stock':
          comparison = Number(left.inStock) - Number(right.inStock);
          break;
        case 'name':
        default:
          comparison = left.name.localeCompare(right.name);
          break;
      }

      return comparison * direction;
    });

    this.sortedProducts.set(sorted);
  }

  sortOrders(): void {
    const direction = this.orderSortDirection() === 'asc' ? 1 : -1;
    const key = this.orderSortKey();

    const sorted = [...this.orders()].sort((left, right) => {
      let comparison = 0;

      switch (key) {
        case 'customer':
          comparison = left.userName.localeCompare(right.userName);
          break;
        case 'total':
          comparison = left.totalPrice - right.totalPrice;
          break;
        case 'status':
          comparison = left.status.localeCompare(right.status);
          break;
        case 'date':
        default: {
          const leftTime = this.getOrderTime(left);
          const rightTime = this.getOrderTime(right);
          comparison = leftTime - rightTime;
          break;
        }
      }

      return comparison * direction;
    });

    this.sortedOrders.set(sorted);
  }

  getOrderTime(order: Order): number {
    const createdAt = order.createdAt as Date | string | number | undefined;

    if (createdAt instanceof Date) {
      return createdAt.getTime();
    }

    if (typeof createdAt === 'string' || typeof createdAt === 'number') {
      return new Date(createdAt).getTime();
    }

    return 0;
  }

  formatOrderItems(order: Order): string {
    return order.items.map(item => `${item.productName} × ${item.quantity}`).join(', ');
  }

  getOrderItemTotal(item: Order['items'][number]): number {
    return item.price * item.quantity;
  }

  async approveReview(reviewId: string) {
    try {
      await this.reviewsService.approveReview(reviewId);
    } catch (error) {
      console.error('Error approving review:', error);
      alert(this.languageService.t('msg.admin.approveReviewFailed'));
    }
  }

  async rejectReview(reviewId: string) {
    if (!confirm(this.languageService.t('msg.admin.confirmRejectReview'))) {
      return;
    }

    try {
      await this.reviewsService.rejectReview(reviewId);
    } catch (error) {
      console.error('Error rejecting review:', error);
      alert(this.languageService.t('msg.admin.rejectReviewFailed'));
    }
  }

  async deleteReview(reviewId: string) {
    if (!confirm(this.languageService.t('msg.admin.confirmDeleteReview'))) {
      return;
    }

    try {
      await this.reviewsService.deleteReview(reviewId);
    } catch (error) {
      console.error('Error deleting review:', error);
      alert(this.languageService.t('msg.admin.deleteReviewFailed'));
    }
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

  getReviewStatusColor(status: string): string {
    switch (status) {
      case 'approved':
        return '#10b981';
      case 'pending':
        return '#f59e0b';
      case 'rejected':
        return '#ef4444';
      default:
        return '#6b7280';
    }
  }

  getRatingStars(rating: number): string[] {
    return Array(5).fill('').map((_, index) => index < rating ? '★' : '☆');
  }
}
