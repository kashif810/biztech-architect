import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fmtDate, fmtMoney } from "@/lib/accounting";
import { Download, Percent } from "lucide-react";

export const Route = createFileRoute("/grand-dada-minda/accounting/wht")({ head: () => ({ meta: [{"title": "Withholding Tax Report \u2014 Evertech Corporation"}, {"name": "description", "content": "Private Evertech Corporation withholding tax report management."}, {"property": "og:title", "content": "Withholding Tax Report \u2014 Evertech Corporation"}, {"property": "og:description", "content": "Private Evertech Corporation withholding tax report management."}, {"property": "og:type", "content": "website"}, {"name": "twitter:card", "content": "summary"}, {"name": "robots", "content": "noindex"}] }), component: WhtPage });

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

type Row = {
  id: string; date: string; amount: number; wht_rate: number; wht_amount: number; wht_certificate_no: string;
  customer: string; invoiceNo: string; invoiceTotal: number;
};

function WhtPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState<number | "all">(now.getMonth());

  useEffect(() => {
    (async () => {
      const { data } = await (supabase as any)
        .from("payments")
        .select("id,date,amount,wht_rate,wht_amount,wht_certificate_no,customers(name,company),invoices(number,total,customer_snapshot)")
        .gt("wht_amount", 0)
        .order("date", { ascending: false });
      setRows(
        (data ?? []).map((p: any) => ({
          id: p.id,
          date: p.date,
          amount: Number(p.amount || 0),
          wht_rate: Number(p.wht_rate || 0),
          wht_amount: Number(p.wht_amount || 0),
          wht_certificate_no: p.wht_certificate_no || "",
          customer:
            p.customers?.company || p.customers?.name ||
            p.invoices?.customer_snapshot?.company || p.invoices?.customer_snapshot?.name || "-",
          invoiceNo: p.invoices?.number || "-",
          invoiceTotal: Number(p.invoices?.total || 0),
        })),
      );
    })();
  }, []);

  const years = useMemo(() => {
    const s = new Set<number>(rows.map((r) => new Date(r.date).getFullYear()));
    s.add(now.getFullYear());
    return [...s].sort((a, b) => b - a);
  }, [rows]);

  const overall = rows.reduce((s, r) => s + r.wht_amount, 0);
  const yearRows = rows.filter((r) => new Date(r.date).getFullYear() === year);
  const yearTotal = yearRows.reduce((s, r) => s + r.wht_amount, 0);
  const filtered = month === "all" ? yearRows : yearRows.filter((r) => new Date(r.date).getMonth() === month);
  const periodTotal = filtered.reduce((s, r) => s + r.wht_amount, 0);

  const monthly = MONTHS.map((m, i) => {
    const list = yearRows.filter((r) => new Date(r.date).getMonth() === i);
    return { m, count: list.length, wht: list.reduce((s, r) => s + r.wht_amount, 0), received: list.reduce((s, r) => s + r.amount, 0) };
  });

  const perCustomer = useMemo(() => {
    const map = new Map<string, { name: string; count: number; wht: number; received: number }>();
    filtered.forEach((r) => {
      const e = map.get(r.customer) ?? { name: r.customer, count: 0, wht: 0, received: 0 };
      e.count += 1; e.wht += r.wht_amount; e.received += r.amount;
      map.set(r.customer, e);
    });
    return [...map.values()].sort((a, b) => b.wht - a.wht);
  }, [filtered]);

  function exportCsv() {
    const head = ["Date", "Invoice", "Customer", "Invoice Total", "WHT %", "WHT Deducted", "Amount Received", "Certificate No."];
    const lines = filtered.map((r) => [r.date, r.invoiceNo, r.customer, r.invoiceTotal, r.wht_rate, r.wht_amount, r.amount, r.wht_certificate_no]);
    const csv = [head, ...lines].map((l) => l.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `wht-${year}${month === "all" ? "" : "-" + MONTHS[month]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="p-8 max-w-7xl">
      <div className="flex items-start justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold">Withholding Tax (WHT)</h1>
          <p className="text-sm text-slate-500 mt-1">Tax withheld by customers on payments — tracked separately from GST</p>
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
        <Card label="WHT this period" value={fmtMoney(periodTotal)} />
        <Card label={`WHT ${year}`} value={fmtMoney(yearTotal)} />
        <Card label="WHT all time" value={fmtMoney(overall)} tone />
        <Card label="Deductions logged" value={String(filtered.length)} />
      </div>

      <Section title={`Monthly breakdown — ${year}`}>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
            <tr><th className="p-3">Month</th><th className="p-3 text-center">Deductions</th><th className="p-3 text-right">Amount Received</th><th className="p-3 text-right">WHT Deducted</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {monthly.map((m) => (
              <tr key={m.m} className={m.wht === 0 ? "text-slate-400" : ""}>
                <td className="p-3 font-semibold">{m.m}</td>
                <td className="p-3 text-center">{m.count}</td>
                <td className="p-3 text-right">{fmtMoney(m.received)}</td>
                <td className="p-3 text-right font-semibold">{fmtMoney(m.wht)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="bg-slate-50 font-semibold">
            <tr><td className="p-3">Total {year}</td><td /><td /><td className="p-3 text-right">{fmtMoney(yearTotal)}</td></tr>
          </tfoot>
        </table>
      </Section>

      <Section title="WHT per customer">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
            <tr><th className="p-3">Customer</th><th className="p-3 text-center">Deductions</th><th className="p-3 text-right">Amount Received</th><th className="p-3 text-right">WHT Deducted</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {perCustomer.map((c) => (
              <tr key={c.name}>
                <td className="p-3 font-semibold">{c.name}</td>
                <td className="p-3 text-center">{c.count}</td>
                <td className="p-3 text-right">{fmtMoney(c.received)}</td>
                <td className="p-3 text-right font-semibold">{fmtMoney(c.wht)}</td>
              </tr>
            ))}
            {perCustomer.length === 0 && <tr><td colSpan={4} className="p-8 text-center text-slate-400">No WHT recorded for this period</td></tr>}
          </tbody>
        </table>
      </Section>

      <Section title="WHT per invoice">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
            <tr><th className="p-3">Date</th><th className="p-3">Invoice</th><th className="p-3">Customer</th><th className="p-3 text-right">Invoice Total</th><th className="p-3 text-center">WHT %</th><th className="p-3 text-right">WHT</th><th className="p-3 text-right">Received</th><th className="p-3">Certificate</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((r) => (
              <tr key={r.id}>
                <td className="p-3 text-xs">{fmtDate(r.date)}</td>
                <td className="p-3 font-semibold">{r.invoiceNo}</td>
                <td className="p-3">{r.customer}</td>
                <td className="p-3 text-right">{fmtMoney(r.invoiceTotal)}</td>
                <td className="p-3 text-center">{r.wht_rate ? `${r.wht_rate}%` : "-"}</td>
                <td className="p-3 text-right font-semibold">{fmtMoney(r.wht_amount)}</td>
                <td className="p-3 text-right text-emerald-700">{fmtMoney(r.amount)}</td>
                <td className="p-3 text-xs">{r.wht_certificate_no || "-"}</td>
              </tr>
            ))}
            {filtered.length === 0 && <tr><td colSpan={8} className="p-8 text-center text-slate-400">No WHT deductions in this period</td></tr>}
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
        <span className={`h-8 w-8 rounded flex items-center justify-center ${tone ? "bg-amber-50 text-amber-700" : "bg-blue-50 text-blue-700"}`}><Percent className="h-4 w-4" /></span>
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
