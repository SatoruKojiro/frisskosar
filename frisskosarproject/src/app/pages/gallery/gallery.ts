import { Component, OnInit, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { ImageStorageService, StoredImage } from '../../services/image-storage.service';

@Component({
  selector: 'app-gallery',
  standalone: true,
  imports: [CommonModule, TranslatePipe],
  templateUrl: './gallery.html',
  styleUrl: './gallery.scss',
})
export class Gallery implements OnInit {
  private imageStorageService = inject(ImageStorageService);

  lightboxOpen = signal(false);
  currentImageIndex = signal(0);
  galleryImages = signal<StoredImage[]>([]);
  isLoading = signal(true);
  loadError = signal('');

  async ngOnInit() {
    try {
      this.loadError.set('');
      this.galleryImages.set(await this.imageStorageService.getGalleryImages());
    } catch (error) {
      console.error('Error loading gallery images:', error);
      this.galleryImages.set([]);
      this.loadError.set('Unable to load gallery images from Firebase Storage.');
    } finally {
      this.isLoading.set(false);
    }
  }

  openLightbox(index: number) {
    this.currentImageIndex.set(index);
    this.lightboxOpen.set(true);
  }

  closeLightbox() {
    this.lightboxOpen.set(false);
  }

  nextImage() {
    if (this.galleryImages().length === 0) {
      return;
    }
    this.currentImageIndex.update(i => (i + 1) % this.galleryImages().length);
  }

  previousImage() {
    if (this.galleryImages().length === 0) {
      return;
    }
    this.currentImageIndex.update(i => (i - 1 + this.galleryImages().length) % this.galleryImages().length);
  }
}
