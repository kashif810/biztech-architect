import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { quotationTaxSummary } from "./quotation-tax";

// Document-only print palette, independent of browser styles and screen scaling.
const ink = { brand: [11, 26, 58], text: [25, 30, 38], muted: [90, 100, 112], rule: [180, 188, 198], paper: [255, 255, 255], accent: [44, 120, 184], subtle: [241, 245, 249], row: [226, 232, 240] } as const;
type Line = { description: string; detail?: string; quantity: number; unit_price: number; amount: number; tax_rate?: number | null };
type Document = { number: string; date: string; valid_until?: string; due_date?: string; po_number?: string; currency?: string; customer_snapshot?: Record<string, string>; subtotal: number; tax_rate: number; tax_amount: number; total: number; terms?: string; expected_delivery?: string; delivery_address?: string; notes?: string };
type Settings = { company_name?: string; address?: string; phone?: string; email?: string; website?: string; ntn?: string; strn?: string; bank_details?: string };
type Image = { data: string; ratio: number };
export type DocumentImages = { logo?: Image; letterhead?: Image; signature?: Image; stamp?: Image };

// Built-in PDF fonts support Latin text; normalize punctuation and use printable Rs.
const text = (value: unknown) => String(value ?? "").replace(/[\u2010-\u2015]/g, "-").replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\u00d7/g, "x").replace(/\u20a8/g, "Rs").replace(/[^\x20-\x7e\n\r\t\u00a0-\u00ff]/g, "");

