"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Loader2, Trash2, X } from "lucide-react";

export interface AccountDeletionImpactData {
  id: string;
  name: string;
  email: string;
  slug: string;
  role: "super_admin" | "editor" | "author";
  status: "active" | "pending" | "inactive";
  publishedArticles: number;
  draftArticles: number;
  scheduledArticles: number;
  archivedArticles: number;
  totalPrimaryArticles: number;
  coAuthorArticles: number;
  mediaCount: number;
  auditCount: number;
  isLastActiveSuperAdmin: boolean;
  eligibleReassignTargets: Array<{ id: string; name: string; email: string }>;
}

interface AccountDeleteDialogProps {
  open: boolean;
  mode: "author" | "user";
  targetSummary: { id: string; name: string; email: string; role: string } | null;
  endpointBase: "/api/admin/authors" | "/api/admin/users";
  onClose: () => void;
  onDeleted: (deletedId: string, reassignedCount: number) => Promise<void> | void;
}

function AccountDeleteDialogContent({
  mode,
  targetSummary,
  endpointBase,
  onClose,
  onDeleted,
}: Omit<AccountDeleteDialogProps, "open" | "targetSummary"> & {
  targetSummary: { id: string; name: string; email: string; role: string };
}) {
  const [impact, setImpact] = useState<AccountDeletionImpactData | null>(null);
  const [loadingImpact, setLoadingImpact] = useState(true);
  const [impactError, setImpactError] = useState("");
  const [reassignToAuthorId, setReassignToAuthorId] = useState("");
  const [confirmTyped, setConfirmTyped] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`${endpointBase}/${targetSummary.id}`)
      .then(async (res) => {
        const json = (await res.json().catch(() => ({}))) as AccountDeletionImpactData & {
          error?: string;
        };
        if (!active) return;
        if (!res.ok) {
          setImpactError(json.error || "Unable to verify dependencies right now.");
          return;
        }
        setImpact(json);
      })
      .catch(() => {
        if (active) setImpactError("Network error while checking dependencies.");
      })
      .finally(() => {
        if (active) setLoadingImpact(false);
      });

    return () => {
      active = false;
    };
  }, [targetSummary.id, endpointBase]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !deleting) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [deleting, onClose]);

  const titleLabel = mode === "author" ? "Delete Author" : "Delete User";
  const needsReassign = Boolean(impact && impact.totalPrimaryArticles > 0);
  const needsConfirmText = Boolean(impact && impact.totalPrimaryArticles > 0);
  const blockedLastAdmin = Boolean(impact?.isLastActiveSuperAdmin);
  const canConfirmDelete =
    !loadingImpact &&
    !impactError &&
    !blockedLastAdmin &&
    !deleting &&
    (!needsReassign || Boolean(reassignToAuthorId)) &&
    (!needsConfirmText || confirmTyped.trim().toLowerCase() === "delete");

  async function handleConfirmDelete() {
    setDeleting(true);
    setDeleteError("");
    try {
      const res = await fetch(`${endpointBase}/${targetSummary.id}`, {
        method: "DELETE",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(reassignToAuthorId ? { reassignToAuthorId } : {}),
      });
      const json = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        reassignedArticles?: number;
        error?: string;
      };
      if (!res.ok) {
        setDeleteError(json.error || `Failed to delete ${mode}.`);
        return;
      }
      await onDeleted(targetSummary.id, Number(json.reassignedArticles ?? 0));
    } catch {
      setDeleteError("Network error while attempting deletion.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${titleLabel}: ${targetSummary.name}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !deleting) onClose();
      }}
      className="fixed inset-0 z-[90] flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
    >
      <div className="flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-border bg-[var(--admin-card)] shadow-glass">
        <div className="flex shrink-0 items-center justify-between border-b border-border px-6 py-4">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-brand-red/15 text-brand-red">
              <AlertTriangle className="h-4 w-4" />
            </span>
            <h2 className="font-heading text-lg font-bold text-text">{titleLabel}</h2>
          </div>
          <button
            type="button"
            disabled={deleting}
            aria-label="Close delete confirmation"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border text-muted hover:text-text disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-6 py-4 text-xs">
          <div className="rounded-xl border border-border bg-[var(--admin-card-subtle)] p-3.5">
            <p className="font-heading text-sm font-bold text-text">{targetSummary.name}</p>
            <p className="mt-0.5 text-muted">{targetSummary.email}</p>
            <p className="mt-1 text-[11px] font-semibold text-muted capitalize">
              Role: {targetSummary.role.replace("_", " ")}
              {impact?.slug ? ` • Profile: /author/${impact.slug}` : ""}
            </p>
          </div>

          {loadingImpact && (
            <div className="flex items-center gap-2 rounded-xl border border-border px-4 py-4 text-muted">
              <Loader2 className="h-4 w-4 animate-spin text-brand-blue" />
              <span>Checking articles, drafts, co-authors, media, and audit dependencies...</span>
            </div>
          )}

          {impactError && (
            <div className="rounded-xl border border-brand-red/35 bg-[var(--admin-status-red-bg)] p-3 text-brand-red">
              {impactError}
            </div>
          )}

          {impact && (
            <>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                <div className="rounded-xl border border-border p-3">
                  <p className="text-[11px] text-muted">Published</p>
                  <p className="mt-0.5 text-base font-bold text-text">{impact.publishedArticles}</p>
                </div>
                <div className="rounded-xl border border-border p-3">
                  <p className="text-[11px] text-muted">Drafts</p>
                  <p className="mt-0.5 text-base font-bold text-text">{impact.draftArticles}</p>
                </div>
                <div className="rounded-xl border border-border p-3">
                  <p className="text-[11px] text-muted">Scheduled</p>
                  <p className="mt-0.5 text-base font-bold text-text">{impact.scheduledArticles}</p>
                </div>
                <div className="rounded-xl border border-border p-3">
                  <p className="text-[11px] text-muted">Co-authored</p>
                  <p className="mt-0.5 text-base font-bold text-text">{impact.coAuthorArticles}</p>
                </div>
                <div className="rounded-xl border border-border p-3">
                  <p className="text-[11px] text-muted">Media Uploaded</p>
                  <p className="mt-0.5 text-base font-bold text-text">{impact.mediaCount}</p>
                </div>
                <div className="rounded-xl border border-border p-3">
                  <p className="text-[11px] text-muted">Audit Logs</p>
                  <p className="mt-0.5 text-base font-bold text-text">{impact.auditCount}</p>
                </div>
              </div>

              <p className="leading-relaxed text-muted">
                Permanent deletion removes this login account, linked public profile, and active
                sessions. Uploaded media assets and historical audit records are preserved safely
                (never cascade-deleted).
              </p>

              {blockedLastAdmin && (
                <div className="rounded-xl border border-brand-red/35 bg-[var(--admin-status-red-bg)] p-3 font-semibold text-brand-red">
                  Cannot delete the last active Super Admin account.
                </div>
              )}

              {needsReassign && !blockedLastAdmin && (
                <div className="space-y-3 rounded-xl border border-brand-red/30 bg-brand-red/5 p-3.5">
                  <p className="font-semibold text-brand-red">
                    This account owns {impact.totalPrimaryArticles} article(s). Unsafe deletion is
                    blocked until you reassign article ownership.
                  </p>
                  <div>
                    <label
                      htmlFor="reassign-author-select"
                      className="mb-1 block font-semibold text-text"
                    >
                      Reassign all {impact.totalPrimaryArticles} article(s) to *
                    </label>
                    <select
                      id="reassign-author-select"
                      value={reassignToAuthorId}
                      onChange={(e) => setReassignToAuthorId(e.target.value)}
                      className="w-full rounded-xl border border-border bg-[var(--admin-card)] px-3 py-2 text-xs text-text focus:border-brand-blue focus:outline-none"
                    >
                      <option value="">Select destination author...</option>
                      {impact.eligibleReassignTargets.map((candidate) => (
                        <option key={candidate.id} value={candidate.id}>
                          {candidate.name} ({candidate.email})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="confirm-delete-word"
                      className="mb-1 block font-semibold text-text"
                    >
                      Type <span className="font-mono text-brand-red">DELETE</span> to confirm
                      reassignment and permanent removal
                    </label>
                    <input
                      id="confirm-delete-word"
                      value={confirmTyped}
                      onChange={(e) => setConfirmTyped(e.target.value)}
                      placeholder="DELETE"
                      className="w-full rounded-xl border border-border bg-[var(--admin-card)] px-3 py-2 font-mono text-xs text-text focus:border-brand-red focus:outline-none"
                    />
                  </div>
                </div>
              )}
            </>
          )}

          {deleteError && (
            <div className="rounded-xl border border-brand-red/35 bg-[var(--admin-status-red-bg)] p-3 text-brand-red">
              {deleteError}
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border px-6 py-3.5">
          <button
            type="button"
            disabled={deleting}
            onClick={onClose}
            className="rounded-xl border border-border px-4 py-2 text-xs font-semibold text-text hover:bg-[var(--admin-card-subtle)] disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={!canConfirmDelete}
            onClick={() => void handleConfirmDelete()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-brand-red px-4 py-2 text-xs font-semibold text-on-brand hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {deleting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Trash2 className="h-3.5 w-3.5" />
            )}
            <span>{deleting ? "Deleting..." : titleLabel}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

export function AccountDeleteDialog(props: AccountDeleteDialogProps) {
  if (!props.open || !props.targetSummary) return null;
  return (
    <AccountDeleteDialogContent
      key={`${props.mode}:${props.targetSummary.id}`}
      mode={props.mode}
      targetSummary={props.targetSummary}
      endpointBase={props.endpointBase}
      onClose={props.onClose}
      onDeleted={props.onDeleted}
    />
  );
}
