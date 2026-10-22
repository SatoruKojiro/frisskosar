import { Injectable, inject, signal } from '@angular/core';
import { getFunctions, httpsCallable } from 'firebase/functions';
import { FirebaseService } from './firebase.service';
import { Product } from './products.service';

@Injectable({ providedIn: 'root' })
export class RecommendationService {
  private readonly firebaseService = inject(FirebaseService);
  readonly weeklyProducts = signal<Product[]>([]);
  readonly othersProducts = signal<Product[]>([]);

  clearRecommendations(): void {
    this.weeklyProducts.set([]);
    this.othersProducts.set([]);
  }

  async loadWeeklyRecommendations(): Promise<void> {
    try {
      const functions = getFunctions(this.firebaseService.getApp(), 'europe-west1');
      const getRecommendations = httpsCallable<void, { products: Product[]; othersProducts: Product[] }>(
        functions, 'getWeeklyRecommendations');
      const result = await getRecommendations();
      this.weeklyProducts.set(result.data.products);
      this.othersProducts.set(result.data.othersProducts);
    } catch (error) {
      console.warn('Unable to load weekly recommendations:', error);
      this.weeklyProducts.set([]);
      this.othersProducts.set([]);
    }
  }
}
