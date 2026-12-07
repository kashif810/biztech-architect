import { useEffect, useMemo, useState } from "react";
import { Boxes, Building2, FileSpreadsheet, FileText, LayoutDashboard, LogOut, Paperclip, Plus, Receipt, Search, Truck, Wallet, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { fmtDate, fmtMoney } from "@/lib/accounting";
import { EMPLOYEE_MODULES, type EmployeeModule } from "@/lib/employee-access";
import type { Tables } from "@/integrations/supabase/types";
import { toast } from "sonner";

type Supplier = Tables<"suppliers">;
type Expense = Tables<"expenses">;
type InventoryItem = Tables<"inventory_items">;
type CashTransaction = Tables<"cash_transactions">;
type Bill = {
  id: string;
  number: string;
  supplier_id: string | null;
  supplier_snapshot: Record<string, string> | null;
  date: string;
  credit_days: number;
  due_date: string | null;
  status: string;
  subtotal: number;
  tax_rate: number;
  tax_amount: number;
  total: number;
  paid_amount: number;
  balance: number;
  notes: string;
};

type EmployeePortalProps = { username: string; userId: string; onLogout: () => void };
type ImportRow = Record<string, unknown>;
type BillDraft = {
  number: string;
  supplier_id: string;
  date: string;
  credit_days: number;
  tax_rate: number;
  notes: string;
  items: { description: string; quantity: number; unit_price: number }[];
};

const MODULES: { id: EmployeeModule; label: string; icon: typeof Truck }[] = [
  { id: EMPLOYEE_MODULES[0], label: "Suppliers", icon: Truck },
  { id: EMPLOYEE_MODULES[1], label: "Supplier Bills", icon: Receipt },
  { id: EMPLOYEE_MODULES[2], label: "Expenses", icon: FileText },
  { id: EMPLOYEE_MODULES[3], label: "Cash in Hand", icon: Wallet },
  { id: EMPLOYEE_MODULES[4], label: "Inventory / Stock", icon: Boxes },
];

const inputClass = "w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100";
const tableClass = "w-full min-w-[760px] text-sm";

function dateToday() {
  return new Date().toISOString().slice(0, 10);
}

function moneyTotal(value: unknown) {
  const parsed = Number(value);
  return fmtMoney(Number.isFinite(parsed) ? parsed : 0);
}

function csvCell(value: unknown): string {
  const raw = value == null ? "" : typeof value === "object" ? JSON.stringify(value) : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function exportRows(moduleName: string, rows: Record<string, unknown>[]) {
  return rows.map((row) => {
    const mapped: Record<string, unknown> = { ...row };
    if (mapped.supplier_snapshot && typeof mapped.supplier_snapshot === "object") {
      const snapshot = mapped.supplier_snapshot as Record<string, unknown>;
      mapped.supplier = snapshot.company || snapshot.name || "";
      delete mapped.supplier_snapshot;
    }
    delete mapped.created_by;
    return mapped;
  });
}

async function downloadExport(moduleName: string, rows: Record<string, unknown>[], format: "csv" | "xlsx" | "pdf") {
  if (!rows.length) return toast.error("There are no records to download yet.");
  const data = exportRows(moduleName, rows);
  const filename = `evertech-${moduleName.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${dateToday()}`;

  if (format === "csv") {
    const headers = Object.keys(data[0] ?? {});
    const content = [headers.map(csvCell).join(","), ...data.map((row) => headers.map((header) => csvCell(row[header])).join(","))].join("\r\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF", content], { type: "text/csv;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${filename}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
    return;
  }

  if (format === "xlsx") {
    const XLSX = await import("xlsx");
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(data), moduleName.slice(0, 31));
    XLSX.writeFile(workbook, `${filename}.xlsx`);
    return;
  }

  const { jsPDF } = await import("jspdf");
  const { default: autoTable } = await import("jspdf-autotable");
  const pdf = new jsPDF({ orientation: "landscape", format: "a4" });
  const headers = Object.keys(data[0] ?? {});
  pdf.setFontSize(15);
  pdf.text(`Evertech Corporation · ${moduleName}`, 14, 14);
  pdf.setFontSize(8);
  pdf.text(`Generated ${dateToday()}`, 14, 20);
  autoTable(pdf, {
    startY: 25,
    head: [headers],
    body: data.map((row) => headers.map((header) => String(row[header] ?? ""))),
    styles: { fontSize: 7, cellPadding: 2, overflow: "linebreak" },
    headStyles: { fillColor: [13, 39, 78] },
    margin: { left: 12, right: 12 },
  });
  pdf.save(`${filename}.pdf`);
}

function ExportActions({ label, rows }: { label: string; rows: Record<string, unknown>[] }) {
  const [busy, setBusy] = useState(false);
  async function run(format: "pdf" | "xlsx" | "csv") {
    setBusy(true);
    try {
      await downloadExport(label, rows, format);
    } catch {
      toast.error("Could not create that download. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="flex flex-wrap gap-2">
      <Button variant="outline" size="sm" disabled={busy} onClick={() => void run("pdf")}><FileText className="mr-1.5 h-4 w-4" />PDF</Button>
      <Button variant="outline" size="sm" disabled={busy} onClick={() => void run("xlsx")}><FileSpreadsheet className="mr-1.5 h-4 w-4" />Excel</Button>
      <Button variant="outline" size="sm" disabled={busy} onClick={() => void run("csv")}><FileSpreadsheet className="mr-1.5 h-4 w-4" />CSV</Button>
    </div>
  );
}

function normalizeHeader(value: unknown) {
  return String(value ?? "").trim().toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "");
}

async function readSpreadsheet(file: File): Promise<ImportRow[]> {
  const XLSX = await import("xlsx");
  const workbook = XLSX.read(await file.arrayBuffer(), { type: "array", raw: false, cellDates: true });
  const firstSheet = workbook.SheetNames[0];
  if (!firstSheet) return [];
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[firstSheet]!, { defval: "", raw: false });
  return raw.map((row) => Object.fromEntries(Object.entries(row).map(([key, value]) => [normalizeHeader(key), value])));
}

function dateValue(value: unknown, fallback = dateToday()) {
  if (value instanceof Date && Number.isFinite(value.getTime())) return value.toISOString().slice(0, 10);
  const text = String(value ?? "").trim();
  if (!text) return fallback;
  const parsed = new Date(text);
  return Number.isFinite(parsed.getTime()) ? parsed.toISOString().slice(0, 10) : text;
}

function PageTitle({ title, detail, action }: { title: string; detail: string; action?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-4">
      <div><h2 className="text-xl font-semibold text-slate-900">{title}</h2><p className="mt-1 text-sm text-slate-500">{detail}</p></div>
      <div className="flex flex-wrap items-center gap-2">{action}</div>
    </div>
  );
}

function Modal({ title, onClose, children, wide = false }: { title: string; onClose: () => void; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/60 p-4" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section role="dialog" aria-modal="true" aria-label={title} className={`my-6 w-full rounded-lg border border-slate-200 bg-white shadow-xl ${wide ? "max-w-3xl" : "max-w-xl"}`}>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4"><h3 className="font-semibold text-slate-900">{title}</h3><Button variant="ghost" size="icon" aria-label="Close" onClick={onClose}><X className="h-4 w-4" /></Button></div>
        <div className="p-5">{children}</div>
      </section>
    </div>
  );
}

function Field({ label, value, onChange, type = "text", required = false }: { label: string; value: string | number; onChange: (value: string) => void; type?: string; required?: boolean }) {
  return <label className="block text-xs font-medium text-slate-600">{label}{required && " *"}<input required={required} type={type} value={value} onChange={(event) => onChange(event.target.value)} className={`${inputClass} mt-1.5`} /></label>;
}

function FilePanel({ module, recordId, recordLabel, onClose }: { module: EmployeeModule; recordId: string; recordLabel: string; onClose: () => void }) {
  const [files, setFiles] = useState<{ name: string; id: string | null }[]>([]);
  const [busy, setBusy] = useState(false);
  const folder = `${module}/${recordId}`;
  async function load() {
    const { data, error } = await supabase.storage.from("employee-files").list(folder, { limit: 100, sortBy: { column: "name", order: "asc" } });
    if (error) return toast.error("Could not load attached files.");
    setFiles((data ?? []).filter((file) => file.name).map(({ name, id }) => ({ name, id })));
  }
  useEffect(() => { void load(); }, [folder]);

  async function upload(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]+/g, "_");
    const path = `${folder}/${crypto.randomUUID()}-${safeName}`;
    const { error } = await supabase.storage.from("employee-files").upload(path, file, { upsert: false });
    setBusy(false);
    if (error) return toast.error("Could not upload that file. Check the file size and try again.");
    toast.success("File attached");
    await load();
  }

  async function download(name: string) {
    const { data, error } = await supabase.storage.from("employee-files").download(`${folder}/${name}`);
    if (error || !data) return toast.error("Could not download that file.");
    const url = URL.createObjectURL(data);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = name.replace(/^[0-9a-f-]+-/i, "");
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function remove(name: string) {
    const { error } = await supabase.storage.from("employee-files").remove([`${folder}/${name}`]);
    if (error) return toast.error("Could not remove that file.");
    await load();
  }

  return (
    <Modal title={`Files · ${recordLabel}`} onClose={onClose}>
      <div className="mb-4">
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700">
          <Paperclip className="h-4 w-4" />{busy ? "Uploading…" : "Attach a file"}
          <input type="file" accept=".pdf,.xlsx,.xls,.csv,image/*" disabled={busy} className="sr-only" onChange={(event) => { void upload(event.target.files?.[0]); event.currentTarget.value = ""; }} />
        </label>
        <p className="mt-2 text-xs text-slate-500">PDF, Excel, CSV or image · up to 25 MB per file</p>
      </div>
      <div className="divide-y divide-slate-100 rounded-md border border-slate-200">
        {files.length ? files.map((file) => (
          <div key={file.name} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
            <span className="min-w-0 flex-1 truncate">{file.name.replace(/^[0-9a-f-]+-/i, "")}</span>
            <div className="flex shrink-0 gap-1"><Button variant="outline" size="sm" onClick={() => void download(file.name)}>Download</Button><Button variant="ghost" size="sm" onClick={() => void remove(file.name)}>Remove</Button></div>
          </div>
        )) : <p className="p-4 text-center text-sm text-slate-500">No files attached.</p>}
      </div>
    </Modal>
  );
}

function ImportDialog({
  title,
  requiredFields,
  existingKeys,
  getKey,
  onImport,
  onClose,
}: {
  title: string;
  requiredFields: string[];
  existingKeys: string[];
  getKey: (row: ImportRow) => string;
  onImport: (rows: ImportRow[]) => Promise<void>;
  onClose: () => void;
}) {
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [filename, setFilename] = useState("");
  async function parse(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setFilename(file.name);
    try {
      const result = await readSpreadsheet(file);
      setRows(result);
      setErrors(result.length ? [] : ["No rows were found in that file."]);
    } catch {
      setRows([]);
      setErrors(["Could not read the file. Use a CSV or Excel spreadsheet with a header row."]);
    } finally { setBusy(false); }
  }
  const existing = useMemo(() => new Set(existingKeys.map((key) => key.toLowerCase())), [existingKeys]);
  const checked = useMemo(() => {
    const seen = new Set<string>();
    return rows.map((row, index) => {
      const missing = requiredFields.filter((field) => String(row[field] ?? "").trim() === "");
      const key = getKey(row).trim().toLowerCase();
      const duplicate = Boolean(key && (existing.has(key) || seen.has(key)));
      if (key) seen.add(key);
      return { row, index, missing, duplicate };
    });
  }, [rows, existing, getKey, requiredFields]);
  const valid = checked.filter((entry) => entry.missing.length === 0 && !entry.duplicate).map((entry) => entry.row);
  async function confirmImport() {
    setBusy(true);
    try {
      await onImport(valid);
      onClose();
    } finally { setBusy(false); }
  }
  return (
    <Modal title={title} onClose={onClose} wide>
      <label className="flex cursor-pointer items-center justify-between gap-4 rounded-md border border-dashed border-slate-300 bg-slate-50 p-4">
        <span><span className="block text-sm font-semibold">Choose a CSV or Excel file</span><span className="mt-1 block text-xs text-slate-500">Required columns: {requiredFields.join(", ")}</span></span>
        <span className="rounded border border-slate-300 bg-white px-3 py-2 text-xs font-semibold">Browse</span>
        <input type="file" accept=".csv,.xlsx,.xls" className="sr-only" onChange={(event) => { void parse(event.target.files?.[0]); event.currentTarget.value = ""; }} />
      </label>
      {filename && <p className="mt-3 text-xs text-slate-500">{filename} · {rows.length} rows</p>}
      {errors.map((error) => <p key={error} className="mt-3 text-sm text-rose-700">{error}</p>)}
      {checked.length > 0 && (
        <>
          <div className="mt-4 max-h-72 overflow-auto rounded-md border border-slate-200">
            <table className="w-full min-w-[560px] text-left text-xs"><thead className="sticky top-0 bg-slate-50"><tr><th className="p-2">Row</th><th className="p-2">Preview</th><th className="p-2">Validation</th></tr></thead><tbody className="divide-y divide-slate-100">
              {checked.slice(0, 60).map(({ row, index, missing, duplicate }) => (
                <tr key={index}><td className="p-2">{index + 2}</td><td className="max-w-[360px] truncate p-2">{Object.entries(row).slice(0, 5).map(([key, value]) => `${key}: ${String(value)}`).join(" · ")}</td><td className={`p-2 ${missing.length || duplicate ? "text-rose-700" : "text-emerald-700"}`}>{missing.length ? `Missing ${missing.join(", ")}` : duplicate ? "Duplicate — skipped" : "Ready"}</td></tr>
              ))}
            </tbody></table>
          </div>
          <p className="mt-3 text-sm text-slate-600">{valid.length} ready · {checked.length - valid.length} skipped or needing correction</p>
          <div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={busy || valid.length === 0} onClick={() => void confirmImport()}>{busy ? "Importing…" : `Import ${valid.length} rows`}</Button></div>
        </>
      )}
    </Modal>
  );
}

function SupplierModule({ rows, onReload }: { rows: Supplier[]; onReload: () => Promise<void> }) {
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState<Partial<Supplier> | null>(null);
  const [files, setFiles] = useState<Supplier | null>(null);
  const [importing, setImporting] = useState(false);
  const [saving, setSaving] = useState(false);
  const filtered = useMemo(() => rows.filter((row) => !search || `${row.name} ${row.company} ${row.email} ${row.phone}`.toLowerCase().includes(search.toLowerCase())), [rows, search]);

  async function saveSupplier() {
    if (!editing?.name?.trim()) return toast.error("Supplier name is required.");
    setSaving(true);
    const { id, ...values } = editing;
    const payload = { ...values, name: editing.name.trim(), default_credit_days: Number(editing.default_credit_days) || 30 };
    const result = id ? await supabase.from("suppliers").update(payload).eq("id", id) : await supabase.from("suppliers").insert(payload as Tables<"suppliers">["Insert"]);
    setSaving(false);
    if (result.error) return toast.error("Could not save supplier details.");
    toast.success("Supplier saved");
    setEditing(null);
    await onReload();
  }
  async function removeSupplier(id: string) {
    if (!window.confirm("Delete this supplier? Linked bills may prevent deletion.")) return;
    const { error } = await supabase.from("suppliers").delete().eq("id", id);
    if (error) return toast.error("Could not delete this supplier. Check for linked bills first.");
    await onReload();
  }
  async function importSuppliers(importRows: ImportRow[]) {
    const payload = importRows.map((row) => ({
      name: String(row.name ?? row.company ?? "").trim(), company: String(row.company ?? "").trim(),
      email: String(row.email ?? "").trim(), phone: String(row.phone ?? "").trim(),
      address: String(row.address ?? "").trim(), city: String(row.city ?? "").trim(),
      country: String(row.country ?? "Pakistan").trim() || "Pakistan", ntn: String(row.ntn ?? "").trim(),
      strn: String(row.strn ?? "").trim(), default_credit_days: Number(row.default_credit_days) || 30,
      bank_details: String(row.bank_details ?? "").trim(), notes: String(row.notes ?? "").trim(),
    }));
    const { error } = await supabase.from("suppliers").insert(payload);
    if (error) return toast.error("Some supplier rows could not be imported.");
    toast.success(`${payload.length} suppliers imported`);
    await onReload();
  }

  const exportData = filtered.map(({ id, name, company, address, city, country, email, phone, ntn, strn, default_credit_days, bank_details, notes }) => ({ id, name, company, address, city, country, email, phone, ntn, strn, default_credit_days, bank_details, notes }));
  return (
    <>
      <PageTitle title="Suppliers" detail={`${rows.length} suppliers · shared with the accounting team`} action={<><Button variant="outline" size="sm" onClick={() => setImporting(true)}><FileSpreadsheet className="mr-1.5 h-4 w-4" />Import</Button><ExportActions label="Suppliers" rows={exportData} /><Button size="sm" onClick={() => setEditing({ country: "Pakistan", default_credit_days: 30, name: "", company: "", address: "", city: "", email: "", phone: "", ntn: "", strn: "", bank_details: "", notes: "" })}><Plus className="mr-1.5 h-4 w-4" />New Supplier</Button></>} />
      <div className="mb-4 flex max-w-md items-center gap-2 rounded-md border border-slate-300 bg-white px-3"><Search className="h-4 w-4 text-slate-400" /><input aria-label="Search suppliers" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search suppliers…" className="w-full py-2.5 text-sm outline-none" /></div>
      <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white"><table className={tableClass}><thead className="bg-slate-50 text-left text-xs uppercase text-slate-500"><tr><th className="p-3">Supplier</th><th className="p-3">Contact</th><th className="p-3">Location</th><th className="p-3">Credit</th><th className="p-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">
        {filtered.map((row) => <tr key={row.id}><td className="p-3"><b>{row.company || row.name}</b>{row.company && <div className="text-xs text-slate-500">{row.name}</div>}</td><td className="p-3 text-xs">{row.phone}<div className="text-slate-500">{row.email}</div></td><td className="p-3 text-xs">{row.city}{row.city && row.country ? ", " : ""}{row.country}</td><td className="p-3">{row.default_credit_days} days</td><td className="p-3"><div className="flex justify-end gap-1"><Button variant="ghost" size="sm" onClick={() => setFiles(row)} aria-label={`Files for ${row.company || row.name}`}><Paperclip className="h-4 w-4" /></Button><Button variant="outline" size="sm" onClick={() => setEditing(row)}>Edit</Button><Button variant="ghost" size="sm" onClick={() => void removeSupplier(row.id)}>Delete</Button></div></td></tr>)}
        {!filtered.length && <tr><td colSpan={5} className="p-8 text-center text-sm text-slate-500">No suppliers found.</td></tr>}
      </tbody></table></div>
      {editing && <Modal title={editing.id ? "Edit supplier" : "New supplier"} onClose={() => setEditing(null)} wide><div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" required value={editing.name ?? ""} onChange={(v) => setEditing({ ...editing, name: v })} /><Field label="Company" value={editing.company ?? ""} onChange={(v) => setEditing({ ...editing, company: v })} />
        <Field label="Email" type="email" value={editing.email ?? ""} onChange={(v) => setEditing({ ...editing, email: v })} /><Field label="Phone" value={editing.phone ?? ""} onChange={(v) => setEditing({ ...editing, phone: v })} />
        <Field label="Address" value={editing.address ?? ""} onChange={(v) => setEditing({ ...editing, address: v })} /><Field label="City" value={editing.city ?? ""} onChange={(v) => setEditing({ ...editing, city: v })} />
        <Field label="Country" value={editing.country ?? "Pakistan"} onChange={(v) => setEditing({ ...editing, country: v })} /><Field label="Default credit days" type="number" value={editing.default_credit_days ?? 30} onChange={(v) => setEditing({ ...editing, default_credit_days: Number(v) })} />
        <Field label="NTN" value={editing.ntn ?? ""} onChange={(v) => setEditing({ ...editing, ntn: v })} /><Field label="STRN" value={editing.strn ?? ""} onChange={(v) => setEditing({ ...editing, strn: v })} />
        <label className="text-xs font-medium text-slate-600 sm:col-span-2">Bank details<textarea value={editing.bank_details ?? ""} onChange={(event) => setEditing({ ...editing, bank_details: event.target.value })} rows={2} className={`${inputClass} mt-1.5`} /></label>
        <label className="text-xs font-medium text-slate-600 sm:col-span-2">Notes<textarea value={editing.notes ?? ""} onChange={(event) => setEditing({ ...editing, notes: event.target.value })} rows={2} className={`${inputClass} mt-1.5`} /></label>
      </div><div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button disabled={saving} onClick={() => void saveSupplier()}>{saving ? "Saving…" : "Save supplier"}</Button></div></Modal>}
      {files && <FilePanel module="suppliers" recordId={files.id} recordLabel={files.company || files.name} onClose={() => setFiles(null)} />}
      {importing && <ImportDialog title="Import suppliers" onClose={() => setImporting(false)} requiredFields={["name"]} existingKeys={rows.map((row) => row.company || row.name)} getKey={(row) => String(row.company || row.name || "")} onImport={importSuppliers} />}
    </>
  );
}

function BillImportDialog({ suppliers, existingBills, onClose, onImport }: { suppliers: Supplier[]; existingBills: Bill[]; onClose: () => void; onImport: (bills: Record<string, unknown>[]) => Promise<void> }) {
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [filename, setFilename] = useState("");
  const [error, setError] = useState("");
  const [readyBills, setReadyBills] = useState<Record<string, unknown>[]>([]);
  const [issues, setIssues] = useState<string[]>([]);
  async function parse(file: File | undefined) {
    if (!file) return;
    setFilename(file.name);
    setBusy(true);
    try { setRows(await readSpreadsheet(file)); setError(""); }
    catch { setRows([]); setError("Could not read the file. Use a CSV or Excel file with a header row."); }
    finally { setBusy(false); }
  }
  function prepare() {
    const required = ["number", "supplier", "date", "description", "quantity", "unit_price"];
    const errors: string[] = [];
    const grouped = new Map<string, { first: ImportRow; supplier: Supplier; items: Record<string, unknown>[] }>();
    const supplierByKey = new Map<string, Supplier>();
    suppliers.forEach((supplier) => {
      supplierByKey.set(supplier.id.toLowerCase(), supplier);
      supplierByKey.set((supplier.company || supplier.name).trim().toLowerCase(), supplier);
      supplierByKey.set(supplier.name.trim().toLowerCase(), supplier);
    });
    const existing = new Set(existingBills.map((bill) => bill.number.trim().toLowerCase()));
    rows.forEach((row, index) => {
      const missing = required.filter((key) => String(row[key] ?? "").trim() === "");
      if (missing.length) { errors.push(`Row ${index + 2}: missing ${missing.join(", ")}`); return; }
      const number = String(row.number).trim();
      const supplier = supplierByKey.get(String(row.supplier).trim().toLowerCase());
      if (!supplier) { errors.push(`Row ${index + 2}: supplier was not found`); return; }
      const quantity = Number(row.quantity);
      const unitPrice = Number(row.unit_price);
      if (!(quantity > 0) || !(unitPrice >= 0)) { errors.push(`Row ${index + 2}: quantity or unit_price is invalid`); return; }
      if (existing.has(number.toLowerCase())) { errors.push(`Row ${index + 2}: bill ${number} already exists`); return; }
      const existingGroup = grouped.get(number.toLowerCase());
      if (existingGroup && existingGroup.supplier.id !== supplier.id) { errors.push(`Row ${index + 2}: bill number ${number} has conflicting suppliers`); return; }
      const group = existingGroup ?? { first: row, supplier, items: [] };
      group.items.push({ description: String(row.description).trim(), quantity, unit_price: unitPrice });
      grouped.set(number.toLowerCase(), group);
    });
    setIssues(errors);
    setReadyBills([...grouped.values()].map(({ first, supplier, items }) => ({
      number: String(first.number).trim(), supplier_id: supplier.id,
      supplier_snapshot: { name: supplier.name, company: supplier.company, phone: supplier.phone, ntn: supplier.ntn },
      date: dateValue(first.date), credit_days: Number(first.credit_days) || supplier.default_credit_days || 30,
      tax_rate: Number(first.tax_rate) || 0, notes: String(first.notes ?? ""), items,
    })));
  }
  useEffect(() => { if (rows.length) prepare(); else { setReadyBills([]); setIssues([]); } }, [rows, suppliers, existingBills]);
  async function confirm() {
    if (!readyBills.length) return;
    setBusy(true);
    try { await onImport(readyBills); onClose(); } finally { setBusy(false); }
  }
  return <Modal title="Import supplier bills" onClose={onClose} wide>
    <label className="flex cursor-pointer items-center justify-between gap-4 rounded-md border border-dashed border-slate-300 bg-slate-50 p-4"><span><span className="block text-sm font-semibold">Choose a CSV or Excel file</span><span className="mt-1 block text-xs text-slate-500">Columns: number, supplier, date, description, quantity, unit_price, tax_rate, credit_days</span></span><span className="rounded border border-slate-300 bg-white px-3 py-2 text-xs font-semibold">Browse</span><input type="file" accept=".csv,.xlsx,.xls" className="sr-only" onChange={(event) => { void parse(event.target.files?.[0]); event.currentTarget.value = ""; }} /></label>
    {filename && <p className="mt-3 text-xs text-slate-500">{filename} · {rows.length} line rows</p>}{error && <p className="mt-3 text-sm text-rose-700">{error}</p>}
    {rows.length > 0 && <><div className="mt-4 max-h-60 overflow-auto rounded-md border border-slate-200"><table className="w-full min-w-[600px] text-left text-xs"><thead className="sticky top-0 bg-slate-50"><tr><th className="p-2">Row</th><th className="p-2">Bill</th><th className="p-2">Supplier</th><th className="p-2">Item</th><th className="p-2">Qty</th><th className="p-2">Unit cost</th></tr></thead><tbody className="divide-y divide-slate-100">{rows.slice(0, 60).map((row, index) => <tr key={index}><td className="p-2">{index + 2}</td><td className="p-2">{String(row.number ?? "")}</td><td className="p-2">{String(row.supplier ?? "")}</td><td className="p-2">{String(row.description ?? "")}</td><td className="p-2">{String(row.quantity ?? "")}</td><td className="p-2">{String(row.unit_price ?? "")}</td></tr>)}</tbody></table></div>
      <p className="mt-3 text-sm text-slate-600">{readyBills.length} bills ready · {issues.length} rows need correction or are duplicates. Same bill number combines item rows.</p>{issues.length > 0 && <ul className="mt-2 max-h-24 overflow-auto text-xs text-rose-700">{issues.slice(0, 8).map((issue) => <li key={issue}>{issue}</li>)}</ul>}
      <div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={busy || !readyBills.length}>{busy ? "Importing…" : `Import ${readyBills.length} bills`}</Button></div>
    </>}
    {rows.length > 0 && <div className="sr-only"><button onClick={() => void confirm()} /></div>}
  </Modal>;
}

function BillEditor({ suppliers, onClose, onSaved }: { suppliers: Supplier[]; onClose: () => void; onSaved: (payload: Record<string, unknown>) => Promise<void> }) {
  const [draft, setDraft] = useState<BillDraft>({ number: "", supplier_id: "", date: dateToday(), credit_days: 30, tax_rate: 0, notes: "", items: [{ description: "", quantity: 1, unit_price: 0 }] });
  const [busy, setBusy] = useState(false);
  const supplier = suppliers.find((entry) => entry.id === draft.supplier_id);
  const subtotal = draft.items.reduce((sum, item) => sum + Number(item.quantity || 0) * Number(item.unit_price || 0), 0);
  const tax = +(subtotal * Number(draft.tax_rate || 0) / 100).toFixed(2);
  function updateItem(index: number, patch: Partial<BillDraft["items"][number]>) {
    setDraft((current) => ({ ...current, items: current.items.map((item, rowIndex) => rowIndex === index ? { ...item, ...patch } : item) }));
  }
  async function save() {
    if (!draft.number.trim() || !supplier) return toast.error("Bill number and supplier are required.");
    if (!draft.items.some((item) => item.description.trim() && Number(item.quantity) > 0)) return toast.error("Add at least one valid bill item.");
    setBusy(true);
    try {
      await onSaved({
        number: draft.number.trim(), supplier_id: supplier.id,
        supplier_snapshot: { name: supplier.name, company: supplier.company, phone: supplier.phone, ntn: supplier.ntn },
        date: draft.date, credit_days: Number(draft.credit_days), tax_rate: Number(draft.tax_rate), notes: draft.notes,
        items: draft.items.filter((item) => item.description.trim()).map((item) => ({ ...item, quantity: Number(item.quantity), unit_price: Number(item.unit_price) })),
      });
      onClose();
    } catch {
      toast.error("Could not save the supplier bill. Check its number and details.");
    } finally { setBusy(false); }
  }
  return <Modal title="New supplier bill" onClose={onClose} wide><div className="grid gap-4 sm:grid-cols-2">
    <Field label="Supplier bill number" required value={draft.number} onChange={(v) => setDraft({ ...draft, number: v })} />
    <label className="block text-xs font-medium text-slate-600">Supplier *<select value={draft.supplier_id} onChange={(event) => setDraft({ ...draft, supplier_id: event.target.value, credit_days: suppliers.find((entry) => entry.id === event.target.value)?.default_credit_days ?? 30 })} className={`${inputClass} mt-1.5`}><option value="">Select supplier</option>{suppliers.map((entry) => <option key={entry.id} value={entry.id}>{entry.company || entry.name}</option>)}</select></label>
    <Field label="Purchase date" type="date" value={draft.date} onChange={(v) => setDraft({ ...draft, date: v })} /><Field label="Credit days" type="number" value={draft.credit_days} onChange={(v) => setDraft({ ...draft, credit_days: Number(v) })} />
    <Field label="Tax rate" type="number" value={draft.tax_rate} onChange={(v) => setDraft({ ...draft, tax_rate: Number(v) })} /><div className="flex items-end text-xs text-slate-500">Due date: {fmtDate(new Date(new Date(`${draft.date}T00:00:00`).getTime() + Number(draft.credit_days || 0) * 86400000).toISOString().slice(0, 10))}</div>
  </div>
  <div className="mt-5 border-t border-slate-200 pt-4"><div className="mb-3 flex items-center justify-between"><h4 className="text-sm font-semibold">Products and purchase costs</h4><Button size="sm" variant="outline" onClick={() => setDraft({ ...draft, items: [...draft.items, { description: "", quantity: 1, unit_price: 0 }] })}><Plus className="mr-1 h-3.5 w-3.5" />Add item</Button></div>
    <div className="space-y-2">{draft.items.map((item, index) => <div key={index} className="grid grid-cols-12 gap-2 rounded-md bg-slate-50 p-2"><input aria-label="Item description" placeholder="Product name" value={item.description} onChange={(event) => updateItem(index, { description: event.target.value })} className={`${inputClass} col-span-6`} /><input aria-label="Item quantity" type="number" min="0" step="any" value={item.quantity} onChange={(event) => updateItem(index, { quantity: Number(event.target.value) })} className={`${inputClass} col-span-2`} /><input aria-label="Unit purchase cost" type="number" min="0" step="any" value={item.unit_price} onChange={(event) => updateItem(index, { unit_price: Number(event.target.value) })} className={`${inputClass} col-span-3`} /><Button variant="ghost" size="icon" className="col-span-1" aria-label="Remove item" onClick={() => setDraft({ ...draft, items: draft.items.filter((_, rowIndex) => rowIndex !== index) })}><X className="h-4 w-4" /></Button></div>)}</div>
    <div className="ml-auto mt-3 max-w-xs space-y-1 text-sm"><div className="flex justify-between"><span>Subtotal</span><span>{moneyTotal(subtotal)}</span></div><div className="flex justify-between"><span>Tax</span><span>{moneyTotal(tax)}</span></div><div className="flex justify-between border-t border-slate-300 pt-2 font-semibold"><span>Total due</span><span>{moneyTotal(subtotal + tax)}</span></div></div>
  </div><label className="mt-4 block text-xs font-medium text-slate-600">Notes<textarea value={draft.notes} onChange={(event) => setDraft({ ...draft, notes: event.target.value })} rows={2} className={`${inputClass} mt-1.5`} /></label><div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={busy} onClick={() => void save()}>{busy ? "Saving…" : "Save bill"}</Button></div></Modal>;
}

function SupplierBillsModule({ bills, suppliers, onReload }: { bills: Bill[]; suppliers: Supplier[]; onReload: () => Promise<void> }) {
  const [creating, setCreating] = useState(false);
  const [paying, setPaying] = useState<Bill | null>(null);
  const [files, setFiles] = useState<Bill | null>(null);
  const [importing, setImporting] = useState(false);
  const outstanding = bills.reduce((sum, bill) => sum + Number(bill.balance || 0), 0);
  async function create(payload: Record<string, unknown>) {
    const { error } = await supabase.rpc("employee_create_supplier_bill", { p_bill: payload as never });
    if (error) throw error;
    toast.success("Supplier bill saved; inventory quantities were updated.");
    await onReload();
  }
  async function importBills(payloads: Record<string, unknown>[]) {
    for (const payload of payloads) {
      const { error } = await supabase.rpc("employee_create_supplier_bill", { p_bill: payload as never });
      if (error) { toast.error("One or more bills could not be imported."); return; }
    }
    toast.success(`${payloads.length} bills imported`);
    await onReload();
  }
  const exportData = bills.map((bill) => ({ number: bill.number, supplier: bill.supplier_snapshot?.company || bill.supplier_snapshot?.name || "", date: bill.date, due_date: bill.due_date, status: bill.status, subtotal: bill.subtotal, tax_rate: bill.tax_rate, tax_amount: bill.tax_amount, total: bill.total, paid_amount: bill.paid_amount, balance: bill.balance, notes: bill.notes }));
  return <>
    <PageTitle title="Supplier Bills" detail={`${bills.length} bills · ${moneyTotal(outstanding)} outstanding`} action={<><Button variant="outline" size="sm" onClick={() => setImporting(true)}><FileSpreadsheet className="mr-1.5 h-4 w-4" />Import</Button><ExportActions label="Supplier Bills" rows={exportData} /><Button size="sm" onClick={() => setCreating(true)}><Plus className="mr-1.5 h-4 w-4" />New Bill</Button></>} />
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white"><table className={tableClass}><thead className="bg-slate-50 text-left text-xs uppercase text-slate-500"><tr><th className="p-3">Bill</th><th className="p-3">Supplier</th><th className="p-3">Date / due</th><th className="p-3 text-right">Total</th><th className="p-3 text-right">Paid</th><th className="p-3 text-right">Balance</th><th className="p-3">Status</th><th className="p-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">
      {bills.map((bill) => <tr key={bill.id}><td className="p-3 font-semibold">{bill.number}</td><td className="p-3">{bill.supplier_snapshot?.company || bill.supplier_snapshot?.name || "—"}</td><td className="p-3 text-xs">{fmtDate(bill.date)}<div className="text-slate-500">Due {bill.due_date ? fmtDate(bill.due_date) : "—"}</div></td><td className="p-3 text-right font-medium">{moneyTotal(bill.total)}</td><td className="p-3 text-right">{moneyTotal(bill.paid_amount)}</td><td className="p-3 text-right font-semibold text-rose-700">{moneyTotal(bill.balance)}</td><td className="p-3"><span className="rounded bg-slate-100 px-2 py-1 text-xs capitalize">{bill.status}</span></td><td className="p-3"><div className="flex justify-end gap-1"><Button variant="ghost" size="sm" aria-label={`Files for ${bill.number}`} onClick={() => setFiles(bill)}><Paperclip className="h-4 w-4" /></Button>{Number(bill.balance) > 0 && <Button variant="outline" size="sm" onClick={() => setPaying(bill)}>Record payment</Button>}</div></td></tr>)}
      {!bills.length && <tr><td colSpan={8} className="p-8 text-center text-sm text-slate-500">No supplier bills recorded yet.</td></tr>}
    </tbody></table></div>
    {creating && <BillEditor suppliers={suppliers} onClose={() => setCreating(false)} onSaved={create} />}
    {paying && <SupplierPaymentModal bill={paying} onClose={() => setPaying(null)} onSaved={async () => { setPaying(null); await onReload(); }} />}
    {files && <FilePanel module="supplier-bills" recordId={files.id} recordLabel={files.number} onClose={() => setFiles(null)} />}
    {importing && <BillImportDialog suppliers={suppliers} existingBills={bills} onClose={() => setImporting(false)} onImport={importBills} />}
  </>;
}

function SupplierPaymentModal({ bill, onClose, onSaved }: { bill: Bill; onClose: () => void; onSaved: () => Promise<void> }) {
  const [amount, setAmount] = useState(Number(bill.balance));
  const [date, setDate] = useState(dateToday());
  const [method, setMethod] = useState("bank_transfer");
  const [reference, setReference] = useState("");
  const [bank, setBank] = useState("");
  const [busy, setBusy] = useState(false);
  async function save() {
    if (!(amount > 0) || amount > Number(bill.balance)) return toast.error("Enter an amount up to the outstanding balance.");
    setBusy(true);
    const { error } = await supabase.from("supplier_payments").insert({ bill_id: bill.id, supplier_id: bill.supplier_id, date, amount, method, reference_no: reference, bank_name: bank, notes: "" });
    setBusy(false);
    if (error) return toast.error("Could not record this payment.");
    toast.success(method === "cash" ? "Payment recorded and cash balance updated." : "Supplier payment recorded.");
    await onSaved();
  }
  return <Modal title={`Record payment · ${bill.number}`} onClose={onClose}><div className="mb-4 flex justify-between rounded-md bg-slate-50 p-3 text-sm"><span>Outstanding balance</span><b>{moneyTotal(bill.balance)}</b></div><div className="grid gap-4 sm:grid-cols-2">
    <Field label="Payment amount" type="number" value={amount} onChange={(v) => setAmount(Number(v))} /><Field label="Payment date" type="date" value={date} onChange={setDate} />
    <label className="block text-xs font-medium text-slate-600">Method<select value={method} onChange={(event) => setMethod(event.target.value)} className={`${inputClass} mt-1.5`}><option value="bank_transfer">Bank transfer</option><option value="cheque">Cheque</option><option value="cash">Cash</option><option value="other">Other</option></select></label>
    <Field label={method === "cheque" ? "Cheque number" : "Reference"} value={reference} onChange={setReference} /><Field label="Bank" value={bank} onChange={setBank} />
  </div><div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={busy} onClick={() => void save()}>{busy ? "Saving…" : "Save payment"}</Button></div></Modal>;
}

function ExpenseModule({ rows, onReload }: { rows: Expense[]; onReload: () => Promise<void> }) {
  const [editing, setEditing] = useState<Partial<Expense> | null>(null);
  const [files, setFiles] = useState<Expense | null>(null);
  const [importing, setImporting] = useState(false);
  const [category, setCategory] = useState("all");
  const [busy, setBusy] = useState(false);
  const filtered = useMemo(() => rows.filter((row) => category === "all" || row.category === category), [rows, category]);
  const total = filtered.reduce((sum, row) => sum + Number(row.amount) + Number(row.tax_amount), 0);
  const exportData = filtered.map(({ id, date, category, vendor, description, amount, tax_amount, method, reference_no, notes }) => ({ id, date, category, vendor, description, amount, tax_amount, total: Number(amount) + Number(tax_amount), method, reference_no, notes }));
  async function save() {
    if (!editing) return;
    if (!editing.date || !editing.category || Number(editing.amount) < 0) return toast.error("Date, category and a valid amount are required.");
    setBusy(true);
    const payload = { date: editing.date, category: editing.category, vendor: editing.vendor ?? "", description: editing.description ?? "", amount: Number(editing.amount) || 0, tax_amount: Number(editing.tax_amount) || 0, method: editing.method ?? "cash", reference_no: editing.reference_no ?? "", notes: editing.notes ?? "" };
    const result = editing.id ? await supabase.from("expenses").update(payload).eq("id", editing.id) : await supabase.from("expenses").insert(payload);
    setBusy(false);
    if (result.error) return toast.error("Could not save this expense.");
    toast.success(payload.method === "cash" ? "Expense saved and cash balance updated." : "Expense saved");
    setEditing(null);
    await onReload();
  }
  async function remove(id: string) {
    if (!window.confirm("Delete this expense? Its linked cash entry will also be removed.")) return;
    const { error } = await supabase.from("expenses").delete().eq("id", id);
    if (error) return toast.error("Could not delete this expense.");
    await onReload();
  }
  async function importExpenses(importRows: ImportRow[]) {
    const payload = importRows.map((row) => ({ date: dateValue(row.date), category: String(row.category ?? "Other"), vendor: String(row.vendor ?? ""), description: String(row.description ?? ""), amount: Number(row.amount), tax_amount: Number(row.tax_amount) || 0, method: String(row.method ?? "cash"), reference_no: String(row.reference_no ?? ""), notes: String(row.notes ?? "") }));
    const { error } = await supabase.from("expenses").insert(payload);
    if (error) return toast.error("Some expense rows could not be imported.");
    toast.success(`${payload.length} expenses imported`);
    await onReload();
  }
  const categories = [...new Set(rows.map((row) => row.category).filter(Boolean))].sort();
  return <>
    <PageTitle title="Expenses" detail={`${filtered.length} entries · ${moneyTotal(total)} total`} action={<><Button variant="outline" size="sm" onClick={() => setImporting(true)}><FileSpreadsheet className="mr-1.5 h-4 w-4" />Import</Button><ExportActions label="Expenses" rows={exportData} /><Button size="sm" onClick={() => setEditing({ date: dateToday(), category: "Office Supplies", vendor: "", description: "", amount: 0, tax_amount: 0, method: "cash", reference_no: "", notes: "" })}><Plus className="mr-1.5 h-4 w-4" />New Expense</Button></>} />
    <div className="mb-4 flex flex-wrap items-center gap-3"><select aria-label="Filter expenses by category" value={category} onChange={(event) => setCategory(event.target.value)} className={`${inputClass} max-w-xs`}><option value="all">All categories</option>{categories.map((item) => <option key={item} value={item}>{item}</option>)}</select><p className="text-sm text-slate-500">Cash expenses are reflected in Cash in Hand automatically.</p></div>
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white"><table className={tableClass}><thead className="bg-slate-50 text-left text-xs uppercase text-slate-500"><tr><th className="p-3">Date</th><th className="p-3">Category</th><th className="p-3">Vendor</th><th className="p-3">Description</th><th className="p-3">Method</th><th className="p-3 text-right">Total</th><th className="p-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{filtered.map((row) => <tr key={row.id}><td className="p-3 text-xs">{fmtDate(row.date)}</td><td className="p-3">{row.category}</td><td className="p-3">{row.vendor || "—"}</td><td className="max-w-xs truncate p-3 text-slate-600">{row.description || "—"}</td><td className="p-3 text-xs capitalize">{row.method}</td><td className="p-3 text-right font-semibold">{moneyTotal(Number(row.amount) + Number(row.tax_amount))}</td><td className="p-3"><div className="flex justify-end gap-1"><Button variant="ghost" size="sm" aria-label={`Files for expense ${fmtDate(row.date)}`} onClick={() => setFiles(row)}><Paperclip className="h-4 w-4" /></Button><Button variant="outline" size="sm" onClick={() => setEditing(row)}>Edit</Button><Button variant="ghost" size="sm" onClick={() => void remove(row.id)}>Delete</Button></div></td></tr>)}{!filtered.length && <tr><td colSpan={7} className="p-8 text-center text-sm text-slate-500">No expenses found.</td></tr>}</tbody></table></div>
    {editing && <Modal title={editing.id ? "Edit expense" : "New expense"} onClose={() => setEditing(null)}><div className="grid gap-4 sm:grid-cols-2"><Field label="Date" type="date" value={editing.date ?? dateToday()} onChange={(v) => setEditing({ ...editing, date: v })} /><Field label="Category" value={editing.category ?? "Other"} onChange={(v) => setEditing({ ...editing, category: v })} /><Field label="Vendor / shop" value={editing.vendor ?? ""} onChange={(v) => setEditing({ ...editing, vendor: v })} /><label className="block text-xs font-medium text-slate-600">Paid by<select value={editing.method ?? "cash"} onChange={(event) => setEditing({ ...editing, method: event.target.value })} className={`${inputClass} mt-1.5`}>{["cash", "cheque", "bank transfer", "card", "other"].map((item) => <option key={item}>{item}</option>)}</select></label><Field label="Amount" type="number" value={editing.amount ?? 0} onChange={(v) => setEditing({ ...editing, amount: Number(v) })} /><Field label="Tax amount" type="number" value={editing.tax_amount ?? 0} onChange={(v) => setEditing({ ...editing, tax_amount: Number(v) })} /><Field label="Reference / bill number" value={editing.reference_no ?? ""} onChange={(v) => setEditing({ ...editing, reference_no: v })} /><Field label="Description" value={editing.description ?? ""} onChange={(v) => setEditing({ ...editing, description: v })} /><label className="text-xs font-medium text-slate-600 sm:col-span-2">Notes<textarea value={editing.notes ?? ""} onChange={(event) => setEditing({ ...editing, notes: event.target.value })} rows={2} className={`${inputClass} mt-1.5`} /></label></div><div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button disabled={busy} onClick={() => void save()}>{busy ? "Saving…" : "Save expense"}</Button></div></Modal>}
    {files && <FilePanel module="expenses" recordId={files.id} recordLabel={files.description || files.category} onClose={() => setFiles(null)} />}
    {importing && <ImportDialog title="Import expenses" onClose={() => setImporting(false)} requiredFields={["date", "category", "amount"]} existingKeys={rows.map((row) => `${row.date}|${row.vendor}|${row.amount}|${row.description}`)} getKey={(row) => `${dateValue(row.date)}|${row.vendor}|${row.amount}|${row.description}`} onImport={importExpenses} />}
  </>;
}

function CashModule({ rows, onReload }: { rows: CashTransaction[]; onReload: () => Promise<void> }) {
  const [editing, setEditing] = useState<Partial<CashTransaction> | null>(null);
  const [files, setFiles] = useState<CashTransaction | null>(null);
  const [busy, setBusy] = useState(false);
  const balance = rows.reduce((sum, row) => sum + (row.kind === "receipt" ? Number(row.amount) : -Number(row.amount)), 0);
  const exportData = rows.map(({ date, kind, category, description, amount, method, reference_no, notes }) => ({ date, kind, category, description, amount, method, reference_no, notes }));
  async function save() {
    if (!editing || Number(editing.amount) < 0) return toast.error("Enter a valid amount.");
    setBusy(true);
    const payload = { date: editing.date ?? dateToday(), kind: editing.kind ?? "payment", category: editing.category ?? "Other", description: editing.description ?? "", amount: Number(editing.amount) || 0, method: editing.method ?? "cash", reference_no: editing.reference_no ?? "", notes: editing.notes ?? "" };
    const result = editing.id ? await supabase.from("cash_transactions").update(payload).eq("id", editing.id) : await supabase.from("cash_transactions").insert(payload);
    setBusy(false);
    if (result.error) return toast.error("Could not save this cash transaction.");
    setEditing(null);
    await onReload();
  }
  async function remove(row: CashTransaction) {
    if (row.source_expense_id || row.source_supplier_payment_id) return toast.error("Change the linked expense or supplier payment to update this cash entry.");
    if (!window.confirm("Delete this cash transaction?")) return;
    const { error } = await supabase.from("cash_transactions").delete().eq("id", row.id);
    if (error) return toast.error("Could not delete this transaction.");
    await onReload();
  }
  return <>
    <PageTitle title="Cash in Hand" detail={`${rows.length} transactions · current balance ${moneyTotal(balance)}`} action={<><ExportActions label="Cash Transactions" rows={exportData} /><Button size="sm" onClick={() => setEditing({ date: dateToday(), kind: "receipt", category: "Other", description: "", amount: 0, method: "cash", reference_no: "", notes: "" })}><Plus className="mr-1.5 h-4 w-4" />Record transaction</Button></>} />
    <p className="mb-4 text-sm text-slate-500">Cash expenses and cash supplier payments are added here automatically; do not enter them twice.</p>
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white"><table className={tableClass}><thead className="bg-slate-50 text-left text-xs uppercase text-slate-500"><tr><th className="p-3">Date</th><th className="p-3">Type</th><th className="p-3">Category</th><th className="p-3">Description</th><th className="p-3">Method</th><th className="p-3 text-right">Amount</th><th className="p-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{[...rows].sort((a, b) => b.date.localeCompare(a.date)).map((row) => <tr key={row.id}><td className="p-3 text-xs">{fmtDate(row.date)}</td><td className="p-3 capitalize">{row.kind === "receipt" ? "Cash received" : "Cash paid"}</td><td className="p-3">{row.category}</td><td className="p-3">{row.description}{(row.source_expense_id || row.source_supplier_payment_id) && <span className="ml-2 rounded bg-blue-50 px-1.5 py-0.5 text-[10px] text-blue-700">Linked</span>}</td><td className="p-3 text-xs capitalize">{row.method.replaceAll("_", " ")}</td><td className={`p-3 text-right font-semibold ${row.kind === "receipt" ? "text-emerald-700" : "text-slate-900"}`}>{row.kind === "receipt" ? "+ " : "− "}{moneyTotal(row.amount)}</td><td className="p-3"><div className="flex justify-end gap-1"><Button variant="ghost" size="sm" aria-label={`Files for cash entry ${fmtDate(row.date)}`} onClick={() => setFiles(row)}><Paperclip className="h-4 w-4" /></Button>{!row.source_expense_id && !row.source_supplier_payment_id && <><Button variant="outline" size="sm" onClick={() => setEditing(row)}>Edit</Button><Button variant="ghost" size="sm" onClick={() => void remove(row)}>Delete</Button></>}</div></td></tr>)}{!rows.length && <tr><td colSpan={7} className="p-8 text-center text-sm text-slate-500">No cash transactions recorded yet.</td></tr>}</tbody></table></div>
    {editing && <Modal title={editing.id ? "Edit cash transaction" : "Record cash transaction"} onClose={() => setEditing(null)}><div className="grid gap-4 sm:grid-cols-2"><label className="block text-xs font-medium text-slate-600">Type<select value={editing.kind ?? "receipt"} onChange={(event) => setEditing({ ...editing, kind: event.target.value })} className={`${inputClass} mt-1.5`}><option value="receipt">Cash received</option><option value="payment">Cash paid</option></select></label><Field label="Date" type="date" value={editing.date ?? dateToday()} onChange={(v) => setEditing({ ...editing, date: v })} /><Field label="Category" value={editing.category ?? "Other"} onChange={(v) => setEditing({ ...editing, category: v })} /><Field label="Description" value={editing.description ?? ""} onChange={(v) => setEditing({ ...editing, description: v })} /><Field label="Amount" type="number" value={editing.amount ?? 0} onChange={(v) => setEditing({ ...editing, amount: Number(v) })} /><Field label="Reference" value={editing.reference_no ?? ""} onChange={(v) => setEditing({ ...editing, reference_no: v })} /><Field label="Notes" value={editing.notes ?? ""} onChange={(v) => setEditing({ ...editing, notes: v })} /></div><div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button disabled={busy} onClick={() => void save()}>{busy ? "Saving…" : "Save transaction"}</Button></div></Modal>}
    {files && <FilePanel module="cash" recordId={files.id} recordLabel={files.description || files.category} onClose={() => setFiles(null)} />}
  </>;
}

function InventoryModule({ rows, suppliers, onReload }: { rows: InventoryItem[]; suppliers: Supplier[]; onReload: () => Promise<void> }) {
  const [editing, setEditing] = useState<Partial<InventoryItem> | null>(null);
  const [purchasing, setPurchasing] = useState<InventoryItem | null>(null);
  const [files, setFiles] = useState<InventoryItem | null>(null);
  const [importing, setImporting] = useState(false);
  const [busy, setBusy] = useState(false);
  const exportData = rows.map(({ id, name, category, sku, quantity, unit, supplier_id, notes }) => ({ id, name, category, sku, quantity, unit, supplier: suppliers.find((entry) => entry.id === supplier_id)?.company || "", notes }));
  async function saveItem() {
    if (!editing?.name?.trim()) return toast.error("Product name is required.");
    setBusy(true);
    const payload = { name: editing.name.trim(), category: editing.category ?? "General", sku: editing.sku ?? "", quantity: Number(editing.quantity) || 0, unit: editing.unit ?? "each", supplier_id: editing.supplier_id || null, notes: editing.notes ?? "" };
    const result = editing.id ? await supabase.from("inventory_items").update(payload).eq("id", editing.id) : await supabase.from("inventory_items").insert(payload);
    setBusy(false);
    if (result.error) return toast.error("Could not save this stock item. Check that its name is unique.");
    setEditing(null);
    await onReload();
  }
  async function importInventory(importRows: ImportRow[]) {
    const payload = importRows.map((row) => ({ name: String(row.name).trim(), category: String(row.category ?? "General"), sku: String(row.sku ?? ""), quantity: Number(row.quantity) || 0, unit: String(row.unit ?? "each"), notes: String(row.notes ?? ""), supplier_id: null }));
    const { error } = await supabase.from("inventory_items").insert(payload);
    if (error) return toast.error("Some stock rows could not be imported. Check for repeated item names.");
    toast.success(`${payload.length} stock items imported`);
    await onReload();
  }
  const units = rows.reduce((sum, row) => sum + Number(row.quantity || 0), 0);
  return <>
    <PageTitle title="Inventory / Stock" detail={`${rows.length} items · ${units.toLocaleString()} units on hand`} action={<><Button variant="outline" size="sm" onClick={() => setImporting(true)}><FileSpreadsheet className="mr-1.5 h-4 w-4" />Import</Button><ExportActions label="Inventory" rows={exportData} /><Button variant="outline" size="sm" onClick={() => setPurchasing(rows[0] ?? null)} disabled={!rows.length}>Record purchase</Button><Button size="sm" onClick={() => setEditing({ name: "", category: "General", sku: "", quantity: 0, unit: "each", supplier_id: "", notes: "" })}><Plus className="mr-1.5 h-4 w-4" />Add stock item</Button></>} />
    <p className="mb-4 text-sm text-slate-500">Purchase costs are recorded for the owner and are not shown in this workspace. Supplier bill items update stock automatically.</p>
    <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white"><table className={tableClass}><thead className="bg-slate-50 text-left text-xs uppercase text-slate-500"><tr><th className="p-3">Item</th><th className="p-3">Category</th><th className="p-3">SKU</th><th className="p-3">Supplier</th><th className="p-3 text-right">Quantity</th><th className="p-3">Unit</th><th className="p-3 text-right">Actions</th></tr></thead><tbody className="divide-y divide-slate-100">{rows.map((row) => <tr key={row.id}><td className="p-3 font-medium">{row.name}</td><td className="p-3">{row.category}</td><td className="p-3 text-xs">{row.sku || "—"}</td><td className="p-3">{suppliers.find((entry) => entry.id === row.supplier_id)?.company || "—"}</td><td className="p-3 text-right font-semibold tabular-nums">{Number(row.quantity).toLocaleString()}</td><td className="p-3">{row.unit}</td><td className="p-3"><div className="flex justify-end gap-1"><Button variant="ghost" size="sm" aria-label={`Files for ${row.name}`} onClick={() => setFiles(row)}><Paperclip className="h-4 w-4" /></Button><Button variant="outline" size="sm" onClick={() => setPurchasing(row)}>Purchase</Button><Button variant="outline" size="sm" onClick={() => setEditing(row)}>Edit</Button></div></td></tr>)}{!rows.length && <tr><td colSpan={7} className="p-8 text-center text-sm text-slate-500">No stock items yet. Add an item or record a supplier bill to begin.</td></tr>}</tbody></table></div>
    {editing && <Modal title={editing.id ? "Edit stock item" : "Add stock item"} onClose={() => setEditing(null)}><div className="grid gap-4 sm:grid-cols-2"><Field label="Product name" required value={editing.name ?? ""} onChange={(v) => setEditing({ ...editing, name: v })} /><Field label="Category" value={editing.category ?? "General"} onChange={(v) => setEditing({ ...editing, category: v })} /><Field label="SKU" value={editing.sku ?? ""} onChange={(v) => setEditing({ ...editing, sku: v })} /><Field label="Quantity on hand" type="number" value={editing.quantity ?? 0} onChange={(v) => setEditing({ ...editing, quantity: Number(v) })} /><Field label="Unit" value={editing.unit ?? "each"} onChange={(v) => setEditing({ ...editing, unit: v })} /><label className="block text-xs font-medium text-slate-600">Supplier<select value={editing.supplier_id ?? ""} onChange={(event) => setEditing({ ...editing, supplier_id: event.target.value })} className={`${inputClass} mt-1.5`}><option value="">None</option>{suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.company || supplier.name}</option>)}</select></label><label className="text-xs font-medium text-slate-600 sm:col-span-2">Notes<textarea value={editing.notes ?? ""} onChange={(event) => setEditing({ ...editing, notes: event.target.value })} rows={2} className={`${inputClass} mt-1.5`} /></label></div><div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button><Button disabled={busy} onClick={() => void saveItem()}>{busy ? "Saving…" : "Save stock item"}</Button></div></Modal>}
    {purchasing && <StockPurchaseModal item={purchasing} suppliers={suppliers} onClose={() => setPurchasing(null)} onSaved={async () => { setPurchasing(null); await onReload(); }} />}
    {files && <FilePanel module="inventory" recordId={files.id} recordLabel={files.name} onClose={() => setFiles(null)} />}
    {importing && <ImportDialog title="Import inventory" onClose={() => setImporting(false)} requiredFields={["name", "quantity"]} existingKeys={rows.map((row) => row.name)} getKey={(row) => String(row.name ?? "")} onImport={importInventory} />}
  </>;
}

