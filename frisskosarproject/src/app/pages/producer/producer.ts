import { Component, effect, inject, OnInit, signal, untracked } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Product, ProductsService } from '../../services/products.service';
import { InventorySnapshot, OrdersService } from '../../services/orders.service';
import { ImageStorageService } from '../../services/image-storage.service';
import { LogisticsOption, LogisticsService } from '../../services/logistics.service';
import { AuthService } from '../../services/auth.service';
import { Order } from '../../models/order.model';
import { ProductCategoryPipe } from '../../pipes/product-category.pipe';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { LanguageService } from '../../services/language.service';

@Component({
  selector: 'app-producer',
  standalone: true,
  imports: [CommonModule, FormsModule, ProductCategoryPipe, TranslatePipe],
  templateUrl: './producer.html',
  styleUrl: './producer.scss'
})
export class Producer implements OnInit {
  productsService = inject(ProductsService);
  private imageStorageService = inject(ImageStorageService);
  private logisticsService = inject(LogisticsService);
  private authService = inject(AuthService);
  private ordersService = inject(OrdersService);
  private languageService = inject(LanguageService);

  products = signal<Product[]>([]);
  pickupPoints = signal<LogisticsOption[]>([]);
  deliveryZones = signal<LogisticsOption[]>([]);
  orders = signal<Order[]>([]);
  showProductForm = signal(false);
  editingProductId = signal<string | null>(null);
  isSaving = signal(false);
  saveError = signal('');
  selectedImage: File | null = null;
  imagePreview = signal('');
  newProduct: Omit<Product, 'id'> = this.emptyProduct();
  newPickupPoint = { name: '', description: '' };
  newDeliveryZone = { name: '', description: '' };
  substitutionSelection: Record<string, string> = {};
  substitutionQuantity: Record<string, number> = {};
  packedQuantity: Record<string, number> = {};
  packingErrors: Record<string, string> = {};
  pendingSubstitutionOrders = signal<Set<string>>(new Set());
  shortageAvailable: Record<string, number> = {};
  inventorySnapshots = signal<InventorySnapshot[]>([]);
  isLoadingInventorySnapshots = signal(false);
  inventorySnapshotError = signal('');
  activeAuditTab = signal<'orders' | 'inventory'>('orders');

  private syncOwnedProducts = effect(() => {
    const uid = this.authService.currentUser()?.uid;
    this.products.set(this.productsService.products().filter(product => product.createdBy === uid));
    if (uid && this.products().length && this.activeAuditTab() === 'inventory') {
      untracked(() => {
        void this.loadInventorySnapshots();
      });
    }
  });

  private syncProducerOrders = effect(() => {
    const uid = this.authService.currentUser()?.uid;
    if (uid) {
      this.loadOrders(uid);
    }
  });

  ngOnInit(): void {
    this.loadLogistics();
  }

  private async loadOrders(producerId: string): Promise<void> {
    const orders = await this.ordersService.getProducerOrders(producerId);
    this.orders.set(orders);
    const pending = new Set<string>();
    for (const order of orders.filter(entry => entry.id)) {
      const substitutions = await this.ordersService.getOrderSubstitutions(order.id!);
      if (substitutions.some(entry => entry.status === 'pending_customer')) {
        pending.add(order.id!);
      }
    }
    this.pendingSubstitutionOrders.set(pending);
  }

  private async loadInventorySnapshots(): Promise<void> {
    if (this.isLoadingInventorySnapshots()) return;
    this.isLoadingInventorySnapshots.set(true);
    this.inventorySnapshotError.set('');
    try {
      const snapshots = await this.ordersService.getInventorySnapshots(this.products().map(product => product.id));
      this.inventorySnapshots.set(snapshots);
    } catch (error) {
      console.error('Error loading inventory snapshots:', error);
      this.inventorySnapshots.set([]);
      this.inventorySnapshotError.set(this.getErrorMessage(error));
    } finally {
      this.isLoadingInventorySnapshots.set(false);
    }
  }

  selectAuditTab(tab: 'orders' | 'inventory'): void {
    this.activeAuditTab.set(tab);
    if (tab === 'inventory' && this.products().length) {
      void this.loadInventorySnapshots();
    }
  }

