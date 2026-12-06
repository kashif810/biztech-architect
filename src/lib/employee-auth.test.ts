import { describe, expect, it } from "vitest";
import { employeeLoginEmail, isValidEmployeeUsername, normalizeEmployeeUsername } from "./employee-auth";
import { EMPLOYEE_MODULES, hasEmployeeModule } from "./employee-access";

describe("employee username sign-in", () => {
  it("normalizes the requested employee username without case sensitivity", () => {
    expect(normalizeEmployeeUsername("Raheem2089")).toBe("raheem2089");
    expect(employeeLoginEmail("Raheem2089")).toBe("raheem2089@staff.evertechcorp.com");
  });

  it("rejects usernames outside the safe login format", () => {
    expect(isValidEmployeeUsername("Raheem2089")).toBe(true);
    expect(isValidEmployeeUsername("raheem 2089")).toBe(false);
    expect(isValidEmployeeUsername("ab")).toBe(false);
  });
});

describe("employee module allowlist", () => {
  it("contains only the five permitted employee modules", () => {
    expect(EMPLOYEE_MODULES).toEqual(["suppliers", "supplier-bills", "expenses", "cash", "inventory"]);
    expect(hasEmployeeModule("supplier-bills")).toBe(true);
    expect(hasEmployeeModule("invoices")).toBe(false);
    expect(hasEmployeeModule("profit-reports")).toBe(false);
  });
});