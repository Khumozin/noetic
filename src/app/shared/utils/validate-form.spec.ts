import { FormField } from '../models/field';
import { isValueField, validateFields } from './validate-form';

const field = (overrides: Partial<FormField> = {}): FormField => ({
  id: 'f',
  type: 'text',
  label: 'Name',
  required: false,
  ...overrides,
});

describe('isValueField', () => {
  it('should accept an input with a name', () => {
    expect(isValueField(field())).toBe(true);
  });

  it.each(['heading', 'paragraph', 'button', 'list'])(
    'should not treat %s as holding a value',
    type => {
      expect(isValueField(field({ type }))).toBe(false);
    },
  );

  it('should not treat a field with no usable name as holding a value', () => {
    expect(isValueField(field({ label: '' }))).toBe(false);
  });
});

describe('validateFields', () => {
  it('should be valid when nothing is wrong', () => {
    expect(
      validateFields([field({ required: true })], { name: 'Ada' }),
    ).toEqual({});
  });

  describe('required', () => {
    it('should flag an empty required field by its variable name', () => {
      expect(validateFields([field({ required: true })], {})).toEqual({
        name: 'Name is required.',
      });
    });

    it('should treat whitespace as empty', () => {
      expect(
        validateFields([field({ required: true })], { name: '   ' }),
      ).toEqual({ name: 'Name is required.' });
    });

    it('should use the custom message', () => {
      expect(
        validateFields(
          [field({ required: true, requiredMessage: 'Tell us!' })],
          {},
        ),
      ).toEqual({ name: 'Tell us!' });
    });

    it('should not flag an empty optional field', () => {
      expect(validateFields([field()], {})).toEqual({});
    });

    it.each(['checkbox', 'switch'])('should require a %s to be on', type => {
      const f = field({ type, label: 'Agree', required: true });
      expect(validateFields([f], { agree: 'false' })).toEqual({
        agree: 'Agree must be checked.',
      });
      expect(validateFields([f], { agree: 'true' })).toEqual({});
    });

    it('should use the Field Name as the key', () => {
      expect(
        validateFields([field({ fieldName: 'owner', required: true })], {}),
      ).toEqual({ owner: 'Name is required.' });
    });

    it('should ignore fields that hold no value', () => {
      expect(
        validateFields([field({ type: 'heading', required: true })], {}),
      ).toEqual({});
    });
  });

  describe('length', () => {
    it('should flag a value that is too short', () => {
      expect(validateFields([field({ minLength: 3 })], { name: 'ab' })).toEqual(
        { name: 'Use at least 3 characters.' },
      );
    });

    it('should flag a value that is too long', () => {
      expect(
        validateFields([field({ maxLength: 2 })], { name: 'abc' }),
      ).toEqual({ name: 'Use at most 2 characters.' });
    });

    it('should use the custom messages', () => {
      expect(
        validateFields(
          [field({ minLength: 3, minLengthMessage: 'Too short' })],
          { name: 'a' },
        ),
      ).toEqual({ name: 'Too short' });
    });

    it('should not judge an empty optional field', () => {
      expect(validateFields([field({ minLength: 3 })], {})).toEqual({});
    });
  });

  describe('pattern rules', () => {
    const rule = (over = {}) => ({
      id: 'r',
      type: 'custom' as const,
      pattern: '^\\d+$',
      message: 'Digits only',
      enabled: true,
      ...over,
    });

    it('should flag a value that does not match', () => {
      expect(
        validateFields([field({ validations: [rule()] })], { name: 'abc' }),
      ).toEqual({ name: 'Digits only' });
    });

    it('should accept a value that matches', () => {
      expect(
        validateFields([field({ validations: [rule()] })], { name: '123' }),
      ).toEqual({});
    });

    it('should skip disabled rules', () => {
      expect(
        validateFields([field({ validations: [rule({ enabled: false })] })], {
          name: 'abc',
        }),
      ).toEqual({});
    });

    it('should ignore a broken pattern instead of failing the form', () => {
      expect(
        validateFields([field({ validations: [rule({ pattern: '(' })] })], {
          name: 'abc',
        }),
      ).toEqual({});
    });

    it('should report only the first failing rule', () => {
      const errors = validateFields(
        [
          field({
            validations: [rule(), rule({ pattern: '^x$', message: 'Second' })],
          }),
        ],
        { name: 'abc' },
      );
      expect(errors).toEqual({ name: 'Digits only' });
    });
  });

  it('should report each invalid field once', () => {
    expect(
      validateFields(
        [
          field({ required: true }),
          field({ id: 'g', label: 'Email', required: true }),
        ],
        { name: 'Ada' },
      ),
    ).toEqual({ email: 'Email is required.' });
  });
});
