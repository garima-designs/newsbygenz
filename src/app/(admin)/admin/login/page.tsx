import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/server/auth/guards";
import { AdminLoginForm } from "@/features/admin/components/AdminLoginForm";

export const metadata: Metadata = {
  title: "Admin Sign In",
  robots: { index: false, follow: false },
};

async function LoginGate() {
  const user = await getAuthenticatedUser().catch(() => null);
  if (user) {
    redirect("/admin");
  }
  return <AdminLoginForm />;
}

export default function AdminLoginPage(): ReactNode {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--admin-canvas)]" />}>
      <LoginGate />
    </Suspense>
  );
}
