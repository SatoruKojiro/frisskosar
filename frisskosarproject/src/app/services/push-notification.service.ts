import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { getMessaging, getToken, isSupported, onMessage } from 'firebase/messaging';
import { doc, getFirestore, serverTimestamp, setDoc } from 'firebase/firestore';
import { FirebaseService } from './firebase.service';
import { AuthService } from './auth.service';

@Injectable({
  providedIn: 'root'
})
export class PushNotificationService {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly firebaseService = inject(FirebaseService);
  private readonly authService = inject(AuthService);

  // Set this to the Web Push certificate key from Firebase Console.
  private readonly vapidKey = 'BEzt5tOACupmWSU22zouO2lPHNBHup9o4CzYx2HKXRsDMLhd0XtCbmXuXP_Jtf1kW4gGoDP_Gur8u9PAm6Ko7Tc';
  private foregroundListenerRegistered = false;

  isEnabledForCurrentUser(): boolean {
    if (!isPlatformBrowser(this.platformId) || !('Notification' in window)) {
      return false;
    }

    const user = this.authService.getCurrentUser();
    return Boolean(user && Notification.permission === 'granted' && localStorage.getItem(this.storageKey(user.uid)) === 'enabled');
  }

  async enableForCurrentUser(): Promise<boolean> {
    if (!isPlatformBrowser(this.platformId) || !('Notification' in window) || !navigator.serviceWorker) {
      return false;
    }

    const user = this.authService.getCurrentUser();
    if (!user) {
      return false;
    }

    if (!(await isSupported()) || Notification.permission === 'denied') {
      return false;
    }

    const permission = Notification.permission === 'granted'
      ? Notification.permission
      : await Notification.requestPermission();
    if (permission !== 'granted') {
      return false;
    }

    const serviceWorkerRegistration = await navigator.serviceWorker.register('/firebase-messaging-sw.js');
    const messaging = getMessaging(this.firebaseService.getApp());
    const token = await getToken(messaging, {
      serviceWorkerRegistration,
      vapidKey: this.vapidKey || undefined
    });

    if (!token) {
      return false;
    }

    const firestore = getFirestore(this.firebaseService.getApp());
    await setDoc(doc(firestore, 'users', user.uid, 'fcmTokens', encodeURIComponent(token)), {
      token,
      updatedAt: serverTimestamp()
    }, { merge: true });
    localStorage.setItem(this.storageKey(user.uid), 'enabled');

    if (!this.foregroundListenerRegistered) {
      onMessage(messaging, (payload) => {
        if (payload.notification?.title) {
          new Notification(payload.notification.title, {
            body: payload.notification.body,
            icon: '/favicon.ico'
          });
        }
      });
      this.foregroundListenerRegistered = true;
    }

    return true;
  }

  private storageKey(userId: string): string {
    return `frisskosar-push-enabled-${userId}`;
  }
}
