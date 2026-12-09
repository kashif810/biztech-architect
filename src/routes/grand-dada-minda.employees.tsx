import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, UserPlus, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { requireSession } from "@/lib/auth";
import { createEmployeeAccount, removeEmployeeAccount } from "@/lib/employees.functions";
import { isValidEmployeeUsername, normalizeEmployeeUsername } from "@/lib/employee-auth";
import { toast } from "sonner";

export const Route = createFileRoute("/grand-dada-minda/employees")({
  ssr: false,
  beforeLoad: requireSession,
  head: () => ({ meta: [
    { title: "Employee Access & Activity — Evertech Corporation" },
    { name: "description", content: "Owner-only employee access and activity history." },
    { property: "og:title", content: "Employee Access & Activity — Evertech Corporation" },
    { property: "og:description", content: "Manage Evertech employee accounts and review staff activity." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: EmployeeAccessPage,
});

type Employee = { user_id: string; username: string; created_at: string };
type Activity = { id: string; actor_id: string | null; action: string; entity: string; entity_id: string | null; created_at: string };

function EmployeeAccessPage() {
  const createAccount = useServerFn(createEmployeeAccount);
  const removeAccount = useServerFn(removeEmployeeAccount);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [activity, setActivity] = useState<Activity[]>([]);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const employeeIds = useMemo(() => new Set(employees.map((employee) => employee.user_id)), [employees]);

  async function load() {
    setLoading(true);
    const { data: roles, error: rolesError } = await supabase.from("user_roles").select("user_id, created_at").eq("role", "employee").order("created_at", { ascending: false });
    if (rolesError) { toast.error("Could not load employee accounts."); setLoading(false); return; }
    const ids = (roles ?? []).map((role) => role.user_id);
    const [profileResult, activityResult] = await Promise.all([
      ids.length ? supabase.from("profiles").select("id, username").in("id", ids) : Promise.resolve({ data: [], error: null }),
      supabase.from("employee_activity").select("id, actor_id, action, entity, entity_id, created_at").order("created_at", { ascending: false }).limit(200),
    ]);
    if (profileResult.error || activityResult.error) toast.error("Could not load all employee activity.");
    const usernames = new Map((profileResult.data ?? []).map((profile) => [profile.id, profile.username]));
    setEmployees((roles ?? []).map((role) => ({ user_id: role.user_id, username: usernames.get(role.user_id) ?? "Employee", created_at: role.created_at })));
    setActivity((activityResult.data ?? []) as Activity[]);
    setLoading(false);
  }
  useEffect(() => { void load(); }, []);

  async function create(event: React.FormEvent) {
    event.preventDefault();
    const normalized = normalizeEmployeeUsername(username);
    if (!isValidEmployeeUsername(normalized)) return toast.error("Use 3–32 letters, numbers, dots, underscores or hyphens.");
    if (employees.some((employee) => employee.username === normalized)) return toast.error("That username already exists.");
    setBusy(true);
    try {
      await createAccount({ data: { username: normalized, password } });
      toast.success("Employee account created.");
      setUsername("");
      setPassword("");
      await load();
    } catch {
      toast.error("Could not create that account. The username may already be in use.");
    } finally { setBusy(false); }
  }

  async function remove(employee: Employee) {
    if (!window.confirm(`Remove employee access for ${employee.username}? Their account will be deleted.`)) return;
    setBusy(true);
    try {
      await removeAccount({ data: { userId: employee.user_id } });
      toast.success("Employee account removed.");
      await load();
    } catch {
      toast.error("Could not remove that employee account.");
    } finally { setBusy(false); }
  }

  const employeeActivity = activity.filter((entry) => entry.actor_id && employeeIds.has(entry.actor_id));
  const usernameById = new Map(employees.map((employee) => [employee.user_id, employee.username]));
  return (
    <main className="min-h-screen bg-slate-50 px-4 py-6 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <div className="mb-7 flex flex-wrap items-center justify-between gap-3"><div><Link to="/grand-dada-minda" className="mb-3 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-blue-700"><ArrowLeft className="h-4 w-4" />Back to Admin</Link><h1 className="text-2xl font-bold">Employee access</h1><p className="mt-1 text-sm text-slate-500">Create accounts and review activity across the employee workspace.</p></div><Link to="/grand-dada-minda/operations" className="text-sm font-semibold text-blue-700 hover:underline">Cash &amp; Stock →</Link></div>
        <div className="grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
          <section className="rounded-lg border border-slate-200 bg-white p-5"><div className="mb-4 flex items-center gap-2"><UserPlus className="h-5 w-5 text-blue-700" /><h2 className="font-semibold">Create employee account</h2></div><form onSubmit={create} className="space-y-4"><label className="block text-xs font-medium text-slate-600">Username<input required autoComplete="off" value={username} onChange={(event) => setUsername(event.target.value)} className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500" /></label><label className="block text-xs font-medium text-slate-600">Temporary password<input required type="password" autoComplete="new-password" minLength={8} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500" /></label><p className="text-xs leading-5 text-slate-500">The password is used only to create the account and is never saved in the employee profile or shown in activity history.</p><Button type="submit" disabled={busy}><UserPlus className="mr-2 h-4 w-4" />{busy ? "Creating…" : "Create account"}</Button></form></section>
          <section className="rounded-lg border border-slate-200 bg-white p-5"><div className="mb-4 flex items-center gap-2"><Users className="h-5 w-5 text-blue-700" /><h2 className="font-semibold">Employee accounts</h2></div>{loading ? <p className="py-8 text-center text-sm text-slate-500">Loading…</p> : employees.length ? <div className="divide-y divide-slate-100">{employees.map((employee) => <div key={employee.user_id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><div className="font-semibold">{employee.username}</div><div className="text-xs text-slate-500">Created {new Date(employee.created_at).toLocaleDateString()}</div></div><Button variant="outline" size="sm" disabled={busy} onClick={() => void remove(employee)}>Remove access</Button></div>)}</div> : <p className="py-8 text-center text-sm text-slate-500">No employee accounts yet.</p>}</section>
        </div>
        <section className="mt-6 rounded-lg border border-slate-200 bg-white p-5"><div className="mb-4 flex items-center justify-between gap-3"><div><h2 className="font-semibold">Recent employee activity</h2><p className="mt-1 text-xs text-slate-500">Changes to suppliers, bills, payments, expenses, cash and inventory.</p></div><span className="text-xs text-slate-400">Latest {employeeActivity.length}</span></div><div className="overflow-x-auto"><table className="w-full min-w-[620px] text-sm"><thead className="border-b border-slate-200 text-left text-xs uppercase text-slate-500"><tr><th className="p-3">When</th><th className="p-3">Employee</th><th className="p-3">Change</th><th className="p-3">Record</th></tr></thead><tbody className="divide-y divide-slate-100">{employeeActivity.map((entry) => <tr key={entry.id}><td className="p-3 text-xs">{new Date(entry.created_at).toLocaleString()}</td><td className="p-3">{entry.actor_id ? usernameById.get(entry.actor_id) ?? "Employee" : "—"}</td><td className="p-3 capitalize">{entry.action} · {entry.entity.replaceAll("_", " ")}</td><td className="p-3 font-mono text-xs text-slate-500">{entry.entity_id?.slice(0, 8) ?? "—"}</td></tr>)}{!employeeActivity.length && !loading && <tr><td colSpan={4} className="p-8 text-center text-sm text-slate-500">No employee activity recorded yet.</td></tr>}</tbody></table></div></section>
      </div>
    </main>
  );
}