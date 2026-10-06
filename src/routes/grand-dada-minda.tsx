import { createFileRoute, Outlet } from "@tanstack/react-router";
import { requireSession } from "@/lib/auth";

export const Route = createFileRoute("/grand-dada-minda")({
  ssr: false,
  beforeLoad: requireSession,
  component: PrivatePortalLayout,
});

function PrivatePortalLayout() {
  return <Outlet />;
}