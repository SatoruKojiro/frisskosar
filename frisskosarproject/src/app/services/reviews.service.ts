import { Injectable, computed, signal } from '@angular/core';
import {
  Firestore,
  Timestamp,
  addDoc,
  collection,
  deleteDoc,
  doc,
  getFirestore,
  onSnapshot,
  updateDoc,
} from 'firebase/firestore';
import { FirebaseService } from './firebase.service';

export type ReviewStatus = 'pending' | 'approved' | 'rejected';

export interface Review {
  id: string;
  author: string;
  rating: number;
  title: string;
  comment: string;
  date: string;
  verified: boolean;
  status: ReviewStatus;
  createdAt?: Date | any;
}

export interface NewReviewInput {
  authorId: string;
  author: string;
  rating: number;
  title: string;
  comment: string;
}

@Injectable({
  providedIn: 'root'
})
export class ReviewsService {
  private firestore: Firestore;
  private reviewsState = signal<Review[]>([]);

  reviews = computed(() => this.reviewsState());
  approvedReviews = computed(() => this.reviewsState().filter((review) => review.status === 'approved'));
  visibleReviews = computed(() => this.reviewsState().filter((review) => review.status !== 'rejected'));
  reviewedReviews = computed(() => this.reviewsState().filter((review) => review.status !== 'pending'));
  pendingReviews = computed(() => this.reviewsState().filter((review) => review.status === 'pending'));

  constructor(private firebaseService: FirebaseService) {
    this.firestore = getFirestore(this.firebaseService.getApp());
    this.listenToReviews();
  }

  private listenToReviews() {
    onSnapshot(
      collection(this.firestore, 'reviews'),
      (snapshot) => {
        const reviews = snapshot.docs.map((reviewDoc) => {
          const data = reviewDoc.data() as Partial<Review>;
          const status = data.status ?? (data.verified === false ? 'pending' : 'approved');
          return {
            id: reviewDoc.id,
            author: data.author || '',
            rating: data.rating || 0,
            title: data.title || '',
            comment: data.comment || '',
            verified: data.verified ?? status === 'approved',
            status,
            createdAt: data.createdAt,
            date: this.formatDate(data.createdAt, data.date),
          } satisfies Review;
        }).sort((left, right) => this.getReviewTime(right) - this.getReviewTime(left));

        this.reviewsState.set(reviews);
      },
      (error) => {
        console.error('Error loading reviews:', error);
        this.reviewsState.set([]);
      }
    );
  }

  private getReviewTime(review: Review): number {
    if (review.createdAt?.toDate) {
      return review.createdAt.toDate().getTime();
    }

    if (review.createdAt instanceof Date) {
      return review.createdAt.getTime();
    }

    return 0;
  }

  async submitReview(review: NewReviewInput) {
    const payload = {
      ...review,
      verified: false,
      status: 'pending' as const,
      createdAt: Timestamp.now(),
      date: new Date().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      })
    };

    const docRef = await addDoc(collection(this.firestore, 'reviews'), payload);
    return { id: docRef.id, ...payload };
  }

  async approveReview(reviewId: string) {
    await updateDoc(doc(this.firestore, 'reviews', reviewId), {
      status: 'approved',
      verified: true,
    });
  }

  async rejectReview(reviewId: string) {
    await updateDoc(doc(this.firestore, 'reviews', reviewId), {
      status: 'rejected',
      verified: false,
    });
  }

  async deleteReview(reviewId: string) {
    await deleteDoc(doc(this.firestore, 'reviews', reviewId));
  }

  private formatDate(createdAt: any, fallbackDate?: string): string {
    if (createdAt?.toDate) {
      return createdAt.toDate().toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    }

    return fallbackDate || '';
  }
}