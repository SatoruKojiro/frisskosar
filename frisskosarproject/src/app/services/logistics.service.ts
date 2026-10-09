import { Injectable, inject } from '@angular/core';
import { addDoc, collection, deleteDoc, getDocs, getFirestore, query, where } from 'firebase/firestore';
import { FirebaseService } from './firebase.service';
import { AuthService } from './auth.service';

export interface LogisticsOption {
  id: string;
  name: string;
  description?: string;
}

@Injectable({
  providedIn: 'root'
})
export class LogisticsService {
  private firebaseService = inject(FirebaseService);
  private authService = inject(AuthService);
  private firestore = getFirestore(this.firebaseService.getApp());

  async getPickupPoints(): Promise<LogisticsOption[]> {
    return this.getOptions('pickupPoints');
  }

  async getDeliveryZones(): Promise<LogisticsOption[]> {
    return this.getOptions('deliveryZones');
  }

  async getProducerOptions(collectionName: 'pickupPoints' | 'deliveryZones'): Promise<LogisticsOption[]> {
    const user = this.authService.currentUser();
    if (!user) {
      return [];
    }

    const snapshot = await getDocs(query(
      collection(this.firestore, collectionName),
      where('producerId', '==', user.uid)
    ));

    return snapshot.docs.map((entry) => {
      const data = entry.data() as Record<string, unknown>;
      return {
        id: entry.id,
        name: String(data['name'] ?? entry.id),
        description: data['description'] ? String(data['description']) : undefined
      };
    });
  }

  async addProducerOption(collectionName: 'pickupPoints' | 'deliveryZones', name: string, description: string): Promise<void> {
    const user = this.authService.currentUser();
    if (!user) {
      throw new Error('No authenticated user');
    }

    await addDoc(collection(this.firestore, collectionName), {
      name: name.trim(),
      description: description.trim(),
      producerId: user.uid,
      active: true,
      createdAt: new Date()
    });
  }

  async deleteProducerOption(collectionName: 'pickupPoints' | 'deliveryZones', id: string): Promise<void> {
    await deleteDoc((await import('firebase/firestore')).doc(this.firestore, collectionName, id));
  }

  private async getOptions(collectionName: string): Promise<LogisticsOption[]> {
    try {
      const snapshot = await getDocs(collection(this.firestore, collectionName));

      return snapshot.docs
        .map((entry) => {
          const data = entry.data() as Record<string, unknown>;
          const active = data['active'] !== false;
          const name = String(data['name'] ?? data['label'] ?? data['title'] ?? entry.id);

          return {
            id: entry.id,
            name,
            description: data['description'] ? String(data['description']) : undefined,
            active
          };
        })
        .filter((option) => option.active)
        .map(({ id, name, description }) => ({ id, name, description }));
    } catch (error) {
      console.warn(`Unable to load ${collectionName}:`, error);
      return [];
    }
  }
}
