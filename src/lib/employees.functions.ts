import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { isValidEmployeeUsername, normalizeEmployeeUsername } from "./employee-auth";

const employeeInput = z.object({
  username: z.string().trim().min(3).max(32),
  password: z.string().min(8).max(128),
});

async function requireOwner(supabase: Parameters<Parameters<typeof requireSupabaseAuth>[0]>[0] extends never ? never : unknown, userId: string) {
  const client = supabase as { rpc: (name: "has_app_role", args: { _user_id: string; _role: "owner" }) => Promise<{ data: boolean | null; error: unknown }> };
  const { data: isOwner, error } = await client.rpc("has_app_role", { _user_id: userId, _role: "owner" });
  if (error || !isOwner) throw new Error("Not authorized.");
}

export const createEmployeeAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => employeeInput.parse(input))
  .handler(async ({ data, context }) => {
    await requireOwner(context.supabase, context.userId);
    const username = normalizeEmployeeUsername(data.username);
    if (!isValidEmployeeUsername(username)) throw new Error("Enter a valid employee username.");

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email: `${username}@staff.evertechcorp.com`,
      password: data.password,
      email_confirm: true,
    });
    if (createError || !created.user) throw new Error("Could not create that employee account.");

    const { error: profileError } = await supabaseAdmin.from("profiles").insert({
      id: created.user.id,
      username,
    });
    if (profileError) {
      await supabaseAdmin.auth.admin.deleteUser(created.user.id);
      throw new Error("Could not save the employee account.");
    }

    const { error: roleError } = await supabaseAdmin.from("user_roles").insert({
      user_id: created.user.id,
      role: "employee",
    });
    if (roleError) {
      await supabaseAdmin.auth.admin.deleteUser(created.user.id);
      throw new Error("Could not assign employee access.");
    }

    return { id: created.user.id, username };
  });

export const removeEmployeeAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({ userId: z.string().uuid() }).parse(input))
  .handler(async ({ data, context }) => {
    await requireOwner(context.supabase, context.userId);
    const { data: roles, error: roleError } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", data.userId);
    if (roleError || !roles?.some((entry) => entry.role === "employee")) {
      throw new Error("Employee account not found.");
    }

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.auth.admin.deleteUser(data.userId);
    if (error) throw new Error("Could not remove that employee account.");
    return { removed: true };
  });