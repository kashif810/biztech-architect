import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Plus, Trash2, Printer, Eye, X, Pencil, Download, MessageCircle, CheckCircle2, FileText, FileSignature } from "lucide-react";
import { Fld, Modal } from "./grand-dada-minda.accounting.customers";
import { computeTotals, emptyCustomer, fmtDate, fmtMoney, nextDocNumber, addDays, TAX_PRESETS, TAX_OPTIONS, CURRENCIES, taxLabel, itemTaxRate, itemTax, waLink, docMessage, type Item, type CustomerSnapshot } from "@/lib/accounting";
import { QuotationPrint, InvoicePrint } from "@/components/accounting/DocumentPrint";

export const Route = createFileRoute("/grand-dada-minda/accounting/quotations")({ component: QuotationsPage });

type Q = { id: string; number: string; currency?: string; date: string; valid_until: string | null; status: string; subtotal: number; tax_rate: number; tax_amount: number; total: number; notes: string; terms: string; customer_id: string | null; customer_snapshot: CustomerSnapshot };

function QuotationsPage() {
  const [rows, setRows] = useState<Q[]>([]);
  const [editing, setEditing] = useState<"new" | Q | null>(null);
  const [viewing, setViewing] = useState<Q | null>(null);
  const [proforma, setProforma] = useState<Q | null>(null);

  async function load() {
    const { data } = await (supabase as any).from("quotations").select("*").order("created_at", { ascending: false });
    setRows((data ?? []) as Q[]);
  }
  useEffect(() => { load(); }, []);

  async function del(id: string) {
    if (!confirm("Delete quotation?")) return;
    const { error } = await (supabase as any).from("quotations").delete().eq("id", id);
    if (error) return toast.error(error.message);
    load();
  }

  async function approve(r: Q) {
    const { error } = await (supabase as any).from("quotations").update({ status: "approved" }).eq("id", r.id);
    if (error) return toast.error(error.message);
    toast.success(`Quotation ${r.number} approved — you can now create its invoice`);
    load();
  }

  async function createInvoice(r: Q) {
    try {
      const { data: existing } = await (supabase as any).from("invoices").select("id,number").eq("quotation_id", r.id).maybeSingle();
      if (existing) return toast.error(`Invoice ${existing.number} already exists for this quotation`);
      const { data: settings } = await (supabase as any).from("accounting_settings").select("default_credit_days").eq("id", 1).single();
      const { data: its } = await (supabase as any).from("quotation_items").select("*").eq("quotation_id", r.id).order("sort_order");
      const invNumber = await nextDocNumber("invoice");
      const dueDate = addDays(r.date, Number(settings?.default_credit_days || 30));
      const { data: inv, error } = await (supabase as any).from("invoices").insert({
        number: invNumber, customer_id: r.customer_id, customer_snapshot: r.customer_snapshot, quotation_id: r.id, currency: r.currency || "PKR",
        date: r.date, due_date: dueDate, status: "unpaid",
        subtotal: r.subtotal, tax_rate: r.tax_rate, tax_amount: r.tax_amount, total: r.total, balance: r.total,
        notes: r.notes, terms: r.terms,
      }).select().single();
      if (error) throw error;
      if (its?.length) {
        await (supabase as any).from("invoice_items").insert(its.map((it: any, idx: number) => ({
          invoice_id: inv.id, description: it.description, detail: it.detail, quantity: it.quantity,
          unit_price: it.unit_price, amount: it.amount, tax_rate: it.tax_rate, tax_amount: it.tax_amount, sort_order: idx,
        })));
      }
      await (supabase as any).from("quotations").update({ status: "invoiced" }).eq("id", r.id);
      toast.success(`Invoice ${invNumber} created`);
      load();
    } catch (e: any) { toast.error(e.message); }
  }

  return (
    <div className="p-8 max-w-7xl">
      <div className="flex items-center justify-between mb-6">
        <div><h1 className="text-2xl font-bold">Quotations</h1><p className="text-sm text-slate-500 mt-1">{rows.length} total</p></div>
        <button onClick={() => setEditing("new")} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-blue-600 text-white text-sm font-semibold"><Plus className="h-4 w-4"/>New Quotation</button>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs uppercase tracking-wider text-slate-500">
            <tr><th className="p-3">Number</th><th className="p-3">Customer</th><th className="p-3">Date</th><th className="p-3">Valid Until</th><th className="p-3 text-right">Total</th><th className="p-3">Status</th><th className="p-3 w-48"></th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {rows.map((r) => (
              <tr key={r.id}>
                <td className="p-3 font-semibold">{r.number}</td>
                <td className="p-3">{r.customer_snapshot?.company || r.customer_snapshot?.name || "-"}</td>
                <td className="p-3 text-xs">{fmtDate(r.date)}</td>
                <td className="p-3 text-xs">{r.valid_until ? fmtDate(r.valid_until) : "-"}</td>
                <td className="p-3 text-right font-semibold">{fmtMoney(Number(r.total), r.currency || "PKR")}</td>
                <td className="p-3"><span className={`text-[10px] uppercase tracking-wider px-2 py-1 rounded ${r.status === "invoiced" ? "bg-emerald-50 text-emerald-700" : r.status === "approved" ? "bg-blue-50 text-blue-700" : "bg-slate-100 text-slate-600"}`}>{r.status}</span></td>
                <td className="p-3 text-right whitespace-nowrap">
                  {r.status !== "approved" && r.status !== "invoiced" && (
                    <button onClick={() => approve(r)} className="p-2 text-slate-500 hover:text-blue-600" title="Approve quotation"><CheckCircle2 className="h-4 w-4"/></button>
                  )}
                  {r.status === "approved" && (
                    <button onClick={() => createInvoice(r)} className="p-2 text-emerald-600 hover:text-emerald-700" title="Create invoice from approved quotation"><FileText className="h-4 w-4"/></button>
                  )}
                  <button onClick={() => setProforma(r)} className="p-2 text-slate-500 hover:text-blue-600" title="Pro Forma invoice (advance)"><FileSignature className="h-4 w-4"/></button>
                  <button onClick={() => setViewing(r)} className="p-2 text-slate-500 hover:text-blue-600" title="View / Print"><Eye className="h-4 w-4"/></button>
                  <button onClick={() => setEditing(r)} className="p-2 text-slate-500 hover:text-blue-600" title="Edit"><Pencil className="h-4 w-4"/></button>
                  <button onClick={() => del(r.id)} className="p-2 text-slate-500 hover:text-red-600"><Trash2 className="h-4 w-4"/></button>
                </td>
              </tr>
            ))}
            {rows.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-slate-400">No quotations yet</td></tr>}
          </tbody>
        </table>
      </div>

      {editing && <QuoteEditor existing={editing === "new" ? null : editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(); }} />}
      {viewing && <PrintModal doc={viewing} kind="quotation" onClose={() => setViewing(null)} onEdit={() => { setEditing(viewing); setViewing(null); }} />}
      {proforma && <PrintModal doc={proforma} kind="quotation" proforma onClose={() => setProforma(null)} />}
    </div>
  );
}

