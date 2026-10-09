import { Injectable, inject } from '@angular/core';
import { getDownloadURL, listAll, ref, uploadBytes } from 'firebase/storage';
import { FirebaseService } from './firebase.service';

export interface StoredImage {
  url: string;
  alt: string;
}

@Injectable({
  providedIn: 'root'
})
export class ImageStorageService {
  private firebaseService = inject(FirebaseService);

  async uploadProductImage(file: File): Promise<string> {
    const fileName = `${Date.now()}-${file.name}`;
    const storageRef = ref(this.firebaseService.getStorage(), `productPics/${fileName}`);

    await uploadBytes(storageRef, file);
    return await getDownloadURL(storageRef);
  }

  async getGalleryImages(): Promise<StoredImage[]> {
    return await this.listGalleryImagesRecursively(ref(this.firebaseService.getStorage(), 'galleryPics'));
  }

  private async listGalleryImagesRecursively(folderRef: ReturnType<typeof ref>): Promise<StoredImage[]> {
    const result = await listAll(folderRef);

    const images = await Promise.all(
      result.items.map(async (itemRef) => ({
        url: await getDownloadURL(itemRef),
        alt: this.formatImageName(itemRef.name)
      }))
    );

    const nestedImages = await Promise.all(
      result.prefixes.map((prefixRef) => this.listGalleryImagesRecursively(prefixRef))
    );

    return [...images, ...nestedImages.flat()];
  }

  private formatImageName(fileName: string): string {
    return fileName
      .replace(/\.[^.]+$/, '')
      .replace(/[-_]+/g, ' ')
      .trim();
  }
}