function StockPurchaseModal({ item, suppliers, onClose, onSaved }: { item: InventoryItem; suppliers: Supplier[]; onClose: () => void; onSaved: () => Promise<void> }) {
  const [quantity, setQuantity] = useState(1);
  const [unitCost, setUnitCost] = useState(0);
  const [date, setDate] = useState(dateToday());
  const [supplierId, setSupplierId] = useState(item.supplier_id ?? "");
  const [description, setDescription] = useState(item.name);
  const [busy, setBusy] = useState(false);
  async function save() {
    if (!(quantity > 0) || !(unitCost >= 0)) return toast.error("Quantity and purchase cost must be valid.");
    setBusy(true);
    const { error } = await supabase.from("inventory_purchase_events").insert({ item_id: item.id, supplier_id: supplierId || null, purchase_date: date, quantity, unit_cost: unitCost, description });
    setBusy(false);
    if (error) return toast.error("Could not record this stock purchase.");
    toast.success("Stock increased; purchase cost is available to the owner.");
    await onSaved();
  }
  return <Modal title={`Record purchase · ${item.name}`} onClose={onClose}><div className="grid gap-4 sm:grid-cols-2"><Field label="Quantity" type="number" value={quantity} onChange={(v) => setQuantity(Number(v))} /><Field label="Purchase unit cost" type="number" value={unitCost} onChange={(v) => setUnitCost(Number(v))} /><Field label="Purchase date" type="date" value={date} onChange={setDate} /><label className="block text-xs font-medium text-slate-600">Supplier<select value={supplierId} onChange={(event) => setSupplierId(event.target.value)} className={`${inputClass} mt-1.5`}><option value="">Select supplier</option>{suppliers.map((supplier) => <option key={supplier.id} value={supplier.id}>{supplier.company || supplier.name}</option>)}</select></label><Field label="Description" value={description} onChange={setDescription} /></div><div className="mt-5 flex justify-end gap-2"><Button variant="outline" onClick={onClose}>Cancel</Button><Button disabled={busy} onClick={() => void save()}>{busy ? "Saving…" : "Save purchase"}</Button></div></Modal>;
}

