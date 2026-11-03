import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fmtDate, fmtMoney } from "@/lib/accounting";
import { Download, Receipt } from "lucide-react";

export const Route = createFileRoute("/grand-dada-minda/accounting/gst")({ head: () => ({ meta: [{"title": "Sales Tax Report \u2014 Evertech Corporation"}, {"name": "description", "content": "Private Evertech Corporation sales tax report management."}, {"property": "og:title", "content": "Sales Tax Report \u2014 Evertech Corporation"}, {"property": "og:description", "content": "Private Evertech Corporation sales tax report management."}, {"property": "og:type", "content": "website"}, {"name": "twitter:card", "content": "summary"}, {"name": "robots", "content": "noindex"}] }), component: GstPage });

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type SaleRow = { id: string; date: string; number: string; party: string; taxable: number; rate: number; tax: number; total: number };
type PurchRow = SaleRow;

function GstPage() {
  const [sales, setSales] = useState<SaleRow[]>([]);
  const [purch, setPurch] = useState<PurchRow[]>([]);
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState<number | "all">(now.getMonth());

  useEffect(() => {
    (async () => {
      const [inv, bills, exp] = await Promise.all([
        (supabase as any).from("invoices").select("id,number,date,subtotal,tax_rate,tax_amount,total,customer_snapshot").order("date", { ascending: false }),
        (supabase as any).from("supplier_bills").select("id,number,date,subtotal,tax_rate,tax_amount,total,supplier_snapshot").order("date", { ascending: false }),
        (supabase as any).from("expenses").select("id,date,vendor,category,amount,tax_amount").gt("tax_amount", 0),
      ]);
      setSales((inv.data ?? []).map((i: any) => ({
        id: i.id, date: i.date, number: i.number,
        party: i.customer_snapshot?.company || i.customer_snapshot?.name || "-",
        taxable: Number(i.subtotal || 0), rate: Number(i.tax_rate || 0), tax: Number(i.tax_amount || 0), total: Number(i.total || 0),
      })));
      setPurch([
        ...(bills.data ?? []).map((b: any) => ({
          id: b.id, date: b.date, number: b.number,
          party: b.supplier_snapshot?.company || b.supplier_snapshot?.name || "-",
          taxable: Number(b.subtotal || 0), rate: Number(b.tax_rate || 0), tax: Number(b.tax_amount || 0), total: Number(b.total || 0),
        })),
        ...(exp.data ?? []).map((e: any) => ({
          id: e.id, date: e.date, number: `Expense · ${e.category || "Other"}`,
          party: e.vendor || "-", taxable: Number(e.amount || 0), rate: 0, tax: Number(e.tax_amount || 0),
          total: Number(e.amount || 0) + Number(e.tax_amount || 0),
        })),
      ]);
    })();
  }, []);

  const years = useMemo(() => {
    const s = new Set<number>([...sales, ...purch].map((r) => new Date(r.date).getFullYear()));
    s.add(now.getFullYear());
    return [...s].sort((a, b) => b - a);
  }, [sales, purch]);

  const inYear = (r: { date: string }) => new Date(r.date).getFullYear() === year;
  const inPeriod = (r: { date: string }) => inYear(r) && (month === "all" || new Date(r.date).getMonth() === month);

  const salesPeriod = sales.filter(inPeriod);
  const purchPeriod = purch.filter(inPeriod);
  const output = salesPeriod.reduce((s, r) => s + r.tax, 0);
  const input = purchPeriod.reduce((s, r) => s + r.tax, 0);
  const outputYear = sales.filter(inYear).reduce((s, r) => s + r.tax, 0);
  const outputAll = sales.reduce((s, r) => s + r.tax, 0);

  const monthly = MONTHS.map((m, i) => {
    const so = sales.filter((r) => inYear(r) && new Date(r.date).getMonth() === i);
    const pu = purch.filter((r) => inYear(r) && new Date(r.date).getMonth() === i);
    return {
      m, count: so.length,
      taxable: so.reduce((s, r) => s + r.taxable, 0),
      out: so.reduce((s, r) => s + r.tax, 0),
      inp: pu.reduce((s, r) => s + r.tax, 0),
    };
  });

  const perCustomer = useMemo(() => {
    const map = new Map<string, { name: string; count: number; taxable: number; tax: number }>();
    salesPeriod.forEach((r) => {
      const e = map.get(r.party) ?? { name: r.party, count: 0, taxable: 0, tax: 0 };
      e.count += 1; e.taxable += r.taxable; e.tax += r.tax;
      map.set(r.party, e);
    });
    return [...map.values()].sort((a, b) => b.tax - a.tax);
  }, [sales, year, month]);

  const perRate = useMemo(() => {
    const map = new Map<number, { rate: number; count: number; taxable: number; tax: number }>();
    salesPeriod.forEach((r) => {
      const e = map.get(r.rate) ?? { rate: r.rate, count: 0, taxable: 0, tax: 0 };
      e.count += 1; e.taxable += r.taxable; e.tax += r.tax;
      map.set(r.rate, e);
    });
    return [...map.values()].sort((a, b) => b.tax - a.tax);
  }, [sales, year, month]);

  function exportCsv() {
    const head = ["Date", "Invoice", "Customer", "Taxable Value", "Rate %", "Sales Tax", "Invoice Total"];
    const lines = salesPeriod.map((r) => [r.date, r.number, r.party, r.taxable, r.rate, r.tax, r.total]);
    const csv = [head, ...lines].map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `gst-${year}${month === "all" ? "" : "-" + MONTHS[month]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="p-8 max-w-7xl">
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Sales Tax (GST / PRA)</h1>
          <p className="text-sm text-slate-500 mt-1">Tax charged on sales vs tax paid on purchases — tracked separately from WHT</p>
        </div>
        <div className="flex items-end gap-2">
          <select value={year} onChange={(e) => setYear(Number(e.target.value))} className="px-3 py-2 rounded-md border border-slate-300 text-sm bg-white">
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
          <select value={String(month)} onChange={(e) => setMonth(e.target.value === "all" ? "all" : Number(e.target.value))} className="px-3 py-2 rounded-md border border-slate-300 text-sm bg-white">
            <option value="all">Whole year</option>
            {MONTHS.map((m, i) => <option key={m} value={i}>{m}</option>)}
          </select>
          <button onClick={exportCsv} className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-blue-600 text-white text-sm font-semibold"><Download className="h-4 w-4" />CSV</button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <Card label="Output tax (sales)" value={fmtMoney(output)} />
        <Card label="Input tax (purchases)" value={fmtMoney(input)} />
        <Card label="Net payable" value={fmtMoney(output - input)} tone />
        <Card label={`Output tax ${year}`} value={fmtMoney(outputYear)} />
      </div>

      <Section title={`Monthly breakdown — ${year}`}>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
            <tr><th className="p-3">Month</th><th className="p-3 text-center">Invoices</th><th className="p-3 text-right">Taxable Value</th><th className="p-3 text-right">Output Tax</th><th className="p-3 text-right">Input Tax</th><th className="p-3 text-right">Net Payable</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {monthly.map((m) => (
              <tr key={m.m} className={m.out === 0 && m.inp === 0 ? "text-slate-400" : ""}>
                <td className="p-3 font-semibold">{m.m}</td>
                <td className="p-3 text-center">{m.count}</td>
                <td className="p-3 text-right">{fmtMoney(m.taxable)}</td>
                <td className="p-3 text-right">{fmtMoney(m.out)}</td>
                <td className="p-3 text-right">{fmtMoney(m.inp)}</td>
                <td className="p-3 text-right font-semibold">{fmtMoney(m.out - m.inp)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-slate-50 font-semibold">
            <tr><td className="p-3">Total {year}</td><td /><td /><td className="p-3 text-right">{fmtMoney(outputYear)}</td><td /><td className="p-3 text-right">{fmtMoney(outputAll)} all time</td></tr>
          </tfoot>
        </table>
      </Section>

      <Section title="By tax rate">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
            <tr><th className="p-3">Rate</th><th className="p-3 text-center">Invoices</th><th className="p-3 text-right">Taxable Value</th><th className="p-3 text-right">Tax</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {perRate.map((r) => (
              <tr key={r.rate}>
                <td className="p-3 font-semibold">{r.rate === 5 ? "PRA 5%" : `GST ${r.rate}%`}</td>
                <td className="p-3 text-center">{r.count}</td>
                <td className="p-3 text-right">{fmtMoney(r.taxable)}</td>
                <td className="p-3 text-right font-semibold">{fmtMoney(r.tax)}</td>
              </tr>
            ))}
            {perRate.length === 0 && <tr><td colSpan={4} className="p-8 text-center text-slate-400">No invoices in this period</td></tr>}
          </tbody>
        </table>
      </Section>

      <Section title="Tax per customer">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
            <tr><th className="p-3">Customer</th><th className="p-3 text-center">Invoices</th><th className="p-3 text-right">Taxable Value</th><th className="p-3 text-right">Tax Charged</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {perCustomer.map((c) => (
              <tr key={c.name}>
                <td className="p-3 font-semibold">{c.name}</td>
                <td className="p-3 text-center">{c.count}</td>
                <td className="p-3 text-right">{fmtMoney(c.taxable)}</td>
                <td className="p-3 text-right font-semibold">{fmtMoney(c.tax)}</td>
              </tr>
            ))}
            {perCustomer.length === 0 && <tr><td colSpan={4} className="p-8 text-center text-slate-400">No invoices in this period</td></tr>}
          </tbody>
        </table>
      </Section>

      <Section title="Tax per invoice">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
            <tr><th className="p-3">Date</th><th className="p-3">Invoice</th><th className="p-3">Customer</th><th className="p-3 text-right">Taxable Value</th><th className="p-3 text-center">Rate</th><th className="p-3 text-right">Tax</th><th className="p-3 text-right">Total</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {salesPeriod.map((r) => (
              <tr key={r.id}>
                <td className="p-3 text-xs">{fmtDate(r.date)}</td>
                <td className="p-3 font-semibold">{r.number}</td>
                <td className="p-3">{r.party}</td>
                <td className="p-3 text-right">{fmtMoney(r.taxable)}</td>
                <td className="p-3 text-center">{r.rate ? `${r.rate}%` : "-"}</td>
                <td className="p-3 text-right font-semibold">{fmtMoney(r.tax)}</td>
                <td className="p-3 text-right">{fmtMoney(r.total)}</td>
              </tr>
            ))}
            {salesPeriod.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-slate-400">No invoices in this period</td></tr>}
          </tbody>
        </table>
      </Section>

      <Section title="Input tax paid on purchases & expenses">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
            <tr><th className="p-3">Date</th><th className="p-3">Document</th><th className="p-3">Supplier / Vendor</th><th className="p-3 text-right">Taxable Value</th><th className="p-3 text-right">Tax Paid</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {purchPeriod.map((r) => (
              <tr key={r.id}>
                <td className="p-3 text-xs">{fmtDate(r.date)}</td>
                <td className="p-3 font-semibold">{r.number}</td>
                <td className="p-3">{r.party}</td>
                <td className="p-3 text-right">{fmtMoney(r.taxable)}</td>
                <td className="p-3 text-right font-semibold">{fmtMoney(r.tax)}</td>
              </tr>
            ))}
            {purchPeriod.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-slate-400">No purchase tax in this period</td></tr>}
          </tbody>
        </table>
      </Section>
    </div>
  );
}

function Card({ label, value, tone }: { label: string; value: string; tone?: boolean }) {
  return (
    <div className="min-w-0 overflow-hidden rounded-lg border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">{label}</span>
        <span className={`h-8 w-8 rounded flex items-center justify-center ${tone ? "bg-amber-50 text-amber-700" : "bg-blue-50 text-blue-700"}`}><Receipt className="h-4 w-4" /></span>
      </div>
      <div className="mt-3 whitespace-nowrap text-lg font-bold tabular-nums xl:text-xl">{value}</div>
    </div>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white overflow-hidden mb-8">
      <div className="p-4 border-b border-slate-200"><h3 className="font-semibold">{title}</h3></div>
      {children}
    </div>
  );
}
