import { Injectable, inject } from '@angular/core';
import { CanActivate, Router, ActivatedRouteSnapshot } from '@angular/router';
import { AuthService } from '../services/auth.service';

@Injectable({
  providedIn: 'root'
})
export class AuthGuard implements CanActivate {
  private authService = inject(AuthService);
  private router = inject(Router);

  canActivate(route: ActivatedRouteSnapshot): boolean {
    if (!this.authService.isLoggedIn()) {
      this.router.navigate(['/login']);
      return false;
    }

    // Check if route requires admin access
    if (route.data['requireAdmin'] && !this.authService.isAdmin()) {
      this.router.navigate(['/']);
      return false;
    }

    if (route.data['requireProductowner'] && !this.authService.isProductowner()) {
      this.router.navigate(['/']);
      return false;
    }

    return true;
  }
}
