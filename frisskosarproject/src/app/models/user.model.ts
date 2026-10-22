export interface UserData {
  uid: string;
  email: string;
  name: string;
  isAdmin: boolean;
  isProductowner: boolean;
  createdAt?: Date;
  acceptedTermsAt?: Date;
  acceptedPrivacyAt?: Date;
  preferences?: string[];
  preferredProducts?: string[];
}
