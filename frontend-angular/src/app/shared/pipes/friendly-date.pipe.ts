import { Pipe, PipeTransform } from '@angular/core';
import { formatFriendlyDate } from '../utils/ui-labels.util';

@Pipe({
  name: 'friendlyDate',
  standalone: true,
})
export class FriendlyDatePipe implements PipeTransform {
  transform(value: string | null | undefined, includeTime = true): string {
    return formatFriendlyDate(value, includeTime);
  }
}
