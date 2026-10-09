import { Component, effect, inject, OnInit, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Product, ProductsService } from '../../services/products.service';
import { OrdersService } from '../../services/orders.service';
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
  private productsService = inject(ProductsService);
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

  private syncOwnedProducts = effect(() => {
    const uid = this.authService.currentUser()?.uid;
    this.products.set(this.productsService.products().filter(product => product.createdBy === uid));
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
    this.orders.set(await this.ordersService.getProducerOrders(producerId));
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
    return firebaseError.message || firebaseError.code || this.languageService.t('msg.producer.saveFailed');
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

  private emptyProduct(): Omit<Product, 'id'> {
    return {
      name: '', price: 0, description: '', category: 'Vegetables', image: '',
      inStock: true, stockQuantity: 0, seasonal: true, producerName: '', createdBy: ''
    };
  }
}