function QuoteEditor({ existing, onClose, onSaved }: { existing: Q | null; onClose: () => void; onSaved: () => void }) {
  const [customers, setCustomers] = useState<any[]>([]);
  const [settings, setSettings] = useState<any>(null);
  const [customerId, setCustomerId] = useState<string>(existing?.customer_id ?? "");
  const [snap, setSnap] = useState<CustomerSnapshot>(existing?.customer_snapshot ?? emptyCustomer());
  const [date, setDate] = useState(existing?.date ?? new Date().toISOString().slice(0, 10));
  const [validUntil, setValidUntil] = useState<string>(existing?.valid_until ?? (() => { const d = new Date(); d.setDate(d.getDate() + 7); return d.toISOString().slice(0, 10); })());
  const [taxRate, setTaxRate] = useState<number>(existing?.tax_rate ?? 0);
  const [currency, setCurrency] = useState<string>(existing?.currency ?? "PKR");
  const [notes, setNotes] = useState(existing?.notes ?? "");
  const [terms, setTerms] = useState(existing?.terms ?? "");
  const [items, setItems] = useState<Item[]>([{ description: "", detail: "", quantity: 1, unit_price: 0, amount: 0, sort_order: 0 }]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    (async () => {
      const [c, s] = await Promise.all([
        (supabase as any).from("customers").select("*").order("company").order("name"),
        (supabase as any).from("accounting_settings").select("*").eq("id", 1).single(),
      ]);
      setCustomers(c.data ?? []);
      setSettings(s.data);
      if (s.data && !existing) { setTerms(s.data.quotation_terms || ""); }
      if (existing) {
        const { data: its } = await (supabase as any).from("quotation_items").select("*").eq("quotation_id", existing.id).order("sort_order");
        if (its && its.length) setItems(its.map((it: any, i: number) => ({ id: it.id, description: it.description || "", detail: it.detail || "", quantity: Number(it.quantity), unit_price: Number(it.unit_price), amount: Number(it.amount), tax_rate: it.tax_rate === null || it.tax_rate === undefined ? null : Number(it.tax_rate), sort_order: i })));
      }
    })();
  }, [existing]);

  useEffect(() => {
    if (!customerId || existing) return;
    const c = customers.find((x) => x.id === customerId);
    if (c) setSnap({ name: c.name, company: c.company, address: c.address, city: c.city, country: c.country, ntn: c.ntn, strn: c.strn, email: c.email, phone: c.phone });
  }, [customerId, customers, existing]);

  const totals = useMemo(() => computeTotals(items, taxRate), [items, taxRate]);

  function updItem(i: number, patch: Partial<Item>) {
    setItems((prev) => prev.map((it, idx) => {
      if (idx !== i) return it;
      const next = { ...it, ...patch };
      next.amount = +(Number(next.quantity || 0) * Number(next.unit_price || 0)).toFixed(2);
      return next;
    }));
  }

  async function save() {
    if (!snap.name && !snap.company) return toast.error("Add customer info");
    if (items.length === 0 || items.every((i) => !i.description)) return toast.error("Add at least one item");
    setSaving(true);
    try {
      const cleanItems = items.filter((it) => it.description.trim());
      let q: any;
      if (existing) {
        const { data, error } = await (supabase as any).from("quotations").update({
          customer_id: customerId || null, customer_snapshot: snap, date, valid_until: validUntil, currency,
          subtotal: totals.subtotal, tax_rate: taxRate, tax_amount: totals.tax_amount, total: totals.total, notes, terms,
        }).eq("id", existing.id).select().single();
        if (error) throw error;
        q = data;
        await (supabase as any).from("quotation_items").delete().eq("quotation_id", existing.id);
        if (cleanItems.length) await (supabase as any).from("quotation_items").insert(cleanItems.map((it, idx) => ({ quotation_id: existing.id, description: it.description, detail: it.detail, quantity: it.quantity, unit_price: it.unit_price, amount: it.amount, tax_rate: itemTaxRate(it, taxRate), tax_amount: itemTax(it, taxRate), sort_order: idx })));

        // Sync linked invoice if it exists and is still unpaid
        const { data: linked } = await (supabase as any).from("invoices").select("id,paid_amount").eq("quotation_id", existing.id).maybeSingle();
        if (linked && Number(linked.paid_amount || 0) === 0) {
          await (supabase as any).from("invoices").update({
            customer_id: customerId || null, customer_snapshot: snap, currency,
            subtotal: totals.subtotal, tax_rate: taxRate, tax_amount: totals.tax_amount, total: totals.total, balance: totals.total,
          }).eq("id", linked.id);
          await (supabase as any).from("invoice_items").delete().eq("invoice_id", linked.id);
          if (cleanItems.length) await (supabase as any).from("invoice_items").insert(cleanItems.map((it, idx) => ({ invoice_id: linked.id, description: it.description, detail: it.detail, quantity: it.quantity, unit_price: it.unit_price, amount: it.amount, tax_rate: itemTaxRate(it, taxRate), tax_amount: itemTax(it, taxRate), sort_order: idx })));
        }
        toast.success(`Quotation ${q.number} updated`);
      } else {
        const number = await nextDocNumber("quotation");
        const { data, error } = await (supabase as any).from("quotations").insert({
          number, customer_id: customerId || null, customer_snapshot: snap, date, valid_until: validUntil, currency,
          subtotal: totals.subtotal, tax_rate: taxRate, tax_amount: totals.tax_amount, total: totals.total, notes, terms,
        }).select().single();
        if (error) throw error;
        q = data;
        if (cleanItems.length) await (supabase as any).from("quotation_items").insert(cleanItems.map((it, idx) => ({ quotation_id: q.id, description: it.description, detail: it.detail, quantity: it.quantity, unit_price: it.unit_price, amount: it.amount, tax_rate: itemTaxRate(it, taxRate), tax_amount: itemTax(it, taxRate), sort_order: idx })));

        toast.success(`Quotation ${number} saved — approve it to create the invoice`);
      }
      onSaved();
    } catch (e: any) { toast.error(e.message); }
    finally { setSaving(false); }
  }

  return (
    <Modal title={existing ? `Edit Quotation · ${existing.number}` : "New Quotation"} onClose={onClose}>
      <ItemForm
        customers={customers} customerId={customerId} setCustomerId={setCustomerId}
        snap={snap} setSnap={setSnap} date={date} setDate={setDate}
        secondDateLabel="Valid Until" secondDate={validUntil} setSecondDate={setValidUntil}
        taxRate={taxRate} setTaxRate={setTaxRate} currency={currency} setCurrency={setCurrency}
        items={items} setItems={setItems} updItem={updItem}
        totals={totals} notes={notes} setNotes={setNotes} terms={terms} setTerms={setTerms}
      />
      <div className="flex items-center justify-between gap-2 mt-6">
        {!existing ? (
          <span className="text-xs text-slate-500">Invoices are created only after the quotation is approved.</span>
        ) : <span className="text-xs text-slate-500">Editing will sync the linked invoice if it hasn't been paid yet.</span>}
        <div className="flex gap-2">
        <button onClick={onClose} className="px-4 py-2 rounded-md border border-slate-300 text-sm">Cancel</button>
        <button onClick={save} disabled={saving} className="px-5 py-2 rounded-md bg-blue-600 text-white text-sm font-semibold disabled:opacity-60">{saving ? "Saving…" : (existing ? "Update" : "Save Quotation")}</button>
        </div>
      </div>
    </Modal>
  );
}

