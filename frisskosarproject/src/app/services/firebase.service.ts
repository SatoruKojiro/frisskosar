import { Injectable, inject, PLATFORM_ID } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { initializeApp } from 'firebase/app';
import { Analytics, getAnalytics } from 'firebase/analytics';
import { getStorage, FirebaseStorage } from 'firebase/storage';

@Injectable({
  providedIn: 'root'
})
export class FirebaseService {
  private firebaseConfig = {
    apiKey: "AIzaSyApKTIc6I4SPphTnMjDK-s2yG4OzOrxgPE",
    authDomain: "afrisskosar.firebaseapp.com",
    projectId: "afrisskosar",
    storageBucket: "afrisskosar.firebasestorage.app",
    messagingSenderId: "914514648297",
    appId: "1:914514648297:web:1f11dbe2acf32a6be46478",
    measurementId: "G-3HDNJT8JKF"
  };

  private platformId = inject(PLATFORM_ID);
  private app = initializeApp(this.firebaseConfig);
  private analytics: Analytics | null = null;
  private storage: FirebaseStorage = getStorage(this.app);

  constructor() {
    if (isPlatformBrowser(this.platformId)) {
      this.analytics = getAnalytics(this.app);
    }
  }

  getApp() {
    return this.app;
  }

  getAnalytics() {
    return this.analytics;
  }

  getStorage() {
    return this.storage;
  }
}