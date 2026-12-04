import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { providerValueFor, validateInquiryInput, type InquiryField } from './inquiry-fields';

const genderField: InquiryField = {
  key: 'gender',
  label: 'جنسیت',
  type: 'select',
  required: true,
  options: [
    { value: 'male', label: 'مرد', providerValue: true },
    { value: 'female', label: 'زن', providerValue: false },
  ],
};

describe('validateInquiryInput', () => {
  it('accepts the two gender options', () => {
    expect(validateInquiryInput([genderField], { gender: 'male' })).toEqual({ gender: 'male' });
    expect(validateInquiryInput([genderField], { gender: 'female' })).toEqual({ gender: 'female' });
  });

  it('rejects a missing or unknown gender', () => {
    expect(() => validateInquiryInput([genderField], {})).toThrow(BadRequestException);
    expect(() => validateInquiryInput([genderField], { gender: 'other' })).toThrow(
      BadRequestException,
    );
  });
});

describe('providerValueFor', () => {
  it('maps the readable gender choice to a boolean', () => {
    expect(providerValueFor(genderField, 'male')).toBe(true);
    expect(providerValueFor(genderField, 'female')).toBe(false);
  });

  it('passes through fields without a provider value', () => {
    const plain: InquiryField = {
      key: 'national_code',
      label: 'کد ملی',
      type: 'nationalId',
      required: true,
    };
    expect(providerValueFor(plain, '1234567890')).toBe('1234567890');
  });
});