export function EmployeePortal({ username, userId, onLogout }: EmployeePortalProps) {
  const [active, setActive] = useState<EmployeeModule>("suppliers");
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [bills, setBills] = useState<Bill[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [cash, setCash] = useState<CashTransaction[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  async function reload() {
    const [supplierResult, billResult, expenseResult, cashResult, inventoryResult] = await Promise.all([
      supabase.from("suppliers").select("*").order("company").order("name"),
      supabase.from("employee_supplier_bills").select("*").order("date", { ascending: false }),
      supabase.from("expenses").select("*").order("date", { ascending: false }),
      supabase.from("cash_transactions").select("*").order("date", { ascending: false }),
      supabase.from("inventory_items").select("*").order("name"),
    ]);
    const failed = [supplierResult.error, billResult.error, expenseResult.error, cashResult.error, inventoryResult.error].some(Boolean);
    if (failed) toast.error("Some employee records could not be refreshed.");
    setSuppliers((supplierResult.data ?? []) as Supplier[]);
    setBills((billResult.data ?? []) as Bill[]);
    setExpenses((expenseResult.data ?? []) as Expense[]);
    setCash((cashResult.data ?? []) as CashTransaction[]);
    setInventory((inventoryResult.data ?? []) as InventoryItem[]);
    setLoading(false);
  }
  useEffect(() => { void reload(); }, []);

  const currentMonth = new Date().toISOString().slice(0, 7);
  const monthlyExpenses = expenses.filter((entry) => entry.date.startsWith(currentMonth)).reduce((sum, entry) => sum + Number(entry.amount) + Number(entry.tax_amount), 0);
  const cashBalance = cash.reduce((sum, row) => sum + (row.kind === "receipt" ? Number(row.amount) : -Number(row.amount)), 0);
  const outstanding = bills.reduce((sum, bill) => sum + Number(bill.balance || 0), 0);
  const title = MODULES.find((module) => module.id === active)?.label ?? "Suppliers";

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3"><div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-[#0b1a3a] font-bold text-white">ET</div><div className="min-w-0"><h1 className="truncate text-base font-bold">Evertech Corporation</h1><p className="text-xs text-slate-500">Employee workspace</p></div></div>
          <div className="flex items-center gap-3"><span className="hidden text-sm text-slate-600 sm:inline">{username}</span><Button variant="outline" size="sm" onClick={onLogout}><LogOut className="mr-1.5 h-4 w-4" />Sign out</Button></div>
        </div>
      </header>
      <div className="mx-auto grid max-w-[1500px] lg:grid-cols-[230px_minmax(0,1fr)]">
        <aside className="border-b border-slate-200 bg-white p-3 lg:min-h-[calc(100vh-73px)] lg:border-b-0 lg:border-r lg:p-4">
          <div className="mb-3 flex items-center gap-2 px-2 text-xs font-semibold uppercase text-slate-400"><LayoutDashboard className="h-4 w-4" />Workspace</div>
          <nav className="flex gap-1 overflow-x-auto lg:flex-col" aria-label="Employee modules">{MODULES.map(({ id, label, icon: Icon }) => <button key={id} type="button" aria-current={active === id ? "page" : undefined} onClick={() => setActive(id)} className={`flex shrink-0 items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm font-medium transition ${active === id ? "bg-blue-600 text-white" : "text-slate-600 hover:bg-slate-100"}`}><Icon className="h-4 w-4" />{label}</button>)}</nav>
          <div className="mt-8 hidden rounded-md border border-slate-200 bg-slate-50 p-3 text-xs leading-5 text-slate-500 lg:block"><Building2 className="mb-2 h-4 w-4 text-slate-400" />Records entered here appear in the owner’s accounting workspace.</div>
        </aside>
        <main className="min-w-0 p-4 sm:p-6 lg:p-8">
          <div className="mb-6 flex items-end justify-between"><div><p className="text-xs font-semibold uppercase text-blue-700">Operations</p><h2 className="mt-1 text-2xl font-bold">{title}</h2></div><Button variant="outline" size="sm" onClick={() => void reload()}>Refresh</Button></div>
          <div className="mb-7 grid grid-cols-2 gap-3 xl:grid-cols-4">
            <Summary label="Supplier balances" value={moneyTotal(outstanding)} detail={`${bills.length} bills`} />
            <Summary label="Expenses this month" value={moneyTotal(monthlyExpenses)} detail={`${expenses.filter((entry) => entry.date.startsWith(currentMonth)).length} entries`} />
            <Summary label="Cash in hand" value={moneyTotal(cashBalance)} detail={`${cash.length} transactions`} />
            <Summary label="Stock on hand" value={inventory.reduce((sum, item) => sum + Number(item.quantity), 0).toLocaleString()} detail={`${inventory.length} items`} />
          </div>
          {loading ? <div className="rounded-lg border border-slate-200 bg-white p-10 text-center text-sm text-slate-500">Loading records…</div> : <div className="min-w-0">{active === "suppliers" && <SupplierModule rows={suppliers} onReload={reload} />}{active === "supplier-bills" && <SupplierBillsModule bills={bills} suppliers={suppliers} onReload={reload} />}{active === "expenses" && <ExpenseModule rows={expenses} onReload={reload} />}{active === "cash" && <CashModule rows={cash} onReload={reload} />}{active === "inventory" && <InventoryModule rows={inventory} suppliers={suppliers} onReload={reload} />}</div>}
          <footer className="mt-10 border-t border-slate-200 pt-4 text-xs text-slate-400">Employee workspace · supplier balances and purchase records sync to accounting</footer>
        </main>
      </div>
    </div>
  );
}

function Summary({ label, value, detail }: { label: string; value: string; detail: string }) {
  return <div className="min-w-0 rounded-lg border border-slate-200 bg-white p-4"><div className="truncate text-xs font-medium text-slate-500">{label}</div><div className="mt-2 break-words text-lg font-bold tabular-nums text-slate-900">{value}</div><div className="mt-1 text-xs text-slate-400">{detail}</div></div>;
}