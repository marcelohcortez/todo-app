const DATE_TIME: Intl.DateTimeFormatOptions = {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hour12: true,
};

/** "Nov 30, 2026, 10:23 AM" */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : date.toLocaleString("en-US", DATE_TIME);
}

/** "Nov 30, 2026" */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return "";
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export interface PasswordRules {
  minLength: boolean;
  hasNumber: boolean;
  hasSpecial: boolean;
  noRepeatedNumbers: boolean;
  noSequentialNumbers: boolean;
  isValid: boolean;
}

// The same rules as backend/lib/password.ts, which is where they are enforced. The form shows them so the
// user can see what is missing before sending.
export function validatePassword(password: string): PasswordRules {
  const minLength = password.length >= 12 && password.length <= 200;
  const digits = password.match(/[0-9]/g) ?? [];
  const hasNumber = digits.length > 0;
  const hasSpecial = /[^A-Za-z0-9]/.test(password);
  const noRepeatedNumbers = new Set(digits).size === digits.length;

  let noSequentialNumbers = true;
  for (let i = 1; i < password.length; i++) {
    const prev = password.charCodeAt(i - 1);
    const next = password.charCodeAt(i);
    const bothDigits = prev >= 48 && prev <= 57 && next >= 48 && next <= 57;
    if (bothDigits && Math.abs(prev - next) === 1) {
      noSequentialNumbers = false;
      break;
    }
  }

  return {
    minLength,
    hasNumber,
    hasSpecial,
    noRepeatedNumbers,
    noSequentialNumbers,
    isValid: minLength && hasNumber && hasSpecial && noRepeatedNumbers && noSequentialNumbers,
  };
}
