import { Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ProductsService, Product } from '../../services/products.service';
import { CartService } from '../../services/cart.service';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { ProductCategoryPipe } from '../../pipes/product-category.pipe';

@Component({
  selector: 'app-products',
  standalone: true,
  imports: [CommonModule, TranslatePipe, ProductCategoryPipe],
  templateUrl: './products.html',
  styleUrl: './products.scss',
})
export class Products {
  private productsService = inject(ProductsService);
  private cartService = inject(CartService);

  products = this.productsService.products;
  searchTerm = signal('');
  selectedCategory = signal('all');
  selectedProduct = signal<Product | null>(null);

  categories = computed(() => [
    'all',
    ...new Set(this.products().map(product => product.category))
  ]);

  filteredProducts = computed(() => {
    const search = this.searchTerm().trim().toLowerCase();
    const category = this.selectedCategory();

    return this.products().filter(product => {
      const matchesSearch = !search || [product.name, product.description, product.category, product.producerName]
        .filter(Boolean)
        .some(value => value!.toLowerCase().includes(search));
      const matchesCategory = category === 'all' || product.category === category;
      return matchesSearch && matchesCategory;
    });
  });

  addToCart(product: Product) {
    this.cartService.addToCart(product);
  }

  showDetails(product: Product) {
    this.selectedProduct.set(product);
  }

  closeDetails() {
    this.selectedProduct.set(null);
  }
}