// Shared editor form (also used by invoice editor)
export function ItemForm(p: {
  customers: any[]; customerId: string; setCustomerId: (v: string) => void;
  snap: CustomerSnapshot; setSnap: (v: CustomerSnapshot) => void;
  date: string; setDate: (v: string) => void;
  secondDateLabel: string; secondDate: string; setSecondDate: (v: string) => void;
  taxRate: number; setTaxRate: (v: number) => void;
  currency?: string; setCurrency?: (v: string) => void;
  items: Item[]; setItems: (v: Item[]) => void; updItem: (i: number, patch: Partial<Item>) => void;
  totals: { subtotal: number; tax_amount: number; total: number };
  notes: string; setNotes: (v: string) => void;
  terms: string; setTerms: (v: string) => void;
  extra?: React.ReactNode;
}) {
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-3 gap-4">
        <div className="col-span-3">
          <label className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Customer</label>
          <select value={p.customerId} onChange={(e) => p.setCustomerId(e.target.value)} className="mt-1 w-full px-3 py-2 rounded-md border border-slate-300 text-sm">
            <option value="">— Select or enter manually below —</option>
            {p.customers.map((c) => <option key={c.id} value={c.id}>{c.company || c.name} {c.company && c.name ? `(${c.name})` : ""}</option>)}
          </select>
        </div>
        <Fld label="Bill To Name" value={p.snap.name} onChange={(v) => p.setSnap({ ...p.snap, name: v })} />
        <Fld label="Company" value={p.snap.company} onChange={(v) => p.setSnap({ ...p.snap, company: v })} />
        <Fld label="Phone" value={p.snap.phone} onChange={(v) => p.setSnap({ ...p.snap, phone: v })} />
        <Fld label="Address" value={p.snap.address} onChange={(v) => p.setSnap({ ...p.snap, address: v })} className="col-span-2" />
        <Fld label="City" value={p.snap.city} onChange={(v) => p.setSnap({ ...p.snap, city: v })} />
        <Fld label="NTN" value={p.snap.ntn} onChange={(v) => p.setSnap({ ...p.snap, ntn: v })} />
        <Fld label="STRN" value={p.snap.strn} onChange={(v) => p.setSnap({ ...p.snap, strn: v })} />
        <Fld label="Country" value={p.snap.country} onChange={(v) => p.setSnap({ ...p.snap, country: v })} />
      </div>

      <div className="grid grid-cols-5 gap-4 pt-4 border-t border-slate-200">
        <Fld label="Date" type="date" value={p.date} onChange={p.setDate} />
        <Fld label={p.secondDateLabel} type="date" value={p.secondDate} onChange={p.setSecondDate} />
        <div>
          <label className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Tax ({taxLabel(p.taxRate)})</label>
          <div className="mt-1 flex gap-1">
            <select
              value={TAX_PRESETS.includes(p.taxRate) ? String(p.taxRate) : "custom"}
              onChange={(e) => { if (e.target.value !== "custom") p.setTaxRate(Number(e.target.value)); }}
              className="flex-1 px-2 py-2 rounded-md border border-slate-300 text-sm"
            >
              {TAX_OPTIONS.map((o) => <option key={o.rate} value={o.rate}>{o.label}</option>)}
              <option value="custom">Custom…</option>
            </select>
            <input
              type="number"
              value={p.taxRate}
              onChange={(e) => p.setTaxRate(Number(e.target.value))}
              className="w-16 px-2 py-2 rounded-md border border-slate-300 text-sm"
              title="Custom tax rate"
            />
          </div>
        </div>
        {p.setCurrency && (
          <div>
            <label className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Currency</label>
            <select value={p.currency ?? "PKR"} onChange={(e) => p.setCurrency!(e.target.value)} className="mt-1 w-full px-2 py-2 rounded-md border border-slate-300 text-sm">
              {CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
            </select>
          </div>
        )}
        {p.extra}
      </div>

      <div className="pt-4 border-t border-slate-200">
        <div className="flex items-center justify-between mb-2">
          <div className="text-sm font-semibold">Line Items</div>
          <button type="button" onClick={() => p.setItems([...p.items, { description: "", detail: "", quantity: 1, unit_price: 0, amount: 0, tax_rate: null, sort_order: p.items.length }])} className="text-xs text-blue-600 hover:underline flex items-center gap-1"><Plus className="h-3 w-3"/>Add row</button>
        </div>
        <div className="space-y-2">
          {p.items.map((it, i) => (
            <div key={i} className="grid grid-cols-12 gap-2 items-start bg-slate-50 p-3 rounded">
              <div className="col-span-5">
                <input placeholder="Item name" value={it.description} onChange={(e) => p.updItem(i, { description: e.target.value })} className="w-full px-2 py-1.5 rounded border border-slate-300 text-sm" />
                <textarea placeholder="Specs / detail (optional)" value={it.detail} onChange={(e) => p.updItem(i, { detail: e.target.value })} rows={2} className="mt-1 w-full px-2 py-1.5 rounded border border-slate-300 text-xs" />
              </div>
              <input type="number" placeholder="Qty" value={it.quantity === 0 ? "" : it.quantity} onChange={(e) => p.updItem(i, { quantity: Number(e.target.value) })} className="col-span-1 px-2 py-1.5 rounded border border-slate-300 text-sm" />
              <input type="number" placeholder="Unit price" value={it.unit_price === 0 ? "" : it.unit_price} onChange={(e) => p.updItem(i, { unit_price: Number(e.target.value) })} className="col-span-2 px-2 py-1.5 rounded border border-slate-300 text-sm" />
              <div className="col-span-1">
                <select
                  value={it.tax_rate === null || it.tax_rate === undefined ? "doc" : String(it.tax_rate)}
                  onChange={(e) => p.updItem(i, { tax_rate: e.target.value === "doc" ? null : Number(e.target.value) })}
                  className="w-full px-1 py-1.5 rounded border border-slate-300 text-xs"
                  title="Tax for this line item"
                >
                  <option value="doc">Default ({p.taxRate}%)</option>
                  {TAX_PRESETS.map((r) => <option key={r} value={r}>{r}%</option>)}
                </select>
                <div className="text-[10px] text-slate-500 mt-1 text-center">{fmtMoney(itemTax(it, p.taxRate), p.currency ?? "PKR")}</div>
              </div>
              <div className="col-span-2 text-right py-1.5 text-sm font-semibold">{fmtMoney(it.amount, p.currency ?? "PKR")}</div>
              <button type="button" onClick={() => p.setItems(p.items.filter((_, idx) => idx !== i))} className="col-span-1 text-slate-400 hover:text-red-600 flex justify-center py-1.5"><Trash2 className="h-4 w-4"/></button>
            </div>
          ))}
        </div>
        <div className="mt-4 flex justify-end">
          <div className="w-72 text-sm space-y-1">
            <div className="flex justify-between"><span>Subtotal</span><span className="font-semibold">{fmtMoney(p.totals.subtotal, p.currency ?? "PKR")}</span></div>
            <div className="flex justify-between"><span>Tax</span><span className="font-semibold">{fmtMoney(p.totals.tax_amount, p.currency ?? "PKR")}</span></div>
            <div className="flex justify-between pt-2 border-t border-slate-300"><span className="font-bold">Total</span><span className="font-bold">{fmtMoney(p.totals.total, p.currency ?? "PKR")}</span></div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 pt-4 border-t border-slate-200">
        <div>
          <label className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Notes (customer-facing)</label>
          <textarea value={p.notes} onChange={(e) => p.setNotes(e.target.value)} rows={2} className="mt-1 w-full px-3 py-2 rounded-md border border-slate-300 text-sm" />
        </div>
        <div>
          <label className="text-[11px] uppercase tracking-wider text-slate-500 font-semibold">Terms / Footer</label>
          <textarea value={p.terms} onChange={(e) => p.setTerms(e.target.value)} rows={5} className="mt-1 w-full px-3 py-2 rounded-md border border-slate-300 text-sm font-mono text-[11px]" />
        </div>
      </div>
    </div>
  );
}

