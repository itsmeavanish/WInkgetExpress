import { createFileRoute, redirect, Outlet } from "@tanstack/react-router";
import { BottomNav } from "@/components/layout/BottomNav";
import { mockAuth } from "@/lib/mockAuth";

export const Route = createFileRoute("/_authenticated")({
  beforeLoad: () => {
    if (typeof window !== "undefined" && !mockAuth.isAuthenticated()) {
      throw redirect({ to: "/login" });
    }
  },
  component: AuthLayout,
});

function AuthLayout() {
  return (
    <>
      <Outlet />
      <BottomNav />
    </>
  );
}
