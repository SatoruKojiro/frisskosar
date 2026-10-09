import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { LanguageService } from '../../services/language.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, RouterLink, FormsModule, TranslatePipe],
  templateUrl: './register.html',
  styleUrl: './register.scss',
})
export class Register {
  private authService = inject(AuthService);
  private languageService = inject(LanguageService);
  private router = inject(Router);

  name = '';
  email = '';
  password = '';
  confirmPassword = '';
  agreeTerms = false;
  showPassword = false;
  showConfirmPassword = false;

  isLoading = signal(false);
  errorMessage = signal('');
  successMessage = signal('');

  async handleRegister() {
    // Reset messages
    this.errorMessage.set('');
    this.successMessage.set('');

    // Validation
    if (!this.name || !this.email || !this.password || !this.confirmPassword) {
      this.errorMessage.set(this.languageService.t('msg.login.fillAll'));
      return;
    }

    if (this.password !== this.confirmPassword) {
      this.errorMessage.set(this.languageService.t('msg.register.passwordMismatch'));
      return;
    }

    if (this.password.length < 6) {
      this.errorMessage.set(this.languageService.t('msg.register.passwordLength'));
      return;
    }

    if (!this.agreeTerms) {
      this.errorMessage.set(this.languageService.t('msg.register.agreeTerms'));
      return;
    }

    // Validate email format
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(this.email)) {
      this.errorMessage.set(this.languageService.t('msg.login.invalidEmail'));
      return;
    }

    try {
      this.isLoading.set(true);

      // Register user with Firebase
      await this.authService.register(this.email, this.password, this.name);

      this.successMessage.set(this.languageService.t('msg.register.success'));

      await this.authService.logout();
      
      // Reset form
      this.name = '';
      this.email = '';
      this.password = '';
      this.confirmPassword = '';
      this.agreeTerms = false;
      this.showPassword = false;
      this.showConfirmPassword = false;

      // Redirect to login after a short delay so the success message can render
      setTimeout(() => {
        this.router.navigate(['/login']);
      }, 1000);
    } catch (error: any) {
      this.errorMessage.set(error.message);
    } finally {
      this.isLoading.set(false);
    }
  }
}
