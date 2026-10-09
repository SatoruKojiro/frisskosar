import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { FirebaseService } from '../../services/firebase.service';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { LanguageService } from '../../services/language.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, TranslatePipe],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private firebaseService = inject(FirebaseService);
  private languageService = inject(LanguageService);
  private router = inject(Router);

  email = '';
  password = '';
  showPassword = false;

  isLoading = signal(false);
  errorMessage = signal('');

  async handleLogin() {
    this.errorMessage.set('');

    if (!this.email || !this.password) {
      this.errorMessage.set(this.languageService.t('msg.login.fillAll'));
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(this.email)) {
      this.errorMessage.set(this.languageService.t('msg.login.invalidEmail'));
      return;
    }

    try {
      this.isLoading.set(true);
      const auth = getAuth(this.firebaseService.getApp());

      await signInWithEmailAndPassword(auth, this.email, this.password);

      this.email = '';
      this.password = '';
      this.showPassword = false;

      // Redirect to home after successful login
      setTimeout(() => {
        this.router.navigate(['/']);
      }, 500);
    } catch (error: any) {
      this.errorMessage.set(this.getErrorMessage(error.code));
    } finally {
      this.isLoading.set(false);
    }
  }

  private getErrorMessage(errorCode: string): string {
    switch (errorCode) {
      case 'auth/user-not-found':
        return this.languageService.t('msg.login.userNotFound');
      case 'auth/wrong-password':
        return this.languageService.t('msg.login.wrongPassword');
      case 'auth/invalid-email':
        return this.languageService.t('msg.login.invalidEmail');
      case 'auth/user-disabled':
        return this.languageService.t('msg.login.accountDisabled');
      case 'auth/too-many-requests':
        return this.languageService.t('msg.login.tooManyRequests');
      default:
        return this.languageService.t('msg.login.failed');
    }
  }
}
