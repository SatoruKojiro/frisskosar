import { Injectable, computed, inject, signal } from '@angular/core';
import {
  Firestore,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getFirestore,
  onSnapshot,
  updateDoc,
} from 'firebase/firestore';
import { FirebaseService } from './firebase.service';
import { AuthService } from './auth.service';

export interface Product {
  id: string;
  name: string;
  price: number;
  description: string;
  category: string;
  image: string;
  inStock: boolean;
  stockQuantity: number;
  seasonal: boolean;
  producerName?: string;
  createdBy?: string;
  createdAt?: Date | any;
}

export interface CartItem extends Product {
  quantity: number;
}

@Injectable({
  providedIn: 'root'
})
export class ProductsService {
  private firestore: Firestore;
  private productsState = signal<Product[]>([]);
  private authService = inject(AuthService);

  products = computed(() => this.productsState());
  featuredProducts = computed(() => this.productsState()
    .filter(product => product.seasonal === true)
    .slice(0, 3));

  constructor(private firebaseService: FirebaseService) {
    this.firestore = getFirestore(this.firebaseService.getApp());
    this.listenToProducts();
  }

  private listenToProducts() {
    onSnapshot(
      collection(this.firestore, 'products'),
      (snapshot) => {
        const products = snapshot.docs
          .map((productDoc) => this.normalizeProduct(productDoc.id, productDoc.data()))
          .sort((left, right) => this.getProductTime(right) - this.getProductTime(left));

        this.productsState.set(products);
      },
      (error) => {
        console.error('Error loading products:', error);
        this.productsState.set([]);
      }
    );
  }

  private normalizeProduct(id: string, data: Record<string, any>): Product {
    const stockQuantity = Number(data['stockQuantity'] ?? data['unit'] ?? 0);
    const image = data['image'] ?? data['imgUrl'] ?? '';
    const inStock = data['inStock'] ?? data['active'] ?? stockQuantity > 0;

    return {
      id,
      name: data['name'] ?? 'Unnamed product',
      price: Number(data['price'] ?? 0),
      description: data['description'] ?? '',
      category: data['category'] ?? 'Vegetables',
      image,
      inStock: Boolean(inStock),
      stockQuantity,
      seasonal: data['seasonal'] === true,
      producerName: data['producerName'] ?? data['producer'] ?? '',
      createdBy: data['createdBy'] ?? '',
      createdAt: data['createdAt']
    };
  }

  private getProductTime(product: Product): number {
    const createdAt = product.createdAt;

    if (createdAt?.toDate) {
      return createdAt.toDate().getTime();
    }

    if (createdAt instanceof Date) {
      return createdAt.getTime();
    }

    if (typeof createdAt === 'string' || typeof createdAt === 'number') {
      return new Date(createdAt).getTime();
    }

    return 0;
  }

  getProducts() {
    return this.products();
  }

  getProductById(id: string) {
    return this.products().find((product) => product.id === id);
  }

  getFeaturedProducts() {
    return this.featuredProducts();
  }

  async addProduct(product: Omit<Product, 'id'>) {
    const payload = {
      ...product,
      createdAt: new Date(),
      createdBy: this.authService.getCurrentUser()?.uid || '',
      createdByEmail: this.authService.getCurrentUser()?.email || ''
    };

    const productRef = await addDoc(collection(this.firestore, 'products'), payload);

    return {
      id: productRef.id,
      ...payload
    };
  }

  async updateProduct(productId: string, product: Omit<Product, 'id'>) {
    const payload = {
      ...product,
      updatedAt: new Date(),
      updatedBy: this.authService.getCurrentUser()?.uid || '',
      updatedByEmail: this.authService.getCurrentUser()?.email || ''
    };

    await updateDoc(doc(this.firestore, 'products', productId), payload);

    return {
      id: productId,
      ...payload
    };
  }

  async deleteProduct(productId: string) {
    await deleteDoc(doc(this.firestore, 'products', productId));
  }
}
