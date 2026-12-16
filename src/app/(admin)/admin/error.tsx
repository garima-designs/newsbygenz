"use client";

import Link from "next/link";
import { useEffect } from "react";
import { RefreshCw } from "lucide-react";
import { Logo } from "@/components/brand/Logo";

interface AdminErrorProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function AdminError({ error, reset }: AdminErrorProps) {
  useEffect(() => {
    console.error("[Admin Error Boundary]", error);
  }, [error]);

  const isDbError = /Mongo|ENOTFOUND|EAI_AGAIN|ETIMEDOUT|ECONNRESET|connection/i.test(
    error.message || ""
  );

  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 py-12 text-center">
      <div className="w-full max-w-md rounded-2xl border border-border bg-[var(--admin-card)] p-8 shadow-glass">
        <div className="mb-5 flex justify-center">
          <Logo variant="horizontal" width={140} priority />
        </div>
        <h1 className="font-heading text-xl font-bold text-text">
          {isDbError ? "Database Connection Interrupted" : "Unable to Load Admin View"}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {isDbError
            ? "Could not reach MongoDB Atlas right now. Your published stories and data are safe — retry in a moment."
            : "An unexpected error occurred while loading this dashboard view."}
        </p>

        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-2 rounded-xl bg-brand-blue px-4 py-2 text-xs font-semibold text-on-brand hover:opacity-95"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Retry Connection</span>
          </button>
          <Link
            href="/admin"
            className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text hover:bg-[var(--admin-card-subtle)]"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    </div>
  );
}