  isWaitingForCustomer(order: Order): boolean {
    return !!order.id && this.pendingSubstitutionOrders().has(order.id);
  }

  private async loadLogistics(): Promise<void> {
    const [pickupPoints, deliveryZones] = await Promise.all([
      this.logisticsService.getProducerOptions('pickupPoints'),
      this.logisticsService.getProducerOptions('deliveryZones')
    ]);
    this.pickupPoints.set(pickupPoints);
    this.deliveryZones.set(deliveryZones);
  }

  openProductForm(product?: Product): void {
    this.editingProductId.set(product?.id ?? null);
    this.newProduct = product ? { ...product } : this.emptyProduct();
    this.selectedImage = null;
    this.imagePreview.set(product?.image ?? '');
    this.showProductForm.set(true);
  }

  cancelProductForm(): void {
    this.showProductForm.set(false);
    this.editingProductId.set(null);
    this.selectedImage = null;
    this.imagePreview.set('');
  }

  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.selectedImage = input.files?.[0] ?? null;
    this.imagePreview.set(this.selectedImage ? URL.createObjectURL(this.selectedImage) : this.newProduct.image);
  }

  async saveProduct(): Promise<void> {
    this.saveError.set('');
    if (!this.newProduct.name.trim() || !this.newProduct.description.trim() || this.newProduct.price <= 0) {
      this.saveError.set(this.languageService.t('msg.producer.requiredFields'));
      return;
    }

    this.isSaving.set(true);
    try {
      const image = this.selectedImage
        ? await this.imageStorageService.uploadProductImage(this.selectedImage)
        : this.newProduct.image;
      const payload = { ...this.newProduct, image, price: Number(this.newProduct.price) };
      const productId = this.editingProductId();
      if (productId) {
        await this.productsService.updateProduct(productId, payload);
      } else {
        await this.productsService.addProduct(payload);
      }
      this.cancelProductForm();
    } catch (error) {
      console.error('Error saving producer product:', error);
      this.saveError.set(this.getErrorMessage(error));
    } finally {
      this.isSaving.set(false);
    }
  }

  private getErrorMessage(error: unknown): string {
    const firebaseError = error as { code?: string; message?: string };
    return firebaseError.message && firebaseError.message !== 'INTERNAL'
      ? firebaseError.message
      : firebaseError.code || this.languageService.t('msg.producer.saveFailed');
  }

  async deleteProduct(product: Product): Promise<void> {
    if (product.id && confirm(this.languageService.t('msg.producer.deleteProduct'))) {
      await this.productsService.deleteProduct(product.id);
    }
  }

  async addOption(type: 'pickupPoints' | 'deliveryZones'): Promise<void> {
    const form = type === 'pickupPoints' ? this.newPickupPoint : this.newDeliveryZone;
    if (!form.name.trim()) {
      return;
    }
    await this.logisticsService.addProducerOption(type, form.name, form.description);
    form.name = '';
    form.description = '';
    await this.loadLogistics();
  }

  async deleteOption(type: 'pickupPoints' | 'deliveryZones', option: LogisticsOption): Promise<void> {
    if (confirm(this.languageService.t('msg.producer.deleteOption', { name: option.name }))) {
      await this.logisticsService.deleteProducerOption(type, option.id);
      await this.loadLogistics();
    }
  }

  nextStatuses(order: Order): Order['status'][] {
    const next: Record<Order['status'], Order['status'][]> = {
      draft: [], submitted: [], inventory_reserved: ['confirmed'], confirmed: ['processing'],
      processing: this.allItemsPacked(order) ? ['packed'] : [],
      substitution_required: [],
      packed: ['ready_for_pickup', 'out_for_delivery'],
      ready_for_pickup: ['completed'], out_for_delivery: ['completed'], completed: [],
      cancelled: [], rejected: []
    };
    return next[order.status] ?? [];
  }

  allItemsPacked(order: Order): boolean {
    return order.items.length > 0
      && order.items.every(item => item.quantity <= 0 || item.packed === true);
  }

  fulfillmentPointLabel(order: Order): string {
    const pointId = order.fulfillmentPoint ?? '';
    const options = order.fulfillment === 'pickup' ? this.pickupPoints() : this.deliveryZones();
    const option = options.find(entry => entry.id === pointId);
    return option ? `${option.name}${option.description ? ` (${option.description})` : ''}` : pointId;
  }

  statusLabel(status: Order['status']): string {
    return this.languageService.t(`status.${status}`);
  }

  async changeOrderStatus(order: Order, status: Order['status']): Promise<void> {
    try {
      await this.ordersService.updateOrderStatus(order.id!, status);
      await this.loadOrders(this.authService.currentUser()!.uid);
    } catch (error) {
      console.error('Error changing order status:', error);
    }
  }

  canRollback(order: Order): boolean {
    return ['confirmed', 'processing', 'packed', 'ready_for_pickup', 'out_for_delivery']
      .includes(order.status);
  }

  async rollbackStatus(order: Order): Promise<void> {
    if (!this.canRollback(order) || !confirm('Visszavonod az utolsó állapotváltást?')) {
      return;
    }
    try {
      await this.ordersService.rollbackOrderStatus(order.id!);
      await this.loadOrders(this.authService.currentUser()!.uid);
    } catch (error) {
      console.error('Error rolling back order status:', error);
    }
  }

  async setItemPacked(order: Order, itemIndex: number, packed: boolean): Promise<void> {
    try {
      await this.ordersService.updateOrderItemPacking(order.id!, itemIndex, packed);
      await this.loadOrders(this.authService.currentUser()!.uid);
    } catch (error) {
      console.error('Error updating packed item:', error);
      const item = order.items[itemIndex];
      const itemKey = item?.itemId ?? item?.productId;
      if (itemKey) {
        this.packingErrors[itemKey] = this.getErrorMessage(error);
      }
    }
  }

  async confirmPacked(order: Order, item: Order['items'][number], itemIndex: number): Promise<void> {
    const itemKey = item.itemId ?? item.productId;
    const packedQuantity = Number(this.packedQuantity[itemKey]);
    if (!Number.isInteger(packedQuantity) || packedQuantity !== item.quantity) {
      this.packingErrors[itemKey] = `A teljes rendelési mennyiséget kell megadni: ${item.quantity} db.`;
      console.error('Invalid packed quantity', {
        orderId: order.id,
        itemIndex,
        packedQuantity,
        requiredQuantity: item.quantity
      });
      return;
    }
    delete this.packingErrors[itemKey];
    await this.setItemPacked(order, itemIndex, true);
  }

  async reportShortage(order: Order, item: Order['items'][number], itemIndex: number): Promise<void> {
    const availableQuantity = Number(this.shortageAvailable[item.itemId ?? item.productId]);
    if (!Number.isInteger(availableQuantity) || availableQuantity < 0 || availableQuantity > item.quantity) {
      console.error('Invalid available quantity for shortage report');
      return;
    }
    try {
      await this.ordersService.reportItemShortage(order.id!, itemIndex, availableQuantity);
      await this.loadOrders(this.authService.currentUser()!.uid);
    } catch (error) {
      console.error('Error reporting item shortage:', error);
    }
  }

  async proposeSubstitution(order: Order, item: Order['items'][number]): Promise<void> {
    const productId = this.substitutionSelection[item.itemId ?? item.productId];
    const quantity = Number(this.substitutionQuantity[item.itemId ?? item.productId]);
    if (!productId || !item.itemId || !Number.isInteger(quantity)
      || quantity < 1 || quantity > (item.shortageQuantity ?? 0)) {
      console.error('Invalid substitution quantity', {
        productId,
        orderItemId: item.itemId,
        quantity,
        shortageQuantity: item.shortageQuantity
      });
      return;
    }
    try {
      await this.ordersService.proposeSubstitution(order.id!, item.itemId, productId, quantity);
      await this.loadOrders(this.authService.currentUser()!.uid);
    } catch (error) {
      console.error('Error proposing substitution:', error);
    }
  }

  private emptyProduct(): Omit<Product, 'id'> {
    return {
      name: '', price: 0, description: '', category: 'Vegetables', image: '',
      inStock: true, stockQuantity: 0, seasonal: true, producerName: '', createdBy: ''
    };
  }
}
