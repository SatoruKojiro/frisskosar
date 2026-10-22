import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { ProductsService, Product } from '../../services/products.service';
import { CartService } from '../../services/cart.service';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { ImageStorageService, StoredImage } from '../../services/image-storage.service';
import { RecommendationService } from '../../services/recommendation.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [CommonModule, RouterLink, TranslatePipe],
  templateUrl: './home.html',
  styleUrl: './home.scss',
})
export class Home {
  private productsService = inject(ProductsService);
  private cartService = inject(CartService);
  private imageStorageService = inject(ImageStorageService);
  private recommendationService = inject(RecommendationService);
  private authService = inject(AuthService);
  private galleryRotationTimer: number | null = null;

  featuredProducts = this.productsService.featuredProducts;
  latestProduct = computed(() => this.featuredProducts()[0] ?? null);
  galleryImages = signal<StoredImage[]>([]);
  aboutGalleryImage = signal<StoredImage | null>(null);
  weeklyProducts = this.recommendationService.weeklyProducts;
  othersProducts = this.recommendationService.othersProducts;

  async ngOnInit() {
    await this.loadGalleryImage();
    const user = this.authService.currentUser();
    if (user && !user.isAdmin && !user.isProductowner) {
      await this.recommendationService.loadWeeklyRecommendations();
    } else {
      this.recommendationService.clearRecommendations();
    }
    if (typeof window === 'undefined') {
      return;
    }

    this.galleryRotationTimer = window.setInterval(() => {
      this.pickRandomGalleryImage();
    }, 15000);
  }

  ngOnDestroy() {
    if (this.galleryRotationTimer !== null) {
      window.clearInterval(this.galleryRotationTimer);
    }
  }

  addToCart(product: Product) {
    this.cartService.addToCart(product);
  }

  private async loadGalleryImage() {
    try {
      const images = await this.imageStorageService.getGalleryImages();
      this.galleryImages.set(images);
      this.pickRandomGalleryImage();
    } catch (error) {
      console.error('Error loading gallery images for home page:', error);
      this.galleryImages.set([]);
      this.aboutGalleryImage.set(null);
    }
  }

  private pickRandomGalleryImage() {
    const images = this.galleryImages();

    if (images.length === 0) {
      this.aboutGalleryImage.set(null);
      return;
    }

    const currentImage = this.aboutGalleryImage();
    const availableImages = images.length > 1
      ? images.filter((image) => image.url !== currentImage?.url)
      : images;
    const nextImage = availableImages[Math.floor(Math.random() * availableImages.length)] ?? images[0];

    this.aboutGalleryImage.set(nextImage);
  }
}
