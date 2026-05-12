/**
 * Normalize a phone number:
 * - Strip non-digit characters (spaces, dashes, parentheses, dots)
 * - If it starts with 0, replace with country code 961 (Lebanon default — change as needed)
 * - If no digits, return empty string
 */
exports.normalizePhone = (phone = '') => {
  if (!phone) return '';

  // Keep only digits and leading +
  let digits = phone.replace(/[^\d+]/g, '').replace(/^\+/, '');

  if (!digits) return '';

  // If starts with 0, strip the leading 0 (local format)
  if (digits.startsWith('0')) digits = digits.slice(1);

  // If less than 7 digits, probably invalid
  if (digits.length < 7) return digits;

  return digits;
};