export function PrintModal({ doc, kind, onClose, onEdit, proforma = false }: { doc: any; kind: "quotation" | "invoice"; onClose: () => void; onEdit?: () => void; proforma?: boolean }) {
  const [items, setItems] = useState<any[]>([]);
  const [letterhead, setLetterhead] = useState(false);
  const [settings, setSettings] = useState<any>(null);
  const [downloading, setDownloading] = useState(false);
  const [readyFile, setReadyFile] = useState<File | null>(null);

  useEffect(() => {
    (async () => {
      const table = kind === "quotation" ? "quotation_items" : "invoice_items";
      const fk = kind === "quotation" ? "quotation_id" : "invoice_id";
      const [it, s] = await Promise.all([
        (supabase as any).from(table).select("*").eq(fk, doc.id).order("sort_order"),
        (supabase as any).from("accounting_settings").select("*").eq("id", 1).single(),
      ]);
      setItems(it.data ?? []);
      setSettings(s.data);
    })();
  }, [doc.id, kind]);

  async function buildPdf() {
    const container = document.getElementById("print-doc-node");
    const node = (container?.querySelector(".a4-sheet") as HTMLElement | null) ?? container;
    if (!node) throw new Error("Nothing to export");
    const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
      import("html2canvas-pro"),
      import("jspdf"),
    ]);
    const el = node as HTMLElement;
    // Make sure the stamp / signature / letterhead images are fully loaded before capture,
    // otherwise they render blank in the exported PDF.
    await Promise.all(
      Array.from(el.querySelectorAll("img")).map(
        (img) =>
          new Promise<void>((resolve) => {
            if (img.complete && img.naturalWidth > 0) return resolve();
            const done = () => resolve();
            img.addEventListener("load", done, { once: true });
            img.addEventListener("error", done, { once: true });
            setTimeout(done, 5000);
          }),
      ),
    );
    const prevTransform = el.style.transform;
    el.style.transform = "none"; // capture at full A4 size even when previewed scaled on mobile
    let canvas: HTMLCanvasElement;
    let blockEdges: number[] = [];
    let cssHeight = 0;
    try {
      canvas = await html2canvas(el, { scale: 3, backgroundColor: "#ffffff", width: 794, windowWidth: 794, useCORS: true, allowTaint: false, imageTimeout: 0 });
      const top = el.getBoundingClientRect().top;
      cssHeight = el.getBoundingClientRect().height;
      blockEdges = Array.from(el.querySelectorAll<HTMLElement>(".pdf-block")).map(
        (b) => b.getBoundingClientRect().bottom - top,
      );
    } finally {
      el.style.transform = prevTransform;
    }
    const pdf = new jsPDF({ unit: "pt", format: "a4", compress: true });
    // Ask compatible viewers (including mobile share previews) to show the whole A4 page on open.
    pdf.setDisplayMode("fullpage", "single", "UseNone");
    const pw = pdf.internal.pageSize.getWidth();
    const ph = pdf.internal.pageSize.getHeight();
    // Page height expressed in the same CSS pixels as the on-screen A4 sheet
    const pageCss = (ph * 794) / pw;
    const total = cssHeight || (canvas.height * 794) / canvas.width;
    // Cut pages at whole-block boundaries so nothing is sliced in half
    const cuts: number[] = [0];
    let start = 0;
    let guard = 0;
    while (total - start > pageCss + 1 && guard++ < 50) {
      const limit = start + pageCss;
      const fits = blockEdges.filter((e) => e > start + 40 && e <= limit);
      const next = fits.length ? Math.max(...fits) : limit;
      cuts.push(next);
      start = next;
    }
    const ratio = canvas.height / total; // device px per CSS px
    for (let i = 0; i < cuts.length; i++) {
      const from = Math.round(cuts[i] * ratio);
      const to = Math.round((i + 1 < cuts.length ? cuts[i + 1] : total) * ratio);
      const sliceH = Math.max(1, to - from);
      const slice = document.createElement("canvas");
      slice.width = canvas.width;
      slice.height = sliceH;
      const ctx = slice.getContext("2d")!;
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, slice.width, slice.height);
      ctx.drawImage(canvas, 0, from, canvas.width, sliceH, 0, 0, canvas.width, sliceH);
      if (i > 0) pdf.addPage();
      pdf.addImage(slice.toDataURL("image/png"), "PNG", 0, 0, pw, (sliceH * pw) / canvas.width, undefined, "FAST");
    }
    const filename = `${proforma ? "ProForma" : kind === "quotation" ? "Quotation" : "Invoice"}-${String(doc.number).replace(/\//g, "-")}.pdf`;
    return { pdf, filename };
  }

  async function downloadPdf() {
    setDownloading(true);
    try {
      const { pdf, filename } = await buildPdf();
      pdf.save(filename);
    } catch (e: any) {
      toast.error(e?.message || "Could not generate PDF");
    } finally { setDownloading(false); }
  }

  function sendWhatsApp() {
    const phone = doc.customer_snapshot?.phone || "";
    if (!phone) return toast.error("This customer has no phone number — add one to send on WhatsApp");
    const msg = docMessage(kind, doc, items, settings?.company_name || "EverTech Corporation");
    window.open(waLink(phone, msg), "_blank");
  }

  const label = kind === "quotation" ? "Quotation" : "Invoice";

  /** Shares an already-built file inside the current click gesture. */
  function shareFile(file: File) {
    const nav: any = navigator;
    return nav.share({ files: [file], title: file.name, text: `${label} ${doc.number}` });
  }

  function desktopFallback(file: File) {
    const url = URL.createObjectURL(file);
    const a = document.createElement("a");
    a.href = url; a.download = file.name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    const phone = doc.customer_snapshot?.phone || "";
    if (phone) window.open(waLink(phone, `${label} ${doc.number} — PDF attached.`), "_blank");
    toast.success("PDF downloaded — attach it in the WhatsApp chat that just opened");
  }

  async function sendPdfWhatsApp() {
    const nav: any = navigator;
    // A file prepared earlier can be shared straight away, keeping the user gesture intact
    if (readyFile && nav.canShare?.({ files: [readyFile] })) {
      try { await shareFile(readyFile); }
      catch (e: any) { if (e?.name !== "AbortError" && e?.name !== "NotAllowedError") toast.error(e?.message || "Could not share PDF"); }
      return;
    }
    setDownloading(true);
    try {
      const { pdf, filename } = await buildPdf();
      const file = new File([pdf.output("blob") as Blob], filename, { type: "application/pdf" });
      setReadyFile(file);
      if (!nav.canShare?.({ files: [file] })) return desktopFallback(file);
      try {
        await shareFile(file);
      } catch (e: any) {
        if (e?.name === "NotAllowedError") {
          toast.info("PDF is ready — tap “Send PDF now” to share it on WhatsApp");
        } else if (e?.name !== "AbortError") {
          toast.error(e?.message || "Could not share PDF");
        }
      }
    } catch (e: any) {
      toast.error(e?.message || "Could not generate PDF");
    } finally { setDownloading(false); }
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-800/80 overflow-y-auto" onClick={onClose}>
      <div className="min-h-screen py-8" onClick={(e) => e.stopPropagation()}>
        <div className="max-w-[860px] mx-auto mb-4 flex items-center justify-between px-4">
          <div className="text-white font-semibold">{doc.number}</div>
          <div className="flex flex-wrap gap-2 justify-end items-center">
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-md bg-white/10 text-white text-xs font-semibold select-none">
              <input type="checkbox" checked={letterhead} onChange={(e) => setLetterhead(e.target.checked)} className="h-3.5 w-3.5" />
              Letterhead
            </label>
            {onEdit && <button onClick={onEdit} className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-white text-slate-800 text-sm font-semibold"><Pencil className="h-4 w-4"/>Edit</button>}
            <button onClick={sendPdfWhatsApp} disabled={downloading} className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-emerald-600 text-white text-sm font-semibold disabled:opacity-60"><MessageCircle className="h-4 w-4"/>{downloading ? "Preparing…" : readyFile ? "Send PDF now" : "WhatsApp PDF"}</button>
            <button onClick={sendWhatsApp} className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-emerald-700/90 text-white text-sm font-semibold"><MessageCircle className="h-4 w-4"/>WhatsApp Text</button>
            <button onClick={downloadPdf} disabled={downloading} className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-slate-900 text-white text-sm font-semibold disabled:opacity-60"><Download className="h-4 w-4"/>{downloading ? "Preparing…" : "Download PDF"}</button>
            <button onClick={() => window.print()} className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-blue-600 text-white text-sm font-semibold"><Printer className="h-4 w-4"/>Print</button>
            <button onClick={onClose} className="p-2 rounded-md bg-white/10 text-white"><X className="h-4 w-4"/></button>
          </div>
        </div>
        {settings && (
          <div className="print-area" id="print-doc-node">
            {kind === "quotation" && !proforma
              ? <QuotationPrint doc={doc} items={items} settings={settings} letterhead={letterhead} />
              : <InvoicePrint doc={doc} items={items} settings={settings} letterhead={letterhead} proforma={proforma} />}
          </div>
        )}
      </div>
    </div>
  );
}