const { normalizePhone } = require('../../src/utils/phoneUtils');

describe('normalizePhone', () => {
  it('strips spaces and dashes', () => {
    expect(normalizePhone('+961 71 234 567')).toBe('96171234567');
    expect(normalizePhone('+1-800-555-1234')).toBe('18005551234');
  });

  it('strips leading zero', () => {
    expect(normalizePhone('071234567')).toBe('71234567');
  });

  it('returns empty string for empty input', () => {
    expect(normalizePhone('')).toBe('');
    expect(normalizePhone(null)).toBe('');
    expect(normalizePhone(undefined)).toBe('');
  });

  it('returns short number as-is when less than 7 digits', () => {
    expect(normalizePhone('12345')).toBe('12345');
  });

  it('handles parentheses and dots', () => {
    expect(normalizePhone('(961) 71.234.567')).toBe('96171234567');
  });

  it('preserves valid international number', () => {
    expect(normalizePhone('+96171234567')).toBe('96171234567');
  });
});
