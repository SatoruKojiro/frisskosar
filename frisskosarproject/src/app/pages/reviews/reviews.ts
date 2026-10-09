import { Component, signal, inject, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../services/auth.service';
import { Review, ReviewsService } from '../../services/reviews.service';
import { TranslatePipe } from '../../pipes/translate.pipe';
import { LanguageService } from '../../services/language.service';

@Component({
  selector: 'app-reviews',
  standalone: true,
  imports: [CommonModule, FormsModule, TranslatePipe],
  templateUrl: './reviews.html',
  styleUrl: './reviews.scss',
})
export class Reviews {
  private authService = inject(AuthService);
  private reviewsService = inject(ReviewsService);
  private languageService = inject(LanguageService);

  Math = Math;
  isLoggedIn = this.authService.isLoggedIn;
  currentUser = this.authService.currentUser;
  showAddReviewForm = signal(false);
  isLoadingReviews = signal(false);

  newReview = signal({
    title: '',
    rating: 5,
    comment: ''
  });

  reviews = this.reviewsService.visibleReviews;
  ratedReviews = this.reviewsService.reviewedReviews;

  reviewsCount = computed(() => this.reviews().length);

  getRatingStars(rating: number): string[] {
    return Array(5).fill('').map((_, i) => i < rating ? '★' : '☆');
  }

  toggleAddReviewForm() {
    this.showAddReviewForm.update(v => !v);
  }

  async submitReview() {
    const review = this.newReview();
    const user = this.currentUser();
    
    if (!user) {
      alert(this.languageService.t('msg.review.loginRequired'));
      return;
    }

    if (!review.title || !review.comment || review.rating < 1) {
      alert(this.languageService.t('msg.review.fillAll'));
      return;
    }

    try {
      await this.reviewsService.submitReview({
        authorId: user.uid,
        author: user.name,
        rating: review.rating,
        title: review.title,
        comment: review.comment,
      });

      this.newReview.set({
        title: '',
        rating: 5,
        comment: ''
      });
      this.showAddReviewForm.set(false);
      alert(this.languageService.t('msg.review.thanks'));
    } catch (error) {
      console.error('Error saving review:', error);
      alert(this.languageService.t('msg.review.saveFailed'));
    }
  }

  cancelReview() {
    this.showAddReviewForm.set(false);
    this.newReview.set({
      title: '',
      rating: 5,
      comment: ''
    });
  }

  getAverageRating(): number {
    const reviews = this.ratedReviews();
    if (reviews.length === 0) return 0;
    const sum = reviews.reduce((acc, review) => acc + Number(review.rating), 0);
    return Math.round((sum / reviews.length) * 10) / 10;
  }

  getRatingDistribution(): { [key: number]: number } {
    const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    this.ratedReviews().forEach(review => {
      const rating = Number(review.rating) as keyof typeof distribution;
      if (rating >= 1 && rating <= 5) distribution[rating]++;
    });
    return distribution;
  }

  getRatingPercentage(rating: number): number {
    const total = this.ratedReviews().length;
    if (total === 0) return 0;
    const count = this.getRatingDistribution()[rating as keyof ReturnType<typeof this.getRatingDistribution>];
    return Math.round((count / total) * 100);
  }
}
