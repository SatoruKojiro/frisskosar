import { Component, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive, Router } from '@angular/router';
import { CartService } from '../../services/cart.service';
import { AuthService } from '../../services/auth.service';
import { LanguageService, AppLanguage } from '../../services/language.service';
import { TranslatePipe } from '../../pipes/translate.pipe';

@Component({
  selector: 'app-menu',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, TranslatePipe],
  templateUrl: './menu.html',
  styleUrl: './menu.scss',
})
export class Menu {
  private cartService = inject(CartService);
  private authService = inject(AuthService);
  private languageService = inject(LanguageService);
  private router = inject(Router);

  mobileMenuOpen = signal(false);
  cartCount = this.cartService.cartCount;
  
  // Auth state
  isLoggedIn = this.authService.isLoggedIn;
  currentUser = this.authService.currentUser;
  isAdmin = this.authService.isAdmin.bind(this.authService);
  isProductowner = this.authService.isProductowner.bind(this.authService);
  currentLanguage = this.languageService.language;

  setLanguage(lang: string) {
    if (lang === 'en' || lang === 'hu' || lang === 'ro') {
      this.languageService.setLanguage(lang as AppLanguage);
    }
  }

  toggleMobileMenu() {
    this.mobileMenuOpen.update(value => !value);
  }

  async logout() {
    try {
      await this.authService.logout();
      this.mobileMenuOpen.set(false);
      this.router.navigate(['/']);
    } catch (error) {
      console.error('Logout failed:', error);
    }
  }
}