export function createDocumentPdf({ doc, items, settings, kind, proforma = false, letterhead = false, images = {} }: { doc: Document; items: Line[]; settings: Settings; kind: "quotation" | "invoice" | "purchase-order"; proforma?: boolean; letterhead?: boolean; images?: DocumentImages }) {
  const pdf = new jsPDF({ unit: "pt", format: "a4", compress: true });
  pdf.setDisplayMode("fullpage", "single", null);
  const width = pdf.internal.pageSize.getWidth();
  const height = pdf.internal.pageSize.getHeight();
  const margin = 32;
  const usable = width - margin * 2;
  const purchaseOrder = kind === "purchase-order";
  const quotation = (kind === "quotation" && !proforma) || purchaseOrder;
  const title = purchaseOrder ? "PURCHASE ORDER" : quotation ? "QUOTATION" : proforma ? "PRO FORMA INVOICE" : "SALES TAX INVOICE";
  const currency = doc.currency || "PKR";
  const money = (value: number) => `${currency === "USD" ? "$" : "Rs"}${Number(value || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const date = (value?: string) => value ? new Date(value).toLocaleDateString(quotation ? "en-US" : "en-GB", quotation ? { year: "numeric", month: "long", day: "numeric" } : undefined) : "-";
  const company = settings.company_name || "Evertech Corporation";
  pdf.setProperties({ title: `${title} ${doc.number}`, author: company });
  let y = margin;
  function write(value: unknown, x: number, top: number, size = 10, bold = false, maxWidth = usable, align: "left" | "center" | "right" = "left") {
    pdf.setFont("helvetica", bold ? "bold" : "normal");
    pdf.setFontSize(size);
    pdf.setTextColor(...ink.text);
    const lines = pdf.splitTextToSize(text(value), maxWidth) as string[];
    pdf.text(lines, x, top, { align, lineHeightFactor: 1.35 });
    return lines.length * size * 1.35;
  }
  function room(required: number) {
    if (y + required > height - 56) {
      pdf.addPage();
      y = 48;
      write(`${title} ${doc.number} - continued`, margin, 28, 9, true);
    }
  }
  function table(options: Parameters<typeof autoTable>[1]) {
    autoTable(pdf, { margin: { left: margin, right: margin, top: 48, bottom: 56 }, styles: { font: "helvetica", fontSize: 9, cellPadding: 6, overflow: "linebreak", textColor: [...ink.text], lineColor: [...ink.rule], lineWidth: 0.4 }, headStyles: { fillColor: [...ink.brand], textColor: [...ink.paper], fontStyle: "bold" }, rowPageBreak: "avoid", theme: "grid", ...options });
    const final = (pdf as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable;
    y = (final?.finalY ?? y) + 16;
  }
  if (letterhead && images.letterhead) {
    const h = Math.min(150, width / images.letterhead.ratio);
    pdf.addImage(images.letterhead.data, "PNG", 0, 0, width, h);
    y = h + 24;
  }
  if (quotation) {
    if (!letterhead) {
      pdf.setFillColor(...ink.brand);
      pdf.roundedRect(margin, y, 48, 48, 5, 5, "F");
      if (images.logo) pdf.addImage(images.logo.data, "PNG", margin + 7.5, y + 7.5, 33, 33);
      const nameX = margin + 60;
      pdf.setFont("helvetica", "bold");
      pdf.setFontSize(18);
      const nameSize = Math.min(18, 18 * 235 / Math.max(235, pdf.getTextWidth(text(company))));
      write(company, nameX, y + 21, nameSize, true, 235);
      pdf.setTextColor(...ink.brand);
      pdf.setCharSpace(1.4);
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(7);
      pdf.text("DELIVERING FUTURE", nameX, y + 36);
      pdf.setCharSpace(0);
      write(title, width - margin, y + 23, purchaseOrder ? 21 : 28, true, 210, "right");
      pdf.setTextColor(...ink.brand);
      const contactTop = y + 48;
      pdf.setFont("helvetica", "normal");
      pdf.setFontSize(9);
      const addressLines = pdf.splitTextToSize("Office #28, 4th Floor, Hafeez Centre, Gulberg III\nLahore 54660, Pakistan\n+92 325 5024236\nsales@evertechcorp.com\nwww.evertechcorp.com", 255) as string[];
      pdf.setTextColor(...ink.muted);
      pdf.text(addressLines, width - margin, contactTop, { align: "right", lineHeightFactor: 1.5 });
      y = contactTop + addressLines.length * 13.5 + 12;
    } else { write(title, width - margin, y, 22, true, usable, "right"); y += 26; }
    pdf.setDrawColor(...ink.accent);
    pdf.setLineWidth(2);
    pdf.line(margin, y, width - margin, y);
    y += 30;
  } else {
    y += write(company.toUpperCase(), width / 2, y + 16, 20, true, usable, "center") + 12;
    y += write([settings.address, [settings.phone && `Tel: ${settings.phone}`, settings.email].filter(Boolean).join("  "), [settings.ntn && `NTN: ${settings.ntn}`, settings.strn && `STRN: ${settings.strn}`].filter(Boolean).join("  ")].filter(Boolean).join("\n"), width / 2, y, 9, false, usable, "center") + 10;
    y += write(title, width / 2, y, 16, true, usable, "center") + 8;
    if (proforma) y += write("Advance payment required - this is not a tax invoice.", width / 2, y, 9, false, usable, "center") + 8;
  }
  const customer = doc.customer_snapshot || {};
  const customerText = [customer.company || customer.name || "-", customer.company && customer.name, customer.address, [customer.city, customer.country].filter(Boolean).join(", "), customer.phone && `Ph: ${customer.phone}`, customer.ntn && `NTN: ${customer.ntn}`, customer.strn && `STRN: ${customer.strn}`].filter(Boolean).join("\n");
  let customerH: number;
  if (quotation) {
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7);
    pdf.setTextColor(...ink.muted);
    pdf.text(purchaseOrder ? "SUPPLIER" : "BILL TO", margin, y);
    const name = customer.company || customer.name || "-";
    const nameH = write(name, margin, y + 16, 10, true, usable * 0.48);
    const remaining = [customer.company && customer.name, customer.address, [customer.city, customer.country].filter(Boolean).join(", "), customer.phone && `Ph: ${customer.phone}`].filter(Boolean).join("\n");
    customerH = 16 + nameH + (remaining ? write(remaining, margin, y + 16 + nameH, 10, false, usable * 0.48) : 0);
  } else customerH = write(customerText, margin, y, 10, false, usable * 0.5);
  const meta = [[purchaseOrder ? "Order Number:" : quotation ? "Estimate Number:" : "Invoice Number:", doc.number], [purchaseOrder ? "Order Date:" : quotation ? "Estimate Date:" : "Date:", date(doc.date)], ...(purchaseOrder && doc.expected_delivery ? [["Delivery Date:", date(doc.expected_delivery)]] : []), ...(quotation && doc.valid_until ? [["Valid Until:", date(doc.valid_until)]] : []), ...(!quotation ? [["P.O #:", doc.po_number || "-"], ["Due:", date(doc.due_date)]] : []), [`Grand Total (${currency}):`, money(doc.total)]];
  let metaY = y;
  for (const [label, value] of meta) {
    const totalRow = quotation && label.startsWith("Grand Total");
    if (totalRow) { pdf.setFillColor(...ink.subtle); pdf.rect(width - margin - 240, metaY - 10, 240, 22, "F"); }
    const leftH = quotation ? write(label, width - margin - 121, metaY, 10, true, 119, "right") : write(label, width - margin - 230, metaY, 9, true, 108);
    const rightH = quotation ? write(value, width - margin - 112, metaY, 10, totalRow, 112) : write(value, width - margin, metaY, 9, false, 116, "right");
    metaY += Math.max(leftH, rightH) + 4;
  }
  y = Math.max(y + customerH, metaY) + (quotation ? 26 : 18);
  const rate = (item: Line) => Number(item.tax_rate ?? doc.tax_rate) || 0;
  const tax = (item: Line) => +(Number(item.amount) * rate(item) / 100).toFixed(2);
  if (quotation) {
    table({ startY: y, theme: "plain", styles: { font: "helvetica", fontSize: 9, cellPadding: { top: 10, bottom: 10, left: 9, right: 9 }, overflow: "linebreak", textColor: [...ink.text], lineWidth: 0 }, headStyles: { fillColor: [...ink.brand], textColor: [...ink.paper], fontStyle: "bold", cellPadding: { top: 8, bottom: 8, left: 9, right: 9 } }, head: [["Item", "Description", "Quantity", "Price", "Amount"]], body: items.map(it => [text(it.description), text(it.detail || "-"), String(it.quantity), money(it.unit_price), money(it.amount)]), columnStyles: { 0: { cellWidth: 156, fontStyle: "bold" }, 1: { cellWidth: usable - 384, textColor: [...ink.muted], fontSize: 8.5 }, 2: { cellWidth: 60, halign: "center" }, 3: { cellWidth: 84, halign: "right" }, 4: { cellWidth: 84, halign: "right" } }, didDrawCell: (data) => { if (data.section === "body") { pdf.setDrawColor(...ink.row); pdf.setLineWidth(0.5); pdf.line(data.cell.x, data.cell.y + data.cell.height, data.cell.x + data.cell.width, data.cell.y + data.cell.height); } } });
    y += 6;
    const totals = [["Subtotal:", money(doc.subtotal)], ...quotationTaxSummary(items, doc.tax_rate).map(({ rate, amount }) => [`${rate === 5 ? "PRA" : "GST"} ${rate}%:`, money(amount)]), [`Grand Total (${currency}):`, money(doc.total)]];
    room(totals.length * 24 + 12);
    for (let i = 0; i < totals.length; i++) {
      const bold = i === totals.length - 1;
      if (bold) { y += 4; pdf.setDrawColor(...ink.brand); pdf.setLineWidth(0.6); pdf.line(width - margin - 215, y - 12, width - margin, y - 12); }
      write(totals[i][0], width - margin - 215, y, 10, bold, 110);
      write(totals[i][1], width - margin, y, 10, true, 100, "right");
      y += 22;
    }
    y += 18;
  } else {
    table({ startY: y, head: [["Sr. No.", "Description", "Qty", `Unit Price (${currency})`, `Taxable Value (${currency})`, "GST / PRA", `Total Amount (${currency})`]], body: items.map((it, i) => [String(i + 1), text([it.description, it.detail].filter(Boolean).join("\n")), String(it.quantity), money(it.unit_price), money(it.amount), `${money(tax(it))}\n${rate(it) === 5 ? "PRA" : "GST"} ${rate(it)}%`, money(Number(it.amount) + tax(it))]), foot: [["TOTAL", "", String(items.reduce((s, it) => s + Number(it.quantity), 0)), money(items.reduce((s, it) => s + Number(it.unit_price), 0)), money(doc.subtotal), money(doc.tax_amount), money(doc.total)]], showFoot: "lastPage", headStyles: { fillColor: [...ink.paper], textColor: [...ink.text], lineColor: [...ink.text], lineWidth: 0.6 }, footStyles: { fillColor: [...ink.paper], textColor: [...ink.text] }, columnStyles: { 0: { cellWidth: 28, halign: "center" }, 1: { cellWidth: usable - 318 }, 2: { cellWidth: 28, halign: "center" }, 3: { cellWidth: 64, halign: "center" }, 4: { cellWidth: 66, halign: "center" }, 5: { cellWidth: 62, halign: "center" }, 6: { cellWidth: 70, halign: "center" } } });
  }
  function paragraph(label: string, content?: string) {
    if (!content) return;
    room(42);
    y += write(label, margin, y, 10, true) + 5;
    pdf.setFont("helvetica", "normal"); pdf.setFontSize(9);
    const lines = pdf.splitTextToSize(text(content), usable) as string[];
    for (const line of lines) { room(14); write(line, margin, y, 9); y += 13; }
    y += 16;
  }
  if (!quotation) paragraph("Bank Details", settings.bank_details);
  if (purchaseOrder) { paragraph("Delivery Address", doc.delivery_address); paragraph("Notes", doc.notes); }
  paragraph("Notes / Terms", doc.terms);
  if (purchaseOrder) { room(65); y += 24; write("Authorised by: ________________________", margin, y, 10); }
  if (!quotation) {
    room(92);
    if (images.signature) pdf.addImage(images.signature.data, "PNG", margin, y, 90, Math.min(45, 90 / images.signature.ratio));
    write("Authorised Signatory", margin, y + 60, 8);
    if (images.stamp) pdf.addImage(images.stamp.data, "PNG", margin + 105, y - 5, 70, 70 / images.stamp.ratio);
  }
  const pages = pdf.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    pdf.setPage(page);
    if (!quotation && page === pages) write("This is a computer-generated Sales Tax Invoice. It is valid without a handwritten signature or physical company stamp.", width / 2, height - 32, 7, false, usable, "center");
    write(`${page} / ${pages}`, width - margin, height - 16, 8, false, 70, "right");
  }
  return { pdf, filename: `${purchaseOrder ? "PurchaseOrder" : proforma ? "ProForma" : quotation ? "Quotation" : "Invoice"}-${String(doc.number).replace(/\//g, "-")}.pdf` };
}