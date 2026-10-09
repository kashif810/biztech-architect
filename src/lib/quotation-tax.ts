type TaxItem = { amount: number; tax_rate?: number | null };

/** Group quotation tax by the effective line rate, even with a zero document default. */
export function quotationTaxSummary(items: TaxItem[], documentRate: number) {
  const amounts = new Map<number, number>();
  for (const item of items) {
    const rate = Number(item.tax_rate ?? documentRate) || 0;
    if (rate <= 0) continue;
    const tax = +(Number(item.amount || 0) * rate / 100).toFixed(2);
    amounts.set(rate, (amounts.get(rate) ?? 0) + tax);
  }
  return [...amounts].sort(([a], [b]) => a - b).map(([rate, amount]) => ({ rate, amount: +amount.toFixed(2) }));
}