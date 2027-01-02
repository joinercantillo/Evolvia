import { Pipe, PipeTransform } from '@angular/core';
import { UiLabelCategory, formatUiLabel } from '../utils/ui-labels.util';

@Pipe({
  name: 'uiLabel',
  standalone: true,
})
export class UiLabelPipe implements PipeTransform {
  transform(value: string | null | undefined, category: UiLabelCategory = 'generic'): string {
    return formatUiLabel(value, category);
  }
}
