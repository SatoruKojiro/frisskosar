import { Injectable, signal, computed } from '@angular/core';
import { CartItem, Product } from './products.service';

@Injectable({
  providedIn: 'root'
})
export class CartService {
  private readonly storageKey = 'frisskosar-cart';
  private cartItems$ = signal<CartItem[]>(this.readStoredCart());

  cartItems = computed(() => this.cartItems$());
  
  cartTotal = computed(() => {
    return this.cartItems$().reduce((total, item) => total + (item.price * item.quantity), 0);
  });

  cartCount = computed(() => {
    return this.cartItems$().reduce((count, item) => count + item.quantity, 0);
  });

  addToCart(product: Product) {
    const items = this.cartItems$();
    const existingItem = items.find(item => item.id === product.id);
    const maximum = product.stockQuantity > 0 ? product.stockQuantity : Number.MAX_SAFE_INTEGER;

    if (existingItem) {
      if (existingItem.quantity >= maximum) {
        return;
      }
      existingItem.quantity++;
      this.cartItems$.set([...items]);
    } else {
      this.cartItems$.update(items => [...items, { ...product, quantity: 1 }]);
    }
    this.persist();
  }

  removeFromCart(productId: string) {
    this.cartItems$.update(items => items.filter(item => item.id !== productId));
    this.persist();
  }

  updateQuantity(productId: string, quantity: number) {
    if (quantity <= 0) {
      this.removeFromCart(productId);
      return;
    }

    this.cartItems$.update(items =>
      items.map(item => item.id === productId
        ? { ...item, quantity: item.stockQuantity > 0 ? Math.min(quantity, item.stockQuantity) : quantity }
        : item)
    );
    this.persist();
  }

  clearCart() {
    this.cartItems$.set([]);
    this.persist();
  }

  getCartItems() {
    return this.cartItems();
  }

  getCartTotal() {
    return this.cartTotal();
  }

  getCartCount() {
    return this.cartCount();
  }

  private persist() {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(this.storageKey, JSON.stringify(this.cartItems$()));
    }
  }

  private readStoredCart(): CartItem[] {
    if (typeof sessionStorage === 'undefined') {
      return [];
    }

    try {
      return JSON.parse(sessionStorage.getItem(this.storageKey) || '[]') as CartItem[];
    } catch {
      return [];
    }
  }
}
