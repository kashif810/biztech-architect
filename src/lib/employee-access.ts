export const EMPLOYEE_MODULES = [
  "suppliers",
  "supplier-bills",
  "expenses",
  "cash",
  "inventory",
] as const;

export type EmployeeModule = (typeof EMPLOYEE_MODULES)[number];

export function hasEmployeeModule(value: string): value is EmployeeModule {
  return EMPLOYEE_MODULES.some((module) => module === value);
}