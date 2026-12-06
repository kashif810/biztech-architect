export const EMPLOYEE_LOGIN_DOMAIN = "staff.evertechcorp.com";

const EMPLOYEE_USERNAME_PATTERN = /^[a-z0-9][a-z0-9._-]{2,31}$/;

export function normalizeEmployeeUsername(value: string): string {
  return value.trim().toLowerCase();
}

export function isValidEmployeeUsername(value: string): boolean {
  return EMPLOYEE_USERNAME_PATTERN.test(normalizeEmployeeUsername(value));
}

export function employeeLoginEmail(username: string): string {
  const normalized = normalizeEmployeeUsername(username);
  if (!isValidEmployeeUsername(normalized)) {
    throw new Error("Enter a valid employee username.");
  }
  return `${normalized}@${EMPLOYEE_LOGIN_DOMAIN}`;
}