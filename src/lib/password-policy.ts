const passwordRules = [
  { label: "At least 8 characters", test: (password: string) => password.length >= 8 },
  { label: "One uppercase letter", test: (password: string) => /[A-Z]/.test(password) },
  { label: "One lowercase letter", test: (password: string) => /[a-z]/.test(password) },
  { label: "One number", test: (password: string) => /\d/.test(password) },
  { label: "One special character", test: (password: string) => /[^A-Za-z0-9]/.test(password) },
];

export function getPasswordChecks(password: string) {
  return passwordRules.map((rule) => ({
    label: rule.label,
    passed: rule.test(password),
  }));
}

export function getPasswordError(password: string) {
  const failingRule = getPasswordChecks(password).find((rule) => !rule.passed);
  return failingRule ? `Password needs: ${failingRule.label.toLowerCase()}.` : null;
}
