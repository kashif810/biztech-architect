import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fmtDate, fmtMoney } from "@/lib/accounting";
import { CalendarDays } from "lucide-react";

export const Route = createFileRoute("/grand-dada-minda/accounting/monthly")({ head: () => ({ meta: [{"title": "Monthly Overview \u2014 Evertech Corporation"}, {"name": "description", "content": "Private Evertech Corporation monthly overview management."}, {"property": "og:title", "content": "Monthly Overview \u2014 Evertech Corporation"}, {"property": "og:description", "content": "Private Evertech Corporation monthly overview management."}, {"property": "og:type", "content": "website"}, {"name": "twitter:card", "content": "summary"}, {"name": "robots", "content": "noindex"}] }), component: MonthlyPage });

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ym = (d: string) => (d || "").slice(0, 7);

function MonthlyPage() {
  const now = new Date();
  const [period, setPeriod] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`);
  const [customerId, setCustomerId] = useState("all");
  const [supplierId, setSupplierId] = useState("all");
  const [d, setD] = useState<any>({ customers: [], suppliers: [], invoices: [], payments: [], bills: [], spays: [], expenses: [] });

  useEffect(() => {
    (async () => {
      const [customers, suppliers, invoices, payments, bills, spays, expenses] = await Promise.all([
        (supabase as any).from("customers").select("id,name,company"),
        (supabase as any).from("suppliers").select("id,name,company"),
        (supabase as any).from("invoices").select("id,number,date,subtotal,tax_amount,total,paid_amount,balance,wht_amount,customer_id,customer_snapshot"),
        (supabase as any).from("payments").select("id,date,amount,wht_amount,method,reference_no,customer_id,invoice_id,invoices(number,date)"),
        (supabase as any).from("supplier_bills").select("id,number,date,subtotal,tax_amount,total,paid_amount,balance,supplier_id,supplier_snapshot"),
        (supabase as any).from("supplier_payments").select("id,date,amount,method,reference_no,supplier_id,bill_id,supplier_bills(number,date)"),
        (supabase as any).from("expenses").select("id,date,category,vendor,amount,tax_amount"),
      ]);
      setD({
        customers: customers.data ?? [], suppliers: suppliers.data ?? [],
        invoices: invoices.data ?? [], payments: payments.data ?? [],
        bills: bills.data ?? [], spays: spays.data ?? [], expenses: expenses.data ?? [],
      });
    })();
  }, []);

  const cName = (id: string | null, snap?: any) => {
    const c = d.customers.find((x: any) => x.id === id);
    return c ? c.company || c.name : snap?.company || snap?.name || "Unassigned";
  };
  const sName = (id: string | null, snap?: any) => {
    const s = d.suppliers.find((x: any) => x.id === id);
    return s ? s.company || s.name : snap?.company || snap?.name || "Unassigned";
  };

  const custOk = (id: string | null) => customerId === "all" || id === customerId;
  const supOk = (id: string | null) => supplierId === "all" || id === supplierId;

  const inv = d.invoices.filter((i: any) => ym(i.date) === period && custOk(i.customer_id));
  const pay = d.payments.filter((p: any) => ym(p.date) === period && custOk(p.customer_id));
  const bil = d.bills.filter((b: any) => ym(b.date) === period && supOk(b.supplier_id));
  const spay = d.spays.filter((p: any) => ym(p.date) === period && supOk(p.supplier_id));
  const exp = d.expenses.filter((e: any) => ym(e.date) === period);

  const sales = inv.reduce((s: number, i: any) => s + Number(i.total || 0), 0);
  const salesNet = inv.reduce((s: number, i: any) => s + Number(i.subtotal || 0), 0);
  const gstOut = inv.reduce((s: number, i: any) => s + Number(i.tax_amount || 0), 0);
  const received = pay.reduce((s: number, p: any) => s + Number(p.amount || 0), 0);
  const wht = pay.reduce((s: number, p: any) => s + Number(p.wht_amount || 0), 0);
  const purchases = bil.reduce((s: number, b: any) => s + Number(b.total || 0), 0);
  const purchasesNet = bil.reduce((s: number, b: any) => s + Number(b.subtotal || b.total || 0), 0);
  const gstIn = bil.reduce((s: number, b: any) => s + Number(b.tax_amount || 0), 0) + exp.reduce((s: number, e: any) => s + Number(e.tax_amount || 0), 0);
  const paidOut = spay.reduce((s: number, p: any) => s + Number(p.amount || 0), 0);
  const expenseTotal = exp.reduce((s: number, e: any) => s + Number(e.amount || 0), 0);
  const grossProfit = salesNet - purchasesNet - expenseTotal;
  const netProfit = grossProfit - wht;

  const custOutstanding = d.invoices.filter((i: any) => custOk(i.customer_id)).reduce((s: number, i: any) => s + Number(i.balance || 0), 0);
  const supOutstanding = d.bills.filter((b: any) => supOk(b.supplier_id)).reduce((s: number, b: any) => s + Number(b.balance || 0), 0);

  /** Customer rows for the selected month: sales booked, cash received, WHT, GST, and all-time outstanding. */
  const custRows = useMemo(() => {
    const map = new Map<string, any>();
    const get = (name: string) => {
      if (!map.has(name)) map.set(name, { name, sales: 0, gst: 0, received: 0, wht: 0, outstanding: 0 });
      return map.get(name);
    };
    inv.forEach((i: any) => {
      const r = get(cName(i.customer_id, i.customer_snapshot));
      r.sales += Number(i.total || 0); r.gst += Number(i.tax_amount || 0);
    });
    pay.forEach((p: any) => {
      const src = d.invoices.find((i: any) => i.id === p.invoice_id);
      const r = get(cName(p.customer_id, src?.customer_snapshot));
      r.received += Number(p.amount || 0); r.wht += Number(p.wht_amount || 0);
    });
    d.invoices.filter((i: any) => custOk(i.customer_id)).forEach((i: any) => {
      const name = cName(i.customer_id, i.customer_snapshot);
      if (map.has(name)) map.get(name).outstanding += Number(i.balance || 0);
    });
    return [...map.values()].sort((a, b) => b.sales - a.sales);
  }, [d, period, customerId]);

  const supRows = useMemo(() => {
    const map = new Map<string, any>();
    const get = (name: string) => {
      if (!map.has(name)) map.set(name, { name, purchases: 0, gst: 0, paid: 0, outstanding: 0 });
      return map.get(name);
    };
    bil.forEach((b: any) => {
      const r = get(sName(b.supplier_id, b.supplier_snapshot));
      r.purchases += Number(b.total || 0); r.gst += Number(b.tax_amount || 0);
    });
    spay.forEach((p: any) => {
      const src = d.bills.find((b: any) => b.id === p.bill_id);
      const r = get(sName(p.supplier_id, src?.supplier_snapshot));
      r.paid += Number(p.amount || 0);
    });
    d.bills.filter((b: any) => supOk(b.supplier_id)).forEach((b: any) => {
      const name = sName(b.supplier_id, b.supplier_snapshot);
      if (map.has(name)) map.get(name).outstanding += Number(b.balance || 0);
    });
    return [...map.values()].sort((a, b) => b.purchases - a.purchases);
  }, [d, period, supplierId]);

  /** 12-month trend for the selected year, respecting the party filters. */
  const year = Number(period.slice(0, 4));
  const trend = MONTHS.map((m, i) => {
    const key = `${year}-${String(i + 1).padStart(2, "0")}`;
    const mi = d.invoices.filter((x: any) => ym(x.date) === key && custOk(x.customer_id));
    const mp = d.payments.filter((x: any) => ym(x.date) === key && custOk(x.customer_id));
    const mb = d.bills.filter((x: any) => ym(x.date) === key && supOk(x.supplier_id));
    const ms = d.spays.filter((x: any) => ym(x.date) === key && supOk(x.supplier_id));
    const me = d.expenses.filter((x: any) => ym(x.date) === key);
    const sNet = mi.reduce((s: number, x: any) => s + Number(x.subtotal || 0), 0);
    const pNet = mb.reduce((s: number, x: any) => s + Number(x.subtotal || x.total || 0), 0);
    const eTot = me.reduce((s: number, x: any) => s + Number(x.amount || 0), 0);
    const w = mp.reduce((s: number, x: any) => s + Number(x.wht_amount || 0), 0);
    return {
      key, m,
      sales: mi.reduce((s: number, x: any) => s + Number(x.total || 0), 0),
      received: mp.reduce((s: number, x: any) => s + Number(x.amount || 0), 0),
      purchases: mb.reduce((s: number, x: any) => s + Number(x.total || 0), 0),
      paid: ms.reduce((s: number, x: any) => s + Number(x.amount || 0), 0),
      gst: mi.reduce((s: number, x: any) => s + Number(x.tax_amount || 0), 0),
      wht: w,
      profit: sNet - pNet - eTot - w,
    };
  });

  const label = `${MONTHS[Number(period.slice(5, 7)) - 1]} ${year}`;

  return (
    <div className="p-8 max-w-7xl">
      <div className="flex items-start justify-between mb-6 gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold">Monthly Business Overview</h1>
          <p className="text-sm text-slate-500 mt-1">What we sold, purchased, collected and paid in {label}</p>
        </div>
        <div className="flex items-end gap-2">
          <input type="month" value={period} onChange={(e) => setPeriod(e.target.value)} className="px-3 py-2 rounded-md border border-slate-300 text-sm bg-white" />
          <select value={customerId} onChange={(e) => setCustomerId(e.target.value)} className="px-3 py-2 rounded-md border border-slate-300 text-sm bg-white">
            <option value="all">All customers</option>
            {d.customers.map((c: any) => <option key={c.id} value={c.id}>{c.company || c.name}</option>)}
          </select>
          <select value={supplierId} onChange={(e) => setSupplierId(e.target.value)} className="px-3 py-2 rounded-md border border-slate-300 text-sm bg-white">
            <option value="all">All suppliers</option>
            {d.suppliers.map((s: any) => <option key={s.id} value={s.id}>{s.company || s.name}</option>)}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Card label="Total Sales" value={fmtMoney(sales)} />
        <Card label="Payments Received" value={fmtMoney(received)} tone="green" />
        <Card label="Total Purchases" value={fmtMoney(purchases)} />
        <Card label="Supplier Payments Made" value={fmtMoney(paidOut)} tone="red" />
      </div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <Card label="GST charged (output)" value={fmtMoney(gstOut)} />
        <Card label="WHT deducted" value={fmtMoney(wht)} tone="amber" />
        <Card label="Profit after WHT" value={fmtMoney(netProfit)} tone={netProfit >= 0 ? "green" : "red"} />
        <Card label="Expenses" value={fmtMoney(expenseTotal)} />
      </div>

      <Section title={`How ${label} adds up`}>
        <table className="w-full text-sm">
          <tbody className="divide-y divide-slate-100">
            <Line k="Sales excluding tax" v={fmtMoney(salesNet)} />
            <Line k="Purchase cost excluding tax" v={`− ${fmtMoney(purchasesNet)}`} />
            <Line k="Expenses" v={`− ${fmtMoney(expenseTotal)}`} />
            <Line k="Gross profit" v={fmtMoney(grossProfit)} bold />
            <Line k="WHT deducted by customers" v={`− ${fmtMoney(wht)}`} />
            <Line k="Profit after WHT" v={fmtMoney(netProfit)} bold />
            <Line k="GST output − input" v={`${fmtMoney(gstOut)} − ${fmtMoney(gstIn)} = ${fmtMoney(gstOut - gstIn)}`} />
            <Line k="Customer outstanding (all time)" v={fmtMoney(custOutstanding)} />
            <Line k="Supplier outstanding (all time)" v={fmtMoney(supOutstanding)} />
          </tbody>
        </table>
      </Section>

      <Section title={`Customer-wise — ${label}`}>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
            <tr><th className="p-3">Customer</th><th className="p-3 text-right">Sales</th><th className="p-3 text-right">GST</th><th className="p-3 text-right">Received</th><th className="p-3 text-right">WHT</th><th className="p-3 text-right">Outstanding</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {custRows.map((r: any) => (
              <tr key={r.name}>
                <td className="p-3 font-semibold">{r.name}</td>
                <td className="p-3 text-right">{fmtMoney(r.sales)}</td>
                <td className="p-3 text-right">{fmtMoney(r.gst)}</td>
                <td className="p-3 text-right text-emerald-700">{fmtMoney(r.received)}</td>
                <td className="p-3 text-right text-amber-700">{r.wht ? fmtMoney(r.wht) : "-"}</td>
                <td className={`p-3 text-right font-semibold ${r.outstanding > 0 ? "text-rose-700" : "text-slate-500"}`}>{fmtMoney(r.outstanding)}</td>
              </tr>
            ))}
            {custRows.length === 0 && <tr><td colSpan={6} className="p-8 text-center text-slate-400">No customer activity in {label}</td></tr>}
          </tbody>
        </table>
      </Section>

      <Section title={`Supplier-wise — ${label}`}>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
            <tr><th className="p-3">Supplier</th><th className="p-3 text-right">Purchases</th><th className="p-3 text-right">GST</th><th className="p-3 text-right">Paid</th><th className="p-3 text-right">Payable</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {supRows.map((r: any) => (
              <tr key={r.name}>
                <td className="p-3 font-semibold">{r.name}</td>
                <td className="p-3 text-right">{fmtMoney(r.purchases)}</td>
                <td className="p-3 text-right">{fmtMoney(r.gst)}</td>
                <td className="p-3 text-right text-emerald-700">{fmtMoney(r.paid)}</td>
                <td className={`p-3 text-right font-semibold ${r.outstanding > 0 ? "text-rose-700" : "text-slate-500"}`}>{fmtMoney(r.outstanding)}</td>
              </tr>
            ))}
            {supRows.length === 0 && <tr><td colSpan={5} className="p-8 text-center text-slate-400">No supplier activity in {label}</td></tr>}
          </tbody>
        </table>
      </Section>

      <Section title={`Payments received in ${label} (linked to their original invoice)`}>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
            <tr><th className="p-3">Payment date</th><th className="p-3">Invoice</th><th className="p-3">Invoice month</th><th className="p-3">Customer</th><th className="p-3">Method</th><th className="p-3 text-right">WHT</th><th className="p-3 text-right">Received</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {pay.map((p: any) => {
              const src = d.invoices.find((i: any) => i.id === p.invoice_id);
              const invDate = p.invoices?.date || src?.date;
              return (
                <tr key={p.id}>
                  <td className="p-3 text-xs">{fmtDate(p.date)}</td>
                  <td className="p-3 font-semibold">{p.invoices?.number || "-"}</td>
                  <td className="p-3 text-xs">{invDate ? `${MONTHS[new Date(invDate).getMonth()]} ${new Date(invDate).getFullYear()}` : "-"}</td>
                  <td className="p-3">{cName(p.customer_id, src?.customer_snapshot)}</td>
                  <td className="p-3 text-xs uppercase tracking-wider">{p.method}</td>
                  <td className="p-3 text-right text-amber-700">{Number(p.wht_amount || 0) ? fmtMoney(Number(p.wht_amount)) : "-"}</td>
                  <td className="p-3 text-right font-semibold text-emerald-700">{fmtMoney(Number(p.amount || 0))}</td>
                </tr>
              );
            })}
            {pay.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-slate-400">No payments received in {label}</td></tr>}
          </tbody>
        </table>
      </Section>

      <Section title={`Month-by-month — ${year}`}>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
            <tr><th className="p-3">Month</th><th className="p-3 text-right">Sales</th><th className="p-3 text-right">Received</th><th className="p-3 text-right">Purchases</th><th className="p-3 text-right">Paid out</th><th className="p-3 text-right">GST</th><th className="p-3 text-right">WHT</th><th className="p-3 text-right">Profit</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {trend.map((t) => (
              <tr key={t.key} className={`${t.key === period ? "bg-blue-50" : ""} ${t.sales === 0 && t.purchases === 0 && t.received === 0 ? "text-slate-400" : ""} cursor-pointer hover:bg-slate-50`} onClick={() => setPeriod(t.key)}>
                <td className="p-3 font-semibold">{t.m}</td>
                <td className="p-3 text-right">{fmtMoney(t.sales)}</td>
                <td className="p-3 text-right">{fmtMoney(t.received)}</td>
                <td className="p-3 text-right">{fmtMoney(t.purchases)}</td>
                <td className="p-3 text-right">{fmtMoney(t.paid)}</td>
                <td className="p-3 text-right">{fmtMoney(t.gst)}</td>
                <td className="p-3 text-right">{fmtMoney(t.wht)}</td>
                <td className="p-3 text-right font-semibold">{fmtMoney(t.profit)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Section>
    </div>
  );
}

function Line({ k, v, bold }: { k: string; v: string; bold?: boolean }) {
  return (
    <tr className={bold ? "font-bold bg-slate-50" : ""}>
      <td className="p-3">{k}</td>
      <td className="p-3 text-right">{v}</td>
    </tr>
  );
}

function Card({ label, value, tone }: { label: string; value: string; tone?: "green" | "red" | "amber" }) {
  const tones = { green: "bg-emerald-50 text-emerald-700", red: "bg-rose-50 text-rose-700", amber: "bg-amber-50 text-amber-700" };
  return (
    <div className="min-w-0 overflow-hidden rounded-lg border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">{label}</span>
        <span className={`h-8 w-8 rounded flex items-center justify-center ${tone ? tones[tone] : "bg-blue-50 text-blue-700"}`}><CalendarDays className="h-4 w-4" /></span>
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
