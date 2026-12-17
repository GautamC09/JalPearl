export function getFullNameError(value: string) {
  const trimmed = value.trim();

  if (trimmed.length < 2) {
    return "Full name must be at least 2 characters.";
  }

  if (trimmed.length > 80) {
    return "Full name must be 80 characters or fewer.";
  }

  if (!/\p{L}/u.test(trimmed)) {
    return "Full name must include at least one letter.";
  }

  return null;
}
