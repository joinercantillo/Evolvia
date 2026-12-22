import { FormControl } from '@angular/forms';
import {
  birthDateRangeValidator,
  calculateAge,
  calculateBmi,
  notPastDateValidator,
  optionalPositiveNumberValidator,
} from './profile.validators';

describe('profile.validators (HU-005)', () => {
  it('calcula edad e IMC correctamente', () => {
    expect(calculateAge('1998-05-10')).toBeGreaterThanOrEqual(27);
    expect(calculateBmi(68, 165)).toBe(24.98);
    expect(calculateBmi(0, 165)).toBeNull();
  });

  it('rechaza fechas de nacimiento futuras y menores de 13 años', () => {
    const validator = birthDateRangeValidator();
    expect(validator(new FormControl('2099-01-01'))).toHaveProperty('futureDate');

    const recentYear = new Date().getFullYear() - 8;
    expect(validator(new FormControl(`${recentYear}-06-15`))).toHaveProperty('ageRange');

    expect(validator(new FormControl('1998-05-10'))).toBeNull();
  });

  it('rechaza fechas límite pasadas y valores meta no positivos', () => {
    const dateValidator = notPastDateValidator();
    expect(dateValidator(new FormControl('2020-01-01'))).toHaveProperty('pastDate');
    expect(dateValidator(new FormControl('2099-12-31'))).toBeNull();

    const targetValidator = optionalPositiveNumberValidator(10000);
    expect(targetValidator(new FormControl(0))).toHaveProperty('positiveNumber');
    expect(targetValidator(new FormControl(-5))).toHaveProperty('positiveNumber');
    expect(targetValidator(new FormControl(10001))).toHaveProperty('maxTarget');
    expect(targetValidator(new FormControl(72))).toBeNull();
    expect(targetValidator(new FormControl(null))).toBeNull();
  });
});

