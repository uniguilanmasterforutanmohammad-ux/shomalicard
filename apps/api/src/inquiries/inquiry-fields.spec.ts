import { BadRequestException } from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { validateInquiryInput, type InquiryField } from './inquiry-fields';

const genderField: InquiryField = {
  key: 'gender',
  label: 'جنسیت',
  type: 'select',
  required: true,
  options: [
    { value: 'male', label: 'مرد' },
    { value: 'female', label: 'زن' },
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
