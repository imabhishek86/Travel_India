export const SAFE_IMAGE_URL_PATTERN =
  /^(https?:\/\/[a-z0-9.-]+(?::\d+)?(?:\/[^\s]*)?|\/(?!\/)[^\s]*)$/i;

const COMMON_WEAK_PASSWORDS = new Set([
  'password',
  'password1',
  'password12',
  'password123',
  '12345678',
  '123456789',
  '1234567890',
  'qwerty123',
  'admin123',
  'welcome123',
  'letmein123',
  'iloveyou1',
  'abcdef12',
  'abcd1234',
]);

export const isValidSafeImageUrl = (value) => {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || trimmed.length > 500) return false;
  if (trimmed.startsWith('//')) return false;
  if (/[\s\\<>'"]/.test(trimmed)) return false;
  return SAFE_IMAGE_URL_PATTERN.test(trimmed);
};

export const validatePasswordStrength = (password) => {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password is required and must be at least 8 characters long.';
  }
  if (password.length > 128) {
    return 'Password must not exceed 128 characters.';
  }
  if (!password.trim()) {
    return 'Password cannot consist only of whitespace.';
  }
  if (/^(.)\1+$/.test(password)) {
    return 'Password cannot consist of a single repeated character.';
  }
  if (COMMON_WEAK_PASSWORDS.has(password.toLowerCase())) {
    return 'Please choose a stronger, less predictable password.';
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return 'Password must include at least one letter and one number.';
  }
  return '';
};
