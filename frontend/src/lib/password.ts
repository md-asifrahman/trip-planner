export type PasswordChecks = {
  length: boolean;
  upper: boolean;
  lower: boolean;
  digit: boolean;
  special: boolean;
};

export function checkPassword(password: string): PasswordChecks {
  return {
    length: password.length >= 10,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    digit: /[0-9]/.test(password),
    special: /[^A-Za-z0-9]/.test(password),
  };
}

export function isPasswordStrong(password: string) {
  const c = checkPassword(password);
  return c.length && c.upper && c.lower && c.digit && c.special;
}

export function passwordScore(password: string) {
  const c = checkPassword(password);
  return [c.length, c.upper, c.lower, c.digit, c.special].filter(Boolean).length;
}
