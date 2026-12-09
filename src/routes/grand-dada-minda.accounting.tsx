import { createFileRoute, Outlet, Link, useRouterState } from "@tanstack/react-router";
import { LayoutGrid, Users, Truck, FileText, Receipt, Wallet, Settings, ClipboardList, BookOpen, CreditCard, ArrowLeft, Percent, CalendarDays, Boxes } from "lucide-react";
import { requireSession, LogoutButton } from "@/lib/auth";

export const Route = createFileRoute("/grand-dada-minda/accounting")({
  ssr: false,
  beforeLoad: requireSession,
  head: () => ({ meta: [{"title": "Accounting Suite — Evertech Corporation"}, {"name": "description", "content": "Private Evertech Corporation accounting suite."}, {"property": "og:title", "content": "Accounting Suite — Evertech Corporation"}, {"property": "og:description", "content": "Private Evertech Corporation accounting suite."}, {"property": "og:type", "content": "website"}, {"name": "twitter:card", "content": "summary"}, {"name": "robots", "content": "noindex"}] }),
  component: AccountingLayout,
});

const NAV = [
  { to: "/grand-dada-minda/accounting", label: "Dashboard", icon: LayoutGrid, exact: true },
  { to: "/grand-dada-minda/accounting/customers", label: "Customers", icon: Users },
  { to: "/grand-dada-minda/accounting/suppliers", label: "Suppliers", icon: Truck },
  { to: "/grand-dada-minda/accounting/purchase-orders", label: "Purchase Orders", icon: ClipboardList },
  { to: "/grand-dada-minda/accounting/quotations", label: "Quotations", icon: ClipboardList },
  { to: "/grand-dada-minda/accounting/invoices", label: "Invoices", icon: FileText },
  { to: "/grand-dada-minda/accounting/payments", label: "Payments Received", icon: Wallet },
  { to: "/grand-dada-minda/accounting/wht", label: "Withholding Tax", icon: Percent },
  { to: "/grand-dada-minda/accounting/gst", label: "Sales Tax (GST)", icon: Receipt },
  { to: "/grand-dada-minda/accounting/monthly", label: "Monthly Overview", icon: CalendarDays },


  { to: "/grand-dada-minda/accounting/bills", label: "Supplier Bills", icon: Receipt },
  { to: "/grand-dada-minda/accounting/expenses", label: "Expenses", icon: CreditCard },
  { to: "/grand-dada-minda/operations", label: "Cash & Stock", icon: Boxes },
  { to: "/grand-dada-minda/accounting/ledgers", label: "Ledgers", icon: BookOpen },
  { to: "/grand-dada-minda/accounting/settings", label: "Settings", icon: Settings },
];

function AccountingLayout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <aside className="w-64 shrink-0 bg-white border-r border-slate-200 flex flex-col">
        <div className="p-5 border-b border-slate-200">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded bg-[#0b1a3a] text-white flex items-center justify-center font-bold">ET</div>
            <div>
              <div className="font-bold text-sm">Evertech</div>
              <div className="text-[11px] text-slate-500">Accounting Suite</div>
            </div>
          </div>
        </div>
        <nav className="flex-1 p-3 space-y-1">
          {NAV.map((n) => {
            const active = n.exact ? pathname === n.to : pathname.startsWith(n.to);
            const Icon = n.icon;
            return (
              <Link key={n.to} to={n.to} className={`flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium transition ${active ? "bg-blue-600 text-white" : "text-slate-700 hover:bg-slate-100"}`}>
                <Icon className="h-4 w-4" />
                {n.label}
              </Link>
            );
          })}
        </nav>
        <div className="p-3 border-t border-slate-200">
          <Link to="/grand-dada-minda" className="flex items-center gap-3 px-3 py-2.5 rounded-md text-sm font-medium text-slate-700 hover:bg-slate-100">
            <ArrowLeft className="h-4 w-4" />
            Back to Admin
          </Link>
        </div>
        <div className="p-4 border-t border-slate-200 text-slate-600">
          <LogoutButton />
        </div>
      </aside>
      <main className="flex-1 min-w-0 overflow-x-hidden">
        <Outlet />
      </main>
    </div>
  );
}