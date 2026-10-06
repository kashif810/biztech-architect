import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { fmtMoney } from "@/lib/accounting";
import { FileText, ClipboardList, Wallet, Receipt, TrendingUp, Users } from "lucide-react";

export const Route = createFileRoute("/grand-dada-minda/accounting/")({
  head: () => ({
    meta: [
      { title: "Accounting Dashboard — Evertech" },
      { name: "description", content: "Private Evertech accounting dashboard for invoices, payments, tax, and profit reporting." },
      { property: "og:title", content: "Accounting Dashboard — Evertech" },
      { property: "og:description", content: "Private Evertech accounting dashboard." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const [stats, setStats] = useState({
    invoicesTotal: 0, invoicesPaid: 0, invoicesBalance: 0, invoiceCount: 0,
    quoteCount: 0, customerCount: 0, supplierBalance: 0, billCount: 0,
    revenue: 0, expense: 0, profit: 0, margin: 0, expensePaid: 0,
    whtTotal: 0, whtYear: 0, whtMonth: 0,
    gstOutput: 0, gstInput: 0, gstYear: 0, gstMonth: 0,
  });
  const [recentInvoices, setRecentInvoices] = useState<any[]>([]);
  const [recentQuotes, setRecentQuotes] = useState<any[]>([]);

  useEffect(() => {
    (async () => {
      const [inv, quo, cust, bills, pays] = await Promise.all([
        (supabase as any).from("invoices").select("id,number,date,subtotal,tax_amount,total,paid_amount,balance,customer_snapshot,status").order("created_at", { ascending: false }),
        (supabase as any).from("quotations").select("id,number,date,total,status,customer_snapshot").order("created_at", { ascending: false }).limit(5),
        (supabase as any).from("customers").select("id", { count: "exact", head: true }),
        (supabase as any).from("supplier_bills").select("id,date,subtotal,tax_amount,total,balance,paid_amount"),
        (supabase as any).from("payments").select("date,wht_amount").gt("wht_amount", 0),
      ]);
      const invoices = inv.data ?? [];
      const supplierBills = bills.data ?? [];
      const whtRows = pays.data ?? [];
      const now = new Date();
      // Profit = net sales (excluding sales tax) − net purchase cost (excluding tax). WHT is tracked separately.
      const revenue = invoices.reduce((s: number, i: any) => s + Number(i.subtotal || 0), 0);
      const expense = supplierBills.reduce((s: number, b: any) => s + Number(b.subtotal || b.total || 0), 0);
      const profit = revenue - expense;
      const sumWht = (f: (d: Date) => boolean) => whtRows.filter((p: any) => f(new Date(p.date))).reduce((s: number, p: any) => s + Number(p.wht_amount || 0), 0);
      // GST / PRA: output tax charged on invoices, input tax paid on supplier bills
      const sumGst = (rows: any[], f: (d: Date) => boolean) => rows.filter((r) => f(new Date(r.date))).reduce((s, r) => s + Number(r.tax_amount || 0), 0);
      const thisYear = (d: Date) => d.getFullYear() === now.getFullYear();
      const thisMonth = (d: Date) => thisYear(d) && d.getMonth() === now.getMonth();
      setStats({
        invoicesTotal: invoices.reduce((s: number, i: any) => s + Number(i.total || 0), 0),
        invoicesPaid: invoices.reduce((s: number, i: any) => s + Number(i.paid_amount || 0), 0),
        invoicesBalance: invoices.reduce((s: number, i: any) => s + Number(i.balance || 0), 0),
        invoiceCount: invoices.length,
        quoteCount: (quo.data ?? []).length,
        customerCount: cust.count ?? 0,
        supplierBalance: supplierBills.reduce((s: number, b: any) => s + Number(b.balance || 0), 0),
        billCount: supplierBills.length,
        revenue,
        expense,
        profit,
        margin: revenue > 0 ? (profit / revenue) * 100 : 0,
        expensePaid: supplierBills.reduce((s: number, b: any) => s + Number(b.paid_amount || 0), 0),
        whtTotal: sumWht(() => true),
        whtYear: sumWht((d) => d.getFullYear() === now.getFullYear()),
        whtMonth: sumWht((d) => d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth()),
        gstOutput: sumGst(invoices, () => true),
        gstInput: sumGst(supplierBills, () => true),
        gstYear: sumGst(invoices, thisYear),
        gstMonth: sumGst(invoices, thisMonth),
      });
      setRecentInvoices(invoices.slice(0, 5));
      setRecentQuotes(quo.data ?? []);
    })();
  }, []);


  return (
    <div className="w-full max-w-7xl p-5 lg:p-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold">Dashboard</h1>
          <p className="text-sm text-slate-500 mt-1">Overview of quotations, invoices and payments</p>
        </div>
        <div className="flex gap-3">
          <Link to="/grand-dada-minda/accounting/quotations" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md border border-slate-300 bg-white text-sm font-semibold hover:border-blue-500">
            <ClipboardList className="h-4 w-4" /> New Quote
          </Link>
          <Link to="/grand-dada-minda/accounting/invoices" className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700">
            <FileText className="h-4 w-4" /> New Invoice
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        <Stat icon={<TrendingUp className="h-4 w-4" />} label="Invoiced (all)" value={fmtMoney(stats.invoicesTotal)} tone="blue" />
        <Stat icon={<Wallet className="h-4 w-4" />} label="Cash Collected" value={fmtMoney(stats.invoicesPaid)} tone="green" />
        <Stat icon={<FileText className="h-4 w-4" />} label="Outstanding" value={fmtMoney(stats.invoicesBalance)} tone="amber" />
        <Stat icon={<Receipt className="h-4 w-4" />} label="Owed to Suppliers" value={fmtMoney(stats.supplierBalance)} tone="red" />
      </div>

      <div className="rounded-lg border border-slate-200 bg-white p-5 mb-8">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-semibold">Profit &amp; Loss (all time)</h3>
          <Link to="/grand-dada-minda/accounting/ledgers" className="text-xs text-blue-600 hover:underline">Ledgers →</Link>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
          <PL label="Sales (excl. tax)" value={fmtMoney(stats.revenue)} />
          <PL label="Purchase cost (excl. tax)" value={fmtMoney(stats.expense)} />
          <PL label="Gross Profit" value={fmtMoney(stats.profit)} tone={stats.profit >= 0 ? "green" : "red"} />
          <PL label="WHT deducted by customers" value={`− ${fmtMoney(stats.whtTotal)}`} />
          <PL label="Net Profit (after WHT)" value={fmtMoney(stats.profit - stats.whtTotal)} tone={stats.profit - stats.whtTotal >= 0 ? "green" : "red"} />
          <PL label="Net Margin" value={`${stats.revenue > 0 ? (((stats.profit - stats.whtTotal) / stats.revenue) * 100).toFixed(1) : "0.0"}%`} tone={stats.profit - stats.whtTotal >= 0 ? "green" : "red"} />
        </div>
      </div>

      <div className="grid xl:grid-cols-2 gap-6 mb-8">
        <div className="min-w-0 rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 className="font-semibold">Withholding Tax (WHT)</h3>
            <Link to="/grand-dada-minda/accounting/wht" className="text-xs text-blue-600 hover:underline">WHT report →</Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <PL label="This month" value={fmtMoney(stats.whtMonth)} />
            <PL label="This year" value={fmtMoney(stats.whtYear)} />
            <PL label="All time" value={fmtMoney(stats.whtTotal)} />
          </div>
        </div>
        <div className="min-w-0 rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <h3 className="font-semibold">Sales Tax (GST / PRA)</h3>
            <div className="flex gap-4">
              <Link to="/grand-dada-minda/accounting/gst" className="text-xs text-blue-600 hover:underline">GST report →</Link>
              <Link to="/grand-dada-minda/accounting/monthly" className="text-xs text-blue-600 hover:underline">Monthly →</Link>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <PL label="Output tax (this month)" value={fmtMoney(stats.gstMonth)} />
            <PL label="Output tax (this year)" value={fmtMoney(stats.gstYear)} />
            <PL label="Net payable (all time)" value={fmtMoney(stats.gstOutput - stats.gstInput)} tone={stats.gstOutput - stats.gstInput >= 0 ? "red" : "green"} />
          </div>
        </div>
      </div>


      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        <MiniStat label="Invoices" value={stats.invoiceCount} to="/grand-dada-minda/accounting/invoices" />
        <MiniStat label="Quotations" value={stats.quoteCount} to="/grand-dada-minda/accounting/quotations" />
        <MiniStat label="Customers" value={stats.customerCount} to="/grand-dada-minda/accounting/customers" />
        <MiniStat label="Supplier Bills" value={stats.billCount} to="/grand-dada-minda/accounting/bills" />
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <Panel title="Recent Invoices" href="/grand-dada-minda/accounting/invoices">
          {recentInvoices.length === 0 && <Empty>No invoices yet</Empty>}
          {recentInvoices.map((i) => (
            <Row key={i.id} left={i.number} sub={i.customer_snapshot?.company || i.customer_snapshot?.name || "-"} right={fmtMoney(Number(i.total))} tag={i.status} />
          ))}
        </Panel>
        <Panel title="Recent Quotations" href="/grand-dada-minda/accounting/quotations">
          {recentQuotes.length === 0 && <Empty>No quotations yet</Empty>}
          {recentQuotes.map((q) => (
            <Row key={q.id} left={q.number} sub={q.customer_snapshot?.company || q.customer_snapshot?.name || "-"} right={fmtMoney(Number(q.total))} tag={q.status} />
          ))}
        </Panel>
      </div>
    </div>
  );
}

function Stat({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: string; tone: "blue" | "green" | "amber" | "red" }) {
  const tones = { blue: "bg-blue-50 text-blue-700", green: "bg-emerald-50 text-emerald-700", amber: "bg-amber-50 text-amber-700", red: "bg-rose-50 text-rose-700" };
  return (
    <div className="min-w-0 overflow-hidden rounded-lg border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-slate-500 uppercase tracking-wider">{label}</span>
        <span className={`h-8 w-8 rounded flex items-center justify-center ${tones[tone]}`}>{icon}</span>
      </div>
      <div className="mt-3 whitespace-nowrap text-lg font-bold tabular-nums xl:text-xl">{value}</div>
    </div>
  );
}

function PL({ label, value, tone }: { label: string; value: string; tone?: "green" | "red" }) {
  const color = tone === "green" ? "text-emerald-700" : tone === "red" ? "text-rose-700" : "text-slate-900";
  return (
    <div className="min-w-0 overflow-hidden rounded-md bg-slate-50 border border-slate-200 p-4">
      <div className="text-xs text-slate-500">{label}</div>
      <div className={`mt-1 whitespace-nowrap text-base font-bold tabular-nums xl:text-lg ${color}`}>{value}</div>
    </div>
  );
}

function MiniStat({ label, value, to }: { label: string; value: number; to: string }) {
  return (
    <Link to={to} className="rounded-lg border border-slate-200 bg-white p-4 hover:border-blue-500 transition">
      <div className="text-xs text-slate-500">{label}</div>
      <div className="text-xl font-semibold mt-1">{value}</div>
    </Link>
  );
}

function Panel({ title, href, children }: { title: string; href: string; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <div className="p-4 border-b border-slate-200 flex items-center justify-between">
        <h3 className="font-semibold">{title}</h3>
        <Link to={href} className="text-xs text-blue-600 hover:underline">View all →</Link>
      </div>
      <div className="divide-y divide-slate-100">{children}</div>
    </div>
  );
}

function Row({ left, sub, right, tag }: { left: string; sub: string; right: string; tag?: string }) {
  return (
    <div className="p-4 flex items-center justify-between gap-4">
      <div className="min-w-0">
        <div className="text-sm font-semibold">{left}</div>
        <div className="truncate text-xs text-slate-500">{sub}</div>
      </div>
      <div className="shrink-0 text-right">
        <div className="text-sm font-semibold tabular-nums">{right}</div>
        {tag && <div className="text-[10px] uppercase tracking-wider text-slate-500 mt-0.5">{tag}</div>}
      </div>
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <div className="p-8 text-center text-sm text-slate-400">{children}</div>;
}