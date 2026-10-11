import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Plus, Save, ArrowLeft, Download, Pencil, Trash2, Search, FileText } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { CURRENCIES, TAX_OPTIONS, fmtMoney, fmtDate, type Item } from "@/lib/accounting";
import { purchaseOrderTotals, purchaseOrderError } from "@/lib/purchase-order";
import { createDocumentPdf } from "@/lib/document-pdf";
import logo from "@/assets/evertech-logo.png";

export const Route = createFileRoute("/grand-dada-minda/accounting/purchase-orders")({
  head: () => ({ meta: [{ title: "Supplier Purchase Orders — Evertech Corporation" }, { name: "description", content: "Manage Evertech supplier purchase orders and delivery details." }, { property: "og:title", content: "Supplier Purchase Orders — Evertech Corporation" }, { property: "og:description", content: "Private supplier ordering and purchasing documents." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: PurchaseOrders,
});

type Order = { id?: string; number?: string; supplier_id: string; supplier_snapshot: Record<string, string>; related_invoice_id: string | null; date: string; expected_delivery: string | null; delivery_address: string; currency: string; status: string; items: Item[]; terms: string; notes: string; subtotal?: number; tax_amount?: number; total?: number };
const newItem = (): Item => ({ description: "", detail: "", quantity: 1, unit_price: 0, amount: 0, sort_order: 0, tax_rate: 0 });
const newOrder = (): Order => ({ supplier_id: "", supplier_snapshot: {}, related_invoice_id: null, date: new Date().toISOString().slice(0, 10), expected_delivery: null, delivery_address: "", currency: "PKR", status: "draft", items: [newItem()], terms: "", notes: "" });
const fieldClass = "w-full rounded-md border border-input bg-background px-3 py-2 text-sm text-foreground";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return <label className="grid gap-1.5 text-sm font-medium">{label}{children}</label>;
}

function PurchaseOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>({});
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const db = supabase as any;
  async function load() {
    try {
      const results = await Promise.all([db.from("purchase_orders").select("*").order("created_at", { ascending: false }), db.from("suppliers").select("*").order("company"), db.from("invoices").select("id,number,customer_snapshot").order("date", { ascending: false }), db.from("accounting_settings").select("*").eq("id", 1).single()]);
      const failed = results.find(r => r.error);
      if (failed) throw failed.error;
      setOrders(results[0].data || []); setSuppliers(results[1].data || []); setInvoices(results[2].data || []); setSettings(results[3].data || {});
    } catch (error) { toast.error(error instanceof Error ? error.message : "Could not load purchase orders."); }
    finally { setLoading(false); }
  }
  useEffect(() => { void load(); }, []);
  const totals = purchaseOrderTotals(order?.items || []);
  function update(key: keyof Order, value: unknown) { setOrder(current => current ? { ...current, [key]: value } : current); }
  function updateItem(index: number, key: keyof Item, value: string | number) {
    if (!order) return;
    update("items", order.items.map((item, i) => i === index ? { ...item, [key]: value } : item));
  }
  async function save() {
    if (!order) return;
    const errorMessage = purchaseOrderError(order.supplier_id, order.items);
    if (errorMessage) return toast.error(errorMessage);
    setBusy(true);
    try {
      const { id, number, ...rest } = order;
      const payload = { ...rest, ...totals, tax_rate: 0, items: order.items.map((item, index) => ({ ...item, sort_order: index, amount: +(item.quantity * item.unit_price).toFixed(2) })) };
      const request = id ? db.from("purchase_orders").update(payload).eq("id", id) : db.from("purchase_orders").insert(payload);
      const { data, error } = await request.select().single();
      if (error) throw error;
      setOrder(data); await load(); toast.success("Purchase order saved");
    } catch (error: any) { toast.error(error.message || "Could not save purchase order."); }
    finally { setBusy(false); }
  }
  async function download(saved: Order) {
    if (!saved.number) return toast.error("Save the order before downloading.");
    setBusy(true);
    try {
      const response = await fetch(logo);
      if (!response.ok) throw new Error("Could not load company logo.");
      const blob = await response.blob();
      const data = await new Promise<string>((resolve, reject) => { const reader = new FileReader(); reader.onload = () => resolve(String(reader.result)); reader.onerror = reject; reader.readAsDataURL(blob); });
      const { pdf, filename } = createDocumentPdf({ kind: "purchase-order", settings, doc: { ...saved, ...purchaseOrderTotals(saved.items), number: saved.number, tax_rate: 0, customer_snapshot: saved.supplier_snapshot, expected_delivery: saved.expected_delivery || undefined }, items: saved.items.map(item => ({ ...item, amount: +(item.quantity * item.unit_price).toFixed(2) })), images: { logo: { data, ratio: 1 } } });
      pdf.save(filename);
    } catch (error: any) { toast.error(error.message || "Could not create PDF."); }
    finally { setBusy(false); }
  }
  async function remove(saved: Order) {
    if (!saved.id || !window.confirm(`Delete ${saved.number}?`)) return;
    const { error } = await db.from("purchase_orders").delete().eq("id", saved.id);
    if (error) return toast.error(error.message);
    await load(); toast.success("Purchase order deleted");
  }
  const visible = orders.filter(o => (!status || o.status === status) && `${o.number} ${o.supplier_snapshot.company} ${o.supplier_snapshot.name}`.toLowerCase().includes(search.toLowerCase()));
  if (order) return <div className="mx-auto max-w-6xl p-5 lg:p-8 space-y-7">
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex items-center gap-3"><Button variant="ghost" size="icon" aria-label="Back to purchase orders" onClick={() => setOrder(null)}><ArrowLeft /></Button><div><h1 className="text-2xl font-bold">{order.number || "New purchase order"}</h1><p className="text-sm text-muted-foreground">{order.supplier_snapshot.company || "Supplier order"}</p></div></div>
      <div className="flex gap-2"><Button variant="outline" disabled={busy || !order.id} onClick={() => { const saved = orders.find(o => o.id === order.id); if (saved) void download(saved); }}><Download />Download saved PDF</Button><Button disabled={busy} onClick={save}><Save />{busy ? "Please wait…" : "Save order"}</Button></div>
    </header>
    <section className="grid gap-5 border-b border-border pb-7 md:grid-cols-2 lg:grid-cols-3">
      <Field label="Supplier"><select aria-label="Supplier" className={fieldClass} value={order.supplier_id} onChange={e => { const supplier = suppliers.find(s => s.id === e.target.value); update("supplier_id", e.target.value); if (supplier) update("supplier_snapshot", supplier); }}><option value="">Select supplier</option>{suppliers.map(s => <option key={s.id} value={s.id}>{s.company || s.name}</option>)}</select></Field>
      <Field label="Order date"><input className={fieldClass} type="date" value={order.date} onChange={e => update("date", e.target.value)} /></Field>
      <Field label="Expected delivery"><input className={fieldClass} type="date" value={order.expected_delivery || ""} onChange={e => update("expected_delivery", e.target.value || null)} /></Field>
      <Field label="Status"><select className={fieldClass} value={order.status} onChange={e => update("status", e.target.value)}>{["draft", "issued", "received", "cancelled"].map(s => <option key={s} value={s}>{s[0].toUpperCase() + s.slice(1)}</option>)}</select></Field>
      <Field label="Currency"><select className={fieldClass} value={order.currency} onChange={e => update("currency", e.target.value)}>{CURRENCIES.map(c => <option key={c.code} value={c.code}>{c.label}</option>)}</select></Field>
      <Field label="Related customer invoice (optional)"><select className={fieldClass} value={order.related_invoice_id || ""} onChange={e => update("related_invoice_id", e.target.value || null)}><option value="">None</option>{invoices.map(i => <option key={i.id} value={i.id}>{i.number} — {i.customer_snapshot.company || i.customer_snapshot.name}</option>)}</select></Field>
      <div className="md:col-span-2 lg:col-span-3"><Field label="Delivery address"><textarea className={fieldClass} rows={2} value={order.delivery_address} onChange={e => update("delivery_address", e.target.value)} /></Field></div>
    </section>
    <section className="space-y-4"><h2 className="text-lg font-semibold">Items</h2>
      {order.items.map((item, index) => <div key={index} className="grid grid-cols-2 gap-3 rounded-md border border-border p-4 lg:grid-cols-12">
        <div className="col-span-2 lg:col-span-4"><Field label={`Item ${index + 1}`}><input aria-label={`Item ${index + 1}`} className={fieldClass} value={item.description} onChange={e => updateItem(index, "description", e.target.value)} /></Field><textarea aria-label={`Item ${index + 1} details`} placeholder="Specifications" className={`${fieldClass} mt-2`} rows={2} value={item.detail} onChange={e => updateItem(index, "detail", e.target.value)} /></div>
        <div className="lg:col-span-2"><Field label="Quantity"><input aria-label={`Quantity ${index + 1}`} className={fieldClass} type="number" min="0.01" step="any" value={item.quantity || ""} onChange={e => updateItem(index, "quantity", Number(e.target.value))} /></Field></div>
        <div className="lg:col-span-2"><Field label="Unit price"><input aria-label={`Unit price ${index + 1}`} className={fieldClass} type="number" min="0" step="any" value={item.unit_price || ""} onChange={e => updateItem(index, "unit_price", Number(e.target.value))} /></Field></div>
        <div className="lg:col-span-2"><Field label="Tax"><select aria-label={`Tax ${index + 1}`} className={fieldClass} value={item.tax_rate ?? 0} onChange={e => updateItem(index, "tax_rate", Number(e.target.value))}><option value={0}>No tax</option>{TAX_OPTIONS.map(t => <option key={t.rate} value={t.rate}>{t.label}</option>)}</select></Field></div>
        <div className="flex items-start justify-between gap-2 lg:col-span-2"><div className="min-w-0"><p className="text-sm font-medium">Amount</p><p className="mt-3 break-words text-sm font-semibold">{fmtMoney(item.quantity * item.unit_price, order.currency)}</p></div><Button variant="ghost" size="icon" aria-label={`Remove item ${index + 1}`} onClick={() => update("items", order.items.filter((_, i) => i !== index))}><Trash2 /></Button></div>
      </div>)}
      <Button variant="outline" onClick={() => update("items", [...order.items, newItem()])}><Plus />Add item</Button>
    </section>
    <section className="grid gap-6 border-t border-border pt-6 md:grid-cols-2"><div className="space-y-5"><Field label="Payment & delivery terms"><textarea className={fieldClass} rows={4} value={order.terms} onChange={e => update("terms", e.target.value)} /></Field><Field label="Notes"><textarea className={fieldClass} rows={2} value={order.notes} onChange={e => update("notes", e.target.value)} /></Field></div><dl className="space-y-3 md:justify-self-end w-full max-w-sm"><div className="flex justify-between gap-4"><dt>Subtotal</dt><dd>{fmtMoney(totals.subtotal, order.currency)}</dd></div><div className="flex justify-between gap-4"><dt>GST / PRA</dt><dd>{fmtMoney(totals.tax_amount, order.currency)}</dd></div><div className="flex justify-between gap-4 border-t border-border pt-3 text-lg font-bold"><dt>Total</dt><dd className="break-all">{fmtMoney(totals.total, order.currency)}</dd></div></dl></section>
  </div>;
  return <div className="p-5 lg:p-8 space-y-6">
    <header className="flex flex-wrap justify-between items-center gap-4"><div><h1 className="text-2xl font-bold">Purchase Orders</h1><p className="text-sm text-muted-foreground mt-1">Supplier orders</p></div><Button onClick={() => setOrder(newOrder())}><Plus />New purchase order</Button></header>
    <div className="flex flex-wrap gap-3"><div className="relative flex-1 min-w-48"><Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" /><input aria-label="Search purchase orders" className={`${fieldClass} pl-9`} placeholder="Search number or supplier" value={search} onChange={e => setSearch(e.target.value)} /></div><select aria-label="Filter status" className={`${fieldClass} w-auto`} value={status} onChange={e => setStatus(e.target.value)}><option value="">All statuses</option>{["draft", "issued", "received", "cancelled"].map(s => <option key={s}>{s}</option>)}</select></div>
    {loading ? <p className="py-12 text-muted-foreground">Loading…</p> : !visible.length ? <div className="py-16 text-center text-muted-foreground"><FileText className="mx-auto mb-4 h-9 w-9" /><p>No purchase orders</p></div> : <div className="overflow-x-auto border border-border rounded-md"><table className="w-full text-sm"><thead className="bg-muted text-muted-foreground"><tr>{["Order", "Supplier", "Date", "Delivery", "Status", "Total", ""].map(h => <th key={h} className="px-4 py-3 text-left font-medium">{h}</th>)}</tr></thead><tbody>{visible.map(o => <tr key={o.id} className="border-t border-border"><td className="px-4 py-3 font-semibold whitespace-nowrap">{o.number}</td><td className="px-4 py-3">{o.supplier_snapshot.company || o.supplier_snapshot.name}</td><td className="px-4 py-3 whitespace-nowrap">{fmtDate(o.date)}</td><td className="px-4 py-3 whitespace-nowrap">{fmtDate(o.expected_delivery)}</td><td className="px-4 py-3 capitalize">{o.status}</td><td className="px-4 py-3 whitespace-nowrap font-medium">{fmtMoney(Number(o.total), o.currency)}</td><td className="px-4 py-3"><div className="flex gap-1"><Button variant="ghost" size="icon" aria-label={`Edit ${o.number}`} onClick={() => setOrder(o)}><Pencil /></Button><Button variant="ghost" size="icon" disabled={busy} aria-label={`Download ${o.number}`} onClick={() => download(o)}><Download /></Button><Button variant="ghost" size="icon" aria-label={`Delete ${o.number}`} onClick={() => remove(o)}><Trash2 /></Button></div></td></tr>)}</tbody></table></div>}
  </div>;
}