import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowLeft, Boxes, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { fmtDate, fmtMoney } from "@/lib/accounting";
import { requireSession } from "@/lib/auth";
import { toast } from "sonner";

export const Route = createFileRoute("/grand-dada-minda/operations")({
  ssr: false,
  beforeLoad: requireSession,
  head: () => ({ meta: [
    { title: "Cash & Stock — Evertech Corporation" },
    { name: "description", content: "Owner-only view of cash transactions, inventory quantities, and purchase costs." },
    { property: "og:title", content: "Cash & Stock — Evertech Corporation" },
    { property: "og:description", content: "Owner view of operating cash and inventory purchases." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: OperationsPage,
});

type Item = { id: string; name: string; category: string; sku: string; quantity: number; unit: string; supplier_id: string | null; notes: string };
type Purchase = { id: string; item_id: string; supplier_id: string | null; supplier_bill_id: string | null; purchase_date: string; quantity: number; unit_cost: number; total_cost: number | null; description: string };
type Cash = { id: string; date: string; kind: string; category: string; description: string; amount: number; method: string; reference_no: string };
type Supplier = { id: string; name: string; company: string };
type Bill = { id: string; number: string };

function OperationsPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [cash, setCash] = useState<Cash[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [loading, setLoading] = useState(true);

  async function load() {
    const [itemResult, purchaseResult, cashResult, supplierResult, billResult] = await Promise.all([
      supabase.from("inventory_items").select("id,name,category,sku,quantity,unit,supplier_id,notes").order("name"),
      supabase.from("inventory_purchase_events").select("id,item_id,supplier_id,supplier_bill_id,purchase_date,quantity,unit_cost,total_cost,description").order("purchase_date", { ascending: false }),
      supabase.from("cash_transactions").select("id,date,kind,category,description,amount,method,reference_no").order("date", { ascending: false }),
      supabase.from("suppliers").select("id,name,company"),
      supabase.from("supplier_bills").select("id,number"),
    ]);
    if ([itemResult.error, purchaseResult.error, cashResult.error, supplierResult.error, billResult.error].some(Boolean)) toast.error("Could not load all cash and stock records.");
    setItems((itemResult.data ?? []) as Item[]);
    setPurchases((purchaseResult.data ?? []) as Purchase[]);
    setCash((cashResult.data ?? []) as Cash[]);
    setSuppliers((supplierResult.data ?? []) as Supplier[]);
    setBills((billResult.data ?? []) as Bill[]);
    setLoading(false);
  }
  useEffect(() => { void load(); }, []);

  const cashBalance = cash.reduce((sum, row) => sum + (row.kind === "receipt" ? Number(row.amount) : -Number(row.amount)), 0);
  const units = items.reduce((sum, item) => sum + Number(item.quantity), 0);
  const purchasesByItem = new Map<string, { units: number; cost: number }>();
  purchases.forEach((entry) => {
    const totals = purchasesByItem.get(entry.item_id) ?? { units: 0, cost: 0 };
    totals.units += Number(entry.quantity);
    totals.cost += Number(entry.total_cost ?? entry.quantity * entry.unit_cost);
    purchasesByItem.set(entry.item_id, totals);
  });
  const supplierById = new Map(suppliers.map((supplier) => [supplier.id, supplier.company || supplier.name]));
  const billById = new Map(bills.map((bill) => [bill.id, bill.number]));
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 text-slate-900 sm:px-6 lg:px-8"><div className="mx-auto max-w-7xl">
      <div className="mb-7 flex flex-wrap items-center justify-between gap-3"><div><Link to="/grand-dada-minda" className="mb-3 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-700"><ArrowLeft className="h-4 w-4" />Back to Admin</Link><h1 className="text-2xl font-bold">Cash &amp; Stock</h1><p className="mt-1 text-sm text-slate-500">Owner view · includes saved supplier purchase costs</p></div><Button variant="outline" onClick={() => void load()}>Refresh</Button></div>
      <div className="mb-6 grid gap-3 sm:grid-cols-3"><Metric icon={<Wallet className="h-4 w-4" />} label="Cash in hand" value={fmtMoney(cashBalance)} detail={`${cash.length} transactions`} /><Metric icon={<Boxes className="h-4 w-4" />} label="Stock items" value={items.length.toLocaleString()} detail={`${units.toLocaleString()} units available`} /><Metric icon={<Boxes className="h-4 w-4" />} label="Recorded purchases" value={fmtMoney(purchases.reduce((sum, event) => sum + Number(event.total_cost ?? event.quantity * event.unit_cost), 0))} detail={`${purchases.length} purchase lines`} /></div>
      <section className="mb-7 rounded-lg border border-slate-200 bg-white"><div className="border-b border-slate-200 px-5 py-4"><h2 className="font-semibold">Inventory and purchase cost</h2></div><div className="overflow-x-auto"><table className="w-full min-w-[760px] text-sm"><thead className="bg-slate-50 text-left text-xs uppercase text-slate-500"><tr><th className="p-3">Item</th><th className="p-3">Category</th><th className="p-3">SKU</th><th className="p-3">Supplier</th><th className="p-3 text-right">On hand</th><th className="p-3 text-right">Recorded purchase cost</th></tr></thead><tbody className="divide-y divide-slate-100">{items.map((item) => { const totals = purchasesByItem.get(item.id); const average = totals && totals.units > 0 ? totals.cost / totals.units : null; return <tr key={item.id}><td className="p-3 font-medium">{item.name}</td><td className="p-3">{item.category}</td><td className="p-3 text-xs">{item.sku || "—"}</td><td className="p-3">{supplierById.get(item.supplier_id ?? "") || "—"}</td><td className="p-3 text-right font-semibold">{Number(item.quantity).toLocaleString()} {item.unit}</td><td className="p-3 text-right">{average === null ? "—" : `${fmtMoney(average)} / ${item.unit}`}</td></tr>; })}{!items.length && !loading && <tr><td colSpan={6} className="p-8 text-center text-sm text-slate-500">No inventory recorded yet.</td></tr>}</tbody></table></div></section>
      <section className="mb-7 rounded-lg border border-slate-200 bg-white"><div className="border-b border-slate-200 px-5 py-4"><h2 className="font-semibold">Purchase history</h2></div><div className="overflow-x-auto"><table className="w-full min-w-[760px] text-sm"><thead className="bg-slate-50 text-left text-xs uppercase text-slate-500"><tr><th className="p-3">Date</th><th className="p-3">Product</th><th className="p-3">Supplier</th><th className="p-3">Bill</th><th className="p-3 text-right">Qty</th><th className="p-3 text-right">Unit cost</th><th className="p-3 text-right">Total cost</th></tr></thead><tbody className="divide-y divide-slate-100">{purchases.map((entry) => <tr key={entry.id}><td className="p-3 text-xs">{fmtDate(entry.purchase_date)}</td><td className="p-3">{items.find((item) => item.id === entry.item_id)?.name || entry.description}</td><td className="p-3">{supplierById.get(entry.supplier_id ?? "") || "—"}</td><td className="p-3">{billById.get(entry.supplier_bill_id ?? "") || "—"}</td><td className="p-3 text-right">{Number(entry.quantity).toLocaleString()}</td><td className="p-3 text-right">{fmtMoney(Number(entry.unit_cost))}</td><td className="p-3 text-right font-semibold">{fmtMoney(Number(entry.total_cost ?? entry.quantity * entry.unit_cost))}</td></tr>)}{!purchases.length && !loading && <tr><td colSpan={7} className="p-8 text-center text-sm text-slate-500">No purchase history recorded yet.</td></tr>}</tbody></table></div></section>
      <section className="rounded-lg border border-slate-200 bg-white"><div className="border-b border-slate-200 px-5 py-4"><h2 className="font-semibold">Cash in hand ledger</h2></div><div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm"><thead className="bg-slate-50 text-left text-xs uppercase text-slate-500"><tr><th className="p-3">Date</th><th className="p-3">Type</th><th className="p-3">Category</th><th className="p-3">Description</th><th className="p-3">Reference</th><th className="p-3 text-right">Amount</th></tr></thead><tbody className="divide-y divide-slate-100">{cash.map((row) => <tr key={row.id}><td className="p-3 text-xs">{fmtDate(row.date)}</td><td className="p-3 capitalize">{row.kind}</td><td className="p-3">{row.category}</td><td className="p-3">{row.description}</td><td className="p-3 text-xs">{row.reference_no || "—"}</td><td className="p-3 text-right font-semibold">{row.kind === "receipt" ? "+ " : "− "}{fmtMoney(Number(row.amount))}</td></tr>)}{!cash.length && !loading && <tr><td colSpan={6} className="p-8 text-center text-sm text-slate-500">No cash transactions recorded yet.</td></tr>}</tbody></table></div></section>
    </div></main>
  );
}

function Metric({ icon, label, value, detail }: { icon: React.ReactNode; label: string; value: string; detail: string }) {
  return <div className="rounded-lg border border-slate-200 bg-white p-4"><div className="flex items-center justify-between text-xs font-medium text-slate-500"><span>{label}</span><span className="text-blue-700">{icon}</span></div><p className="mt-2 break-words text-xl font-bold tabular-nums">{value}</p><p className="mt-1 text-xs text-slate-400">{detail}</p></div>;
}