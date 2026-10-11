import { computeTotals, type Item } from "./accounting";

export function purchaseOrderTotals(items: Item[]) {
  return computeTotals(items.map(item => ({ ...item, amount: +(Number(item.quantity) * Number(item.unit_price)).toFixed(2) })), 0);
}

export function purchaseOrderError(supplierId: string, items: Item[]): string | null {
  if (!supplierId) return "Choose a supplier.";
  if (!items.length) return "Add at least one item.";
  if (items.some(item => !item.description.trim() || !Number.isFinite(item.quantity) || item.quantity <= 0 || !Number.isFinite(item.unit_price) || item.unit_price < 0)) return "Every item needs a description, positive quantity, and a valid price.";
  return null;
}