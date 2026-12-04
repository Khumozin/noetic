import { fieldVariableName } from './field-variable';

describe('fieldVariableName', () => {
  it('should prefer the Field Name', () => {
    expect(fieldVariableName({ fieldName: 'owner', label: 'Owner name' })).toBe(
      'owner',
    );
  });

  it('should trim the Field Name', () => {
    expect(fieldVariableName({ fieldName: '  owner ', label: 'x' })).toBe(
      'owner',
    );
  });

  it('should fall back to the label in camelCase', () => {
    expect(fieldVariableName({ label: 'Owner name' })).toBe('ownerName');
  });

  it('should drop punctuation and keep digits', () => {
    expect(fieldVariableName({ label: 'Initial balance (R)!' })).toBe(
      'initialBalanceR',
    );
    expect(fieldVariableName({ label: 'Line 2' })).toBe('line2');
  });

  it('should lower-case only the first letter of the first word', () => {
    expect(fieldVariableName({ label: 'Account ID' })).toBe('accountID');
  });

  it('should not start with a digit', () => {
    expect(fieldVariableName({ label: '2nd name' })).toBe('_2ndName');
  });

  it('should be empty when nothing usable is there', () => {
    expect(fieldVariableName({ label: '' })).toBe('');
    expect(fieldVariableName({ label: '!!!' })).toBe('');
    expect(fieldVariableName({ fieldName: '  ', label: '' })).toBe('');
  });
});
