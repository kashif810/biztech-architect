import { test } from "node:test";
import { strict as assert } from "node:assert";
import { purchaseOrderTotals, purchaseOrderError } from "./purchase-order";

const item = { description: "Laptop", detail: "", quantity: 2, unit_price: 1000, amount: 0, tax_rate: 10, sort_order: 0 };
test("purchase order uses quantities and effective item tax", () => {
  assert.deepEqual(purchaseOrderTotals([item]), { subtotal: 2000, tax_amount: 200, total: 2200 });
});
test("purchase order requires a supplier", () => {
  assert.equal(purchaseOrderError("", [item]), "Choose a supplier.");
  assert.equal(purchaseOrderError("supplier", [item]), null);
});