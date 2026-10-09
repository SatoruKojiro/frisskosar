import { Pipe, PipeTransform, inject } from '@angular/core';
import { LanguageService } from '../services/language.service';

@Pipe({
  name: 'productCategory',
  standalone: true,
  pure: false
})
export class ProductCategoryPipe implements PipeTransform {
  private languageService = inject(LanguageService);

  transform(category: string): string {
    return this.languageService.translateProductCategory(category);
  }
}