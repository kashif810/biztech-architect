import { useEffect, useState } from "react";
import { redirect, useNavigate } from "@tanstack/react-router";
import { LogOut } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

/** Client-side owner gate for the private catalog and accounting portals. */
export async function requireSession(ctx?: { location?: { href?: string; pathname?: string } }) {
  const { data, error } = await supabase.auth.getUser();
  if (error || !data.user) {
    const next = ctx?.location?.href ?? ctx?.location?.pathname;
    throw redirect({ to: "/login", search: next ? { next } : {} });
  }
  const { data: roles, error: roleError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", data.user.id);
  if (!roleError && roles?.some((entry) => entry.role === "employee")) {
    throw redirect({ to: "/Acc" });
  }
  if (roleError || !roles?.some((entry) => entry.role === "owner")) {
    throw redirect({ to: "/login", search: {} });
  }
  return { user: data.user };
}

export function useSessionEmail() {
  const [email, setEmail] = useState<string | null>(null);
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email ?? null));
  }, []);
  return email;
}

export function LogoutButton({ className = "", showEmail = true }: { className?: string; showEmail?: boolean }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const email = useSessionEmail();
  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/login", search: {}, replace: true });
  }
  return (
    <div className={`flex items-center gap-3 ${className}`}>
      {showEmail && email && <span className="text-xs opacity-70 truncate max-w-[180px]">{email}</span>}
      <button
        onClick={signOut}
        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-current/30 text-xs font-semibold hover:opacity-80"
      >
        <LogOut className="h-3.5 w-3.5" />
        Log out
      </button>
    </div>
  );
}