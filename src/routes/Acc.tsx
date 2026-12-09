import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { LockKeyhole } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { EmployeePortal } from "@/components/employee/EmployeePortal";
import { employeeLoginEmail, isValidEmployeeUsername, normalizeEmployeeUsername } from "@/lib/employee-auth";
import { toast } from "sonner";

export const Route = createFileRoute("/Acc")({
  ssr: false,
  head: () => ({ meta: [
    { title: "Employee Workspace — Evertech Corporation" },
    { name: "description", content: "Private employee workspace for supplier records, bills, expenses, cash, and stock." },
    { property: "og:title", content: "Employee Workspace — Evertech Corporation" },
    { property: "og:description", content: "Sign in to the Evertech employee workspace." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
    { name: "robots", content: "noindex, nofollow" },
  ] }),
  component: EmployeeEntry,
});

type EntryState = { kind: "loading" } | { kind: "signed-out" } | { kind: "employee"; id: string; username: string };

function EmployeeEntry() {
  const [entry, setEntry] = useState<EntryState>({ kind: "loading" });
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  async function checkCurrentUser() {
    const { data: userData, error: userError } = await supabase.auth.getUser();
    if (userError || !userData.user) { setEntry({ kind: "signed-out" }); return; }
    const { data: roles, error } = await supabase.from("user_roles").select("role").eq("user_id", userData.user.id);
    if (error) { setEntry({ kind: "signed-out" }); return; }
    if (roles?.some((role) => role.role === "owner")) {
      navigate({ to: "/grand-dada-minda", replace: true });
      return;
    }
    if (!roles?.some((role) => role.role === "employee")) {
      await supabase.auth.signOut();
      setEntry({ kind: "signed-out" });
      return;
    }
    const { data: profile } = await supabase.from("profiles").select("username").eq("id", userData.user.id).maybeSingle();
    setEntry({ kind: "employee", id: userData.user.id, username: profile?.username ?? "Employee" });
  }

  useEffect(() => { void checkCurrentUser(); }, []);

  async function signIn(event: React.FormEvent) {
    event.preventDefault();
    const normalized = normalizeEmployeeUsername(username);
    if (!isValidEmployeeUsername(normalized)) return toast.error("Enter your employee username.");
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: employeeLoginEmail(normalized), password });
    setBusy(false);
    if (error) return toast.error("Username or password is incorrect.");
    const { data: userData } = await supabase.auth.getUser();
    if (!userData.user) return toast.error("Could not verify this sign-in.");
    const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", userData.user.id);
    if (roles?.some((role) => role.role === "employee")) {
      await checkCurrentUser();
      return;
    }
    await supabase.auth.signOut();
    if (roles?.some((role) => role.role === "owner")) navigate({ to: "/grand-dada-minda", replace: true });
    else toast.error("This account does not have employee access.");
  }

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    setPassword("");
    setEntry({ kind: "signed-out" });
  }

  if (entry.kind === "loading") return <main className="grid min-h-screen place-items-center bg-slate-50 text-sm text-slate-500">Checking employee access…</main>;
  if (entry.kind === "employee") return <EmployeePortal username={entry.username} userId={entry.id} onLogout={() => void signOut()} />;

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <form onSubmit={signIn} className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-7 shadow-sm">
        <div className="mb-7 flex items-center gap-3"><div className="flex h-11 w-11 items-center justify-center rounded-md bg-[#0b1a3a] text-white"><LockKeyhole className="h-5 w-5" /></div><div><h1 className="text-lg font-bold text-slate-900">Employee sign in</h1><p className="text-xs text-slate-500">Evertech Corporation · private workspace</p></div></div>
        <label className="block text-xs font-semibold text-slate-600">Username<input autoComplete="username" required value={username} onChange={(event) => setUsername(event.target.value)} className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" /></label>
        <label className="mt-4 block text-xs font-semibold text-slate-600">Password<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100" /></label>
        <Button type="submit" disabled={busy} className="mt-6 w-full">{busy ? "Signing in…" : "Sign in"}</Button>
        <p className="mt-4 text-center text-xs text-slate-500">Employee accounts are created by the owner.</p>
      </form>
    </main>
  );
}