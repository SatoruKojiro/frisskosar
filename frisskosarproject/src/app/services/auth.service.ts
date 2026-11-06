import { Injectable, inject, signal } from '@angular/core';
import { 
  getAuth, 
  Auth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  UserCredential
} from 'firebase/auth';
import { 
  getFirestore, 
  Firestore,
  collection,
  doc,
  getDoc,
  updateDoc,
  setDoc,
  query,
  where,
  getDocs,
} from 'firebase/firestore';
import { FirebaseService } from './firebase.service';
import { UserData } from '../models/user.model';
import { getFunctions, httpsCallable } from 'firebase/functions';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private firebaseService = inject(FirebaseService);
  private auth: Auth;
  private firestore: Firestore;
  private readonly adminEmails = new Set([
    'teszt@gmail.com'
  ]);

  // Global user state signal
  currentUser = signal<UserData | null>(null);
  isLoggedIn = signal(false);
  isLoading = signal(true);
  private authReadyResolve!: () => void;
  private authReady = new Promise<void>((resolve) => {
    this.authReadyResolve = resolve;
  });

  constructor() {
    this.auth = getAuth(this.firebaseService.getApp());
    this.firestore = getFirestore(this.firebaseService.getApp());
    this.initializeAuthState();
  }

  /**
   * Initialize auth state listener
   */
  private initializeAuthState() {
    onAuthStateChanged(this.auth, async (authUser) => {
      if (authUser) {
        const isAdminUser = this.adminEmails.has(authUser.email || '');

        const profileData: UserData = {
          uid: authUser.uid,
          email: authUser.email || '',
          name: authUser.displayName || '',
          isAdmin: isAdminUser,
          isProductowner: false
        };

        this.currentUser.set(profileData);
        this.isLoggedIn.set(true);

        try {
          await this.syncUserProfile(profileData);
        } catch (error) {
          console.warn('User profile synchronization failed:', error);
        }

        // Wait for the Firestore role before guards evaluate protected routes.
        try {
          const userData = await this.getUserData(authUser.uid);
          this.currentUser.set({
            ...userData,
            isAdmin: userData.isAdmin || isAdminUser,
            isProductowner: Boolean(userData.isProductowner ?? (userData as UserData & { isProductOwner?: boolean }).isProductOwner)
          });
        } catch (error) {
          console.warn('User profile unavailable, using auth state only:', error);
        }
      } else {
        this.currentUser.set(null);
        this.isLoggedIn.set(false);
      }
      this.isLoading.set(false);
      this.authReadyResolve();
    });
  }

  async waitUntilReady(): Promise<void> {
    await this.authReady;
  }

  /**
   * Register a new user with email and password
   */
  async register(email: string, password: string, name: string): Promise<UserData> {
    try {
      // Create user in Firebase Auth
      const userCredential: UserCredential = await createUserWithEmailAndPassword(
        this.auth,
        email,
        password
      );

      const user = userCredential.user;

      // Store user data in Firestore
      const userData: UserData = {
        uid: user.uid,
        email: user.email || email,
        name: name,
        isAdmin: false,
        isProductowner: false,
        createdAt: new Date(),
        acceptedTermsAt: new Date(),
        acceptedPrivacyAt: new Date()
      };

      await setDoc(doc(this.firestore, 'users', user.uid), userData);

      return userData;
    } catch (error: any) {
      throw new Error(this.getErrorMessage(error.code));
    }
  }

  /**
   * Login user with email and password
   */
  async login(email: string, password: string): Promise<UserData> {
    try {
      const userCredential = await signInWithEmailAndPassword(
        this.auth,
        email,
        password
      );
      
      const user = userCredential.user;
      const userData = await this.getUserData(user.uid);
      
      return userData;
    } catch (error: any) {
      throw new Error(this.getErrorMessage(error.code));
    }
  }

  async updateCurrentUserProfile(updates: Partial<Pick<UserData, 'name'>>): Promise<UserData> {
    const currentUser = this.currentUser();

    if (!currentUser) {
      throw new Error('No authenticated user');
    }

    const userRef = doc(this.firestore, 'users', currentUser.uid);
    await updateDoc(userRef, {
      ...updates,
      updatedAt: new Date(),
    });

    const updatedUser: UserData = {
      ...currentUser,
      ...updates,
    };

    this.currentUser.set(updatedUser);
    return updatedUser;
  }

  /**
   * Logout current user
   */
  async logout(): Promise<void> {
    try {
      await signOut(this.auth);
      this.currentUser.set(null);
      this.isLoggedIn.set(false);
    } catch (error: any) {
      throw new Error('Logout failed');
    }
  }

  /**
   * Get user data from Firestore by uid
   */
  private async getUserData(uid: string): Promise<UserData> {
    const userDocRef = doc(this.firestore, 'users', uid);
    const directSnapshot = await getDoc(userDocRef);
    if (directSnapshot.exists()) {
      return directSnapshot.data() as UserData;
    }

    // Legacy profiles may have a different document id, so only admins use the fallback query.
    if (!this.isAdmin()) {
      throw new Error('User data not found');
    }

    const q = query(
      collection(this.firestore, 'users'),
      where('uid', '==', uid)
    );
    const querySnapshot = await getDocs(q);

    if (!querySnapshot.empty) {
      return querySnapshot.docs[0].data() as UserData;
    }

    throw new Error('User data not found');
  }

  private async syncUserProfile(profileData: UserData): Promise<void> {
    const userRef = doc(this.firestore, 'users', profileData.uid);
    const snapshot = await getDoc(userRef);

    if (!snapshot.exists() && !profileData.name) {
      return;
    }

    const existingData = snapshot.exists() ? (snapshot.data() as UserData) : null;
    const mergedData: UserData = {
      ...existingData,
      ...profileData,
      name: profileData.name || existingData?.name || '',
      isAdmin: existingData?.isAdmin ?? profileData.isAdmin,
      isProductowner: existingData?.isProductowner ?? profileData.isProductowner
    };

    await setDoc(userRef, mergedData);
    await setDoc(doc(this.firestore, 'recommendationProfiles', profileData.uid), {
      userId: profileData.uid,
      preferences: existingData?.preferences ?? [],
      preferredProducts: existingData?.preferredProducts ?? [],
      updatedAt: new Date()
    }, { merge: true });
  }

  /**
   * Check if email already exists in Firestore
   */
  async emailExists(email: string): Promise<boolean> {
    try {
      const q = query(
        collection(this.firestore, 'users'),
        where('email', '==', email)
      );
      const querySnapshot = await getDocs(q);
      return !querySnapshot.empty;
    } catch (error) {
      console.error('Error checking email:', error);
      return false;
    }
  }

  async getAllUsers(): Promise<UserData[]> {
    try {
      const snapshot = await getDocs(collection(this.firestore, 'users'));
      return snapshot.docs.map(userDoc => ({
        ...(userDoc.data() as UserData),
        uid: userDoc.id,
        isAdmin: Boolean(userDoc.data()['isAdmin']) || this.adminEmails.has(String(userDoc.data()['email'] ?? '')),
        isProductowner: Boolean(userDoc.data()['isProductowner'] ?? userDoc.data()['isProductOwner'])
      }));
    } catch (error) {
      console.error('Error loading users:', error);
      throw error;
    }
  }

  async updateUserName(uid: string, name: string): Promise<void> {
    await updateDoc(doc(this.firestore, 'users', uid), {
      name: name.trim(),
      updatedAt: new Date()
    });
  }

  async deleteUserAccount(uid: string): Promise<void> {
    if (uid === this.currentUser()?.uid) {
      throw new Error('You cannot delete your own profile');
    }

    const functions = getFunctions(this.firebaseService.getApp());
    const deleteUserByAdmin = httpsCallable<{ uid: string }, { success: boolean }>(functions, 'deleteUserByAdmin');
    await deleteUserByAdmin({ uid });
  }

  /**
   * Check if current user is admin
   */
  isAdmin(): boolean {
    const user = this.currentUser();
    return user ? user.isAdmin || this.adminEmails.has(user.email) : false;
  }

  isProductowner(): boolean {
    return Boolean(this.currentUser()?.isProductowner);
  }

  /**
   * Get current user auth state
   */
  getCurrentUser() {
    return this.auth.currentUser;
  }

  /**
   * Get error message from Firebase error codes
   */
  private getErrorMessage(errorCode: string): string {
    switch (errorCode) {
      case 'auth/email-already-in-use':
        return 'This email is already registered';
      case 'auth/weak-password':
        return 'Password is too weak. Use at least 6 characters';
      case 'auth/invalid-email':
        return 'Invalid email address';
      case 'auth/operation-not-allowed':
        return 'Email/password registration is not enabled';
      case 'auth/invalid-password':
        return 'Password must be at least 6 characters';
      case 'auth/user-not-found':
        return 'No account found with this email address';
      case 'auth/wrong-password':
        return 'Incorrect password';
      case 'auth/user-disabled':
        return 'This account has been disabled';
      case 'auth/too-many-requests':
        return 'Too many login attempts. Please try again later';
      default:
        return 'An error occurred. Please try again.';
    }
  }
}
