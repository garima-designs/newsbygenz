"use client";

import { createContext, useContext } from "react";
import { Extension, mergeAttributes, Node } from "@tiptap/core";
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  BarChart3,
  BookOpen,
  Clock,
  FileText,
  HelpCircle,
  Link as LinkIcon,
  Mail,
  MessageSquareQuote,
  Pencil,
  Sparkles,
  StickyNote,
  Trash2,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface AlsoReadEditorContextValue {
  onEditAlsoRead: (pos: number, attrs: Record<string, unknown>) => void;
  lang: "en" | "hi";
}

export const AlsoReadEditorContext = createContext<AlsoReadEditorContextValue>({
  onEditAlsoRead: () => {},
  lang: "en",
});

/* -------------------------------------------------------------------------- */
/* Indent Extension (Tab / Toolbar Indent & Outdent via safe margin-left px)  */
/* -------------------------------------------------------------------------- */

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    editorialIndent: {
      increaseIndent: () => ReturnType;
      decreaseIndent: () => ReturnType;
    };
  }
}

export const EditorialIndent = Extension.create({
  name: "editorialIndent",
  addGlobalAttributes() {
    return [
      {
        types: ["paragraph", "heading"],
        attributes: {
          indent: {
            default: 0,
            parseHTML: (element) => {
              const ml = element.style.marginLeft || "";
              const px = Number.parseInt(ml, 10);
              return Number.isFinite(px) && px > 0 ? Math.min(4, Math.round(px / 24)) : 0;
            },
            renderHTML: (attributes) => {
              const level = Number(attributes.indent || 0);
              if (!level || level <= 0) return {};
              return { style: `margin-left: ${level * 24}px` };
            },
          },
        },
      },
    ];
  },
  addCommands() {
    return {
      increaseIndent:
        () =>
        ({ state, tr, dispatch }) => {
          const { selection } = state;
          let changed = false;
          state.doc.nodesBetween(selection.from, selection.to, (node, pos) => {
            if (node.type.name === "paragraph" || node.type.name === "heading") {
              const cur = Number(node.attrs.indent || 0);
              if (cur < 4) {
                tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent: cur + 1 });
                changed = true;
              }
            }
          });
          if (changed && dispatch) dispatch(tr);
          return changed;
        },
      decreaseIndent:
        () =>
        ({ state, tr, dispatch }) => {
          const { selection } = state;
          let changed = false;
          state.doc.nodesBetween(selection.from, selection.to, (node, pos) => {
            if (node.type.name === "paragraph" || node.type.name === "heading") {
              const cur = Number(node.attrs.indent || 0);
              if (cur > 0) {
                tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent: cur - 1 });
                changed = true;
              }
            }
          });
          if (changed && dispatch) dispatch(tr);
          return changed;
        },
    };
  },
});

/* -------------------------------------------------------------------------- */
/* Shared Block Shell                                                         */
/* -------------------------------------------------------------------------- */

function BlockChrome({
  title,
  icon,
  selected,
  onDelete,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  selected: boolean;
  onDelete: () => void;
  children: React.ReactNode;
}) {
  return (
    <NodeViewWrapper
      className={cn(
        "my-4 overflow-hidden rounded-2xl border bg-[var(--admin-card)] shadow-sm transition",
        selected ? "border-brand-blue ring-2 ring-brand-blue/30" : "border-border"
      )}
    >
      <div
        contentEditable={false}
        className="flex items-center justify-between border-b border-border bg-surface-muted/40 px-3.5 py-2 text-xs"
      >
        <span className="inline-flex items-center gap-1.5 font-bold text-text">
          {icon}
          {title}
        </span>
        <button
          type="button"
          onClick={onDelete}
          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-brand-red hover:bg-brand-red/10"
        >
          <Trash2 className="h-3 w-3" />
          Remove
        </button>
      </div>
      <div contentEditable={false} className="space-y-2 p-3.5 text-xs">
        {children}
      </div>
    </NodeViewWrapper>
  );
}

/* -------------------------------------------------------------------------- */
/* 1. Callout / Info Box                                                      */
/* -------------------------------------------------------------------------- */

function CalloutNodeView({ node, updateAttributes, deleteNode, selected }: NodeViewProps) {
  return (
    <BlockChrome
      title="Callout / Context Box"
      icon={<StickyNote className="h-3.5 w-3.5 text-brand-blue" />}
      selected={selected}
      onDelete={deleteNode}
    >
      <div className="grid gap-2 sm:grid-cols-3">
        <input
          type="text"
          value={String(node.attrs.title || "")}
          onChange={(e) => updateAttributes({ title: e.target.value })}
          placeholder="Callout title"
          className="rounded-lg border border-border bg-bg px-2.5 py-1.5 font-semibold text-text sm:col-span-2"
        />
        <select
          value={String(node.attrs.variant || "info")}
          onChange={(e) => updateAttributes({ variant: e.target.value })}
          className="rounded-lg border border-border bg-bg px-2.5 py-1.5 text-text"
        >
          <option value="info">Info (Blue)</option>
          <option value="warning">Context (Yellow)</option>
          <option value="alert">Important (Red)</option>
        </select>
      </div>
      <textarea
        rows={2}
        value={String(node.attrs.body || "")}
        onChange={(e) => updateAttributes({ body: e.target.value })}
        placeholder="Callout explanation..."
        className="w-full rounded-lg border border-border bg-bg p-2.5 text-text"
      />
    </BlockChrome>
  );
}

export const CalloutBlockNode = Node.create({
  name: "calloutBlock",
  group: "block",
  atom: true,
  addAttributes() {
    return {
      variant: { default: "info", parseHTML: (el) => el.getAttribute("data-variant") || "info" },
      title: { default: "Context", parseHTML: (el) => el.getAttribute("data-title") || "Context" },
      body: { default: "", parseHTML: (el) => el.textContent?.trim() || "" },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-kbg-block="callout"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({
        "data-kbg-block": "callout",
        "data-variant": HTMLAttributes.variant || "info",
        "data-title": HTMLAttributes.title || "Context",
      }),
      ["p", {}, String(HTMLAttributes.body || "")],
    ];
  },
  addNodeView() {
    return ReactNodeViewRenderer(CalloutNodeView);
  },
});

/* -------------------------------------------------------------------------- */
/* 2. Key Takeaways Box (inline body block)                                   */
/* -------------------------------------------------------------------------- */

function KeyTakeawaysNodeView({ node, updateAttributes, deleteNode, selected }: NodeViewProps) {
  return (
    <BlockChrome
      title="Key Takeaways Block"
      icon={<Sparkles className="h-3.5 w-3.5 text-brand-red" />}
      selected={selected}
      onDelete={deleteNode}
    >
      <input
        type="text"
        value={String(node.attrs.title || "Key Takeaways")}
        onChange={(e) => updateAttributes({ title: e.target.value })}
        placeholder="Box Heading"
        className="w-full rounded-lg border border-border bg-bg px-2.5 py-1.5 font-semibold text-text"
      />
      <textarea
        rows={3}
        value={String(node.attrs.pointsText || "")}
        onChange={(e) => updateAttributes({ pointsText: e.target.value })}
        placeholder="One bullet takeaway per line..."
        className="w-full rounded-lg border border-border bg-bg p-2.5 text-text"
      />
    </BlockChrome>
  );
}

export const KeyTakeawaysBlockNode = Node.create({
  name: "keyTakeawaysBlock",
  group: "block",
  atom: true,
  addAttributes() {
    return {
      title: {
        default: "Key Takeaways",
        parseHTML: (el) => el.getAttribute("data-title") || "Key Takeaways",
      },
      pointsText: {
        default: "First key takeaway",
        parseHTML: (el) => {
          const items = Array.from(el.querySelectorAll("li")).map(
            (li) => li.textContent?.trim() || ""
          );
          return items.filter(Boolean).join("\n") || el.textContent?.trim() || "";
        },
      },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-kbg-block="key-takeaways"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    const lines = String(HTMLAttributes.pointsText || "")
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    return [
      "div",
      mergeAttributes({
        "data-kbg-block": "key-takeaways",
        "data-title": HTMLAttributes.title || "Key Takeaways",
      }),
      ["ul", {}, ...lines.map((line) => ["li", {}, line])],
    ];
  },
  addNodeView() {
    return ReactNodeViewRenderer(KeyTakeawaysNodeView);
  },
});

/* -------------------------------------------------------------------------- */
/* 3. Pull-Quote Block                                                        */
/* -------------------------------------------------------------------------- */

function PullQuoteNodeView({ node, updateAttributes, deleteNode, selected }: NodeViewProps) {
  return (
    <BlockChrome
      title="Pull-Quote Spotlight"
      icon={<MessageSquareQuote className="h-3.5 w-3.5 text-brand-red" />}
      selected={selected}
      onDelete={deleteNode}
    >
      <textarea
        rows={2}
        value={String(node.attrs.title || "")}
        onChange={(e) => updateAttributes({ title: e.target.value })}
        placeholder="Memorable statement or quote..."
        className="w-full rounded-lg border border-border bg-bg p-2.5 font-heading text-sm font-bold text-text italic"
      />
      <input
        type="text"
        value={String(node.attrs.credit || "")}
        onChange={(e) => updateAttributes({ credit: e.target.value })}
        placeholder="Attribution / Speaker (optional)"
        className="w-full rounded-lg border border-border bg-bg px-2.5 py-1.5 text-text"
      />
    </BlockChrome>
  );
}

export const PullQuoteBlockNode = Node.create({
  name: "pullQuoteBlock",
  group: "block",
  atom: true,
  addAttributes() {
    return {
      title: { default: "", parseHTML: (el) => el.getAttribute("data-title") || "" },
      credit: { default: "", parseHTML: (el) => el.getAttribute("data-credit") || "" },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-kbg-block="pull-quote"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({
        "data-kbg-block": "pull-quote",
        "data-title": HTMLAttributes.title || "",
        "data-credit": HTMLAttributes.credit || "",
      }),
      String(HTMLAttributes.title || ""),
    ];
  },
  addNodeView() {
    return ReactNodeViewRenderer(PullQuoteNodeView);
  },
});

/* -------------------------------------------------------------------------- */
/* 4. Stat / Number Highlight Block                                           */
/* -------------------------------------------------------------------------- */

function StatNodeView({ node, updateAttributes, deleteNode, selected }: NodeViewProps) {
  return (
    <BlockChrome
      title="Stat / Number Highlight"
      icon={<BarChart3 className="h-3.5 w-3.5 text-brand-red" />}
      selected={selected}
      onDelete={deleteNode}
    >
      <div className="grid gap-2 sm:grid-cols-3">
        <input
          type="text"
          value={String(node.attrs.stat || "")}
          onChange={(e) => updateAttributes({ stat: e.target.value })}
          placeholder="e.g. ₹3.2B or 68%"
          className="rounded-lg border border-border bg-bg px-2.5 py-1.5 font-bold text-brand-red"
        />
        <input
          type="text"
          value={String(node.attrs.label || "")}
          onChange={(e) => updateAttributes({ label: e.target.value })}
          placeholder="Metric label"
          className="rounded-lg border border-border bg-bg px-2.5 py-1.5 text-text"
        />
        <input
          type="text"
          value={String(node.attrs.caption || "")}
          onChange={(e) => updateAttributes({ caption: e.target.value })}
          placeholder="Source / context"
          className="rounded-lg border border-border bg-bg px-2.5 py-1.5 text-text"
        />
      </div>
    </BlockChrome>
  );
}

export const StatBlockNode = Node.create({
  name: "statBlock",
  group: "block",
  atom: true,
  addAttributes() {
    return {
      stat: { default: "64%", parseHTML: (el) => el.getAttribute("data-stat") || "" },
      label: {
        default: "Youth voter turnout",
        parseHTML: (el) => el.getAttribute("data-label") || "",
      },
      caption: { default: "", parseHTML: (el) => el.getAttribute("data-caption") || "" },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-kbg-block="stat"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({
        "data-kbg-block": "stat",
        "data-stat": HTMLAttributes.stat || "",
        "data-label": HTMLAttributes.label || "",
        "data-caption": HTMLAttributes.caption || "",
      }),
      `${HTMLAttributes.stat || ""} ${HTMLAttributes.label || ""}`.trim(),
    ];
  },
  addNodeView() {
    return ReactNodeViewRenderer(StatNodeView);
  },
});

/* -------------------------------------------------------------------------- */
/* 5. Related Article Card & Read Also Link Blocks                            */
/* -------------------------------------------------------------------------- */

function RelatedArticleNodeView({ node, deleteNode, selected }: NodeViewProps) {
  return (
    <BlockChrome
      title="Embedded Related Article Card"
      icon={<BookOpen className="h-3.5 w-3.5 text-brand-blue" />}
      selected={selected}
      onDelete={deleteNode}
    >
      <p className="font-bold text-text">{String(node.attrs.title || "Related Story")}</p>
      <p className="text-muted">/article/{String(node.attrs.slug || "")}</p>
    </BlockChrome>
  );
}

export const RelatedArticleBlockNode = Node.create({
  name: "relatedArticleBlock",
  group: "block",
  atom: true,
  addAttributes() {
    return {
      slug: { default: "", parseHTML: (el) => el.getAttribute("data-slug") || "" },
      title: { default: "", parseHTML: (el) => el.getAttribute("data-title") || "" },
      category: { default: "", parseHTML: (el) => el.getAttribute("data-category") || "" },
      image: { default: "", parseHTML: (el) => el.getAttribute("data-image") || "" },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-kbg-block="related-article"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({
        "data-kbg-block": "related-article",
        "data-slug": HTMLAttributes.slug || "",
        "data-title": HTMLAttributes.title || "",
        "data-category": HTMLAttributes.category || "",
        "data-image": HTMLAttributes.image || "",
      }),
      `Related: ${HTMLAttributes.title || ""}`,
    ];
  },
  addNodeView() {
    return ReactNodeViewRenderer(RelatedArticleNodeView);
  },
});

function ReadAlsoNodeView({ node, getPos, editor, deleteNode, selected }: NodeViewProps) {
  const { onEditAlsoRead, lang } = useContext(AlsoReadEditorContext);
  const customLabel = String(node.attrs.customLabel || "").trim();
  const customTitle = String(node.attrs.customTitle || "").trim();
  const title = String(node.attrs.title || "").trim();
  const titleHi = String(node.attrs.titleHi || "").trim();
  const slug = String(node.attrs.slug || "").trim();
  const url = String(node.attrs.url || (slug ? `/article/${slug}` : "")).trim();
  const displayLabel = customLabel || (lang === "hi" ? "यह भी पढ़ें" : "ALSO READ");
  const displayTitle =
    customTitle || (lang === "hi" && titleHi ? titleHi : title) || "Select a published article";

  function moveBlock(direction: -1 | 1) {
    if (typeof getPos !== "function") return;
    const pos = getPos();
    if (typeof pos !== "number") return;
    const { state } = editor;
    const $pos = state.doc.resolve(pos);
    const index = $pos.index();
    const parent = $pos.parent;
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= parent.childCount) return;

    const currentNode = state.doc.nodeAt(pos);
    if (!currentNode) return;
    const siblingNode = parent.child(targetIndex);

    let tr = state.tr;
    if (direction === -1) {
      const siblingStart = pos - siblingNode.nodeSize;
      tr = tr.delete(pos, pos + currentNode.nodeSize).insert(siblingStart, currentNode);
    } else {
      const afterSibling = pos + currentNode.nodeSize + siblingNode.nodeSize;
      tr = tr.insert(afterSibling, currentNode).delete(pos, pos + currentNode.nodeSize);
    }
    editor.view.dispatch(tr);
  }

  return (
    <NodeViewWrapper
      className={cn(
        "my-4 overflow-hidden rounded-xl border border-l-[3px] border-border border-l-brand-red bg-[var(--admin-card)] shadow-sm transition",
        selected && "ring-2 ring-brand-blue/35"
      )}
    >
      <div
        contentEditable={false}
        className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 bg-surface-muted/40 px-3 py-1.5 text-[11px]"
      >
        <span className="inline-flex items-center gap-1.5 font-extrabold tracking-wider text-brand-red uppercase">
          <LinkIcon className="h-3 w-3" />
          {displayLabel}
        </span>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => moveBlock(-1)}
            title="Move block up"
            aria-label="Move Also Read block up"
            className="rounded p-1 text-muted hover:bg-surface-muted hover:text-text"
          >
            <ArrowUp className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => moveBlock(1)}
            title="Move block down"
            aria-label="Move Also Read block down"
            className="rounded p-1 text-muted hover:bg-surface-muted hover:text-text"
          >
            <ArrowDown className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => {
              const pos = typeof getPos === "function" ? getPos() : undefined;
              if (typeof pos === "number") {
                onEditAlsoRead(pos, { ...node.attrs });
              }
            }}
            className="inline-flex items-center gap-1 rounded px-2 py-0.5 font-semibold text-brand-blue hover:bg-brand-blue/10"
          >
            <Pencil className="h-3 w-3" />
            Edit
          </button>
          <button
            type="button"
            onClick={deleteNode}
            className="inline-flex items-center gap-1 rounded px-2 py-0.5 font-semibold text-brand-red hover:bg-brand-red/10"
          >
            <Trash2 className="h-3 w-3" />
            Remove
          </button>
        </div>
      </div>
      <div contentEditable={false} className="flex items-center justify-between gap-3 px-4 py-3">
        <div className="min-w-0">
          <p className="font-heading text-sm leading-snug font-bold text-text">{displayTitle}</p>
          <p className="mt-0.5 truncate font-mono text-[10px] text-muted">
            {url || "No article linked"}
          </p>
        </div>
        <ArrowRight className="h-4 w-4 shrink-0 text-brand-red" />
      </div>
    </NodeViewWrapper>
  );
}

export const ReadAlsoBlockNode = Node.create({
  name: "readAlsoBlock",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      articleId: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-article-id") || "",
      },
      slug: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-slug") || "",
      },
      url: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-url") || "",
      },
      title: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-title") || "",
      },
      titleHi: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-title-hi") || "",
      },
      customTitle: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-custom-title") || "",
      },
      customLabel: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-custom-label") || "",
      },
      category: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-category") || "",
      },
      hasHi: {
        default: "0",
        parseHTML: (el) => el.getAttribute("data-has-hi") || "0",
      },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-kbg-block="read-also"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    const slug = String(HTMLAttributes.slug || "");
    const title = String(HTMLAttributes.title || "");
    const customTitle = String(HTMLAttributes.customTitle || "");
    const url = String(HTMLAttributes.url || (slug ? `/article/${slug}` : ""));
    return [
      "div",
      mergeAttributes({
        "data-kbg-block": "read-also",
        "data-article-id": HTMLAttributes.articleId || "",
        "data-slug": slug,
        "data-url": url,
        "data-title": title,
        "data-title-hi": HTMLAttributes.titleHi || "",
        "data-custom-title": customTitle,
        "data-custom-label": HTMLAttributes.customLabel || "",
        "data-category": HTMLAttributes.category || "",
        "data-has-hi": HTMLAttributes.hasHi === true || HTMLAttributes.hasHi === "1" ? "1" : "0",
      }),
      `Also Read: ${customTitle || title}`,
    ];
  },
  addNodeView() {
    return ReactNodeViewRenderer(ReadAlsoNodeView);
  },
});

/* -------------------------------------------------------------------------- */
/* 6. FAQ Accordion & Timeline Blocks                                         */
/* -------------------------------------------------------------------------- */

function RowsBlockNodeView({
  mode,
  node,
  updateAttributes,
  deleteNode,
  selected,
}: NodeViewProps & { mode: "faq" | "timeline" }) {
  let rows: Array<{ title: string; body: string }> = [];
  try {
    rows = JSON.parse(String(node.attrs.rows || "[]"));
  } catch {
    rows = [];
  }

  const updateRow = (idx: number, field: "title" | "body", val: string) => {
    const next = rows.map((r, i) => (i === idx ? { ...r, [field]: val } : r));
    updateAttributes({ rows: JSON.stringify(next) });
  };

  return (
    <BlockChrome
      title={mode === "faq" ? "FAQ Accordion Block" : "Event Timeline Block"}
      icon={
        mode === "faq" ? (
          <HelpCircle className="h-3.5 w-3.5 text-brand-blue" />
        ) : (
          <Clock className="h-3.5 w-3.5 text-brand-red" />
        )
      }
      selected={selected}
      onDelete={deleteNode}
    >
      <input
        type="text"
        value={String(node.attrs.title || "")}
        onChange={(e) => updateAttributes({ title: e.target.value })}
        placeholder={mode === "faq" ? "FAQ Section Title" : "Timeline Heading"}
        className="w-full rounded-lg border border-border bg-bg px-2.5 py-1.5 font-semibold text-text"
      />
      {rows.map((row, i) => (
        <div key={i} className="grid gap-1.5 rounded-lg border border-border p-2 sm:grid-cols-2">
          <input
            type="text"
            value={row.title}
            onChange={(e) => updateRow(i, "title", e.target.value)}
            placeholder={mode === "faq" ? "Question" : "Date / Milestone"}
            className="rounded border border-border bg-bg px-2 py-1 text-text"
          />
          <div className="flex gap-1.5">
            <input
              type="text"
              value={row.body}
              onChange={(e) => updateRow(i, "body", e.target.value)}
              placeholder={mode === "faq" ? "Answer" : "What happened"}
              className="flex-1 rounded border border-border bg-bg px-2 py-1 text-text"
            />
            <button
              type="button"
              onClick={() =>
                updateAttributes({ rows: JSON.stringify(rows.filter((_, idx) => idx !== i)) })
              }
              className="rounded px-2 text-brand-red hover:bg-brand-red/10"
            >
              ×
            </button>
          </div>
        </div>
      ))}
      <button
        type="button"
        onClick={() =>
          updateAttributes({
            rows: JSON.stringify([...rows, { title: "", body: "" }]),
          })
        }
        className="rounded-lg border border-border px-2.5 py-1 font-semibold text-brand-blue hover:bg-surface-muted"
      >
        + Add {mode === "faq" ? "Question" : "Milestone"}
      </button>
    </BlockChrome>
  );
}

export const FaqBlockNode = Node.create({
  name: "faqBlock",
  group: "block",
  atom: true,
  addAttributes() {
    return {
      title: {
        default: "Frequently Asked Questions",
        parseHTML: (el) => el.getAttribute("data-title") || "",
      },
      rows: {
        default: JSON.stringify([
          { title: "What changed?", body: "Explain key details clearly here." },
        ]),
        parseHTML: (el) => el.getAttribute("data-rows") || "[]",
      },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-kbg-block="faq"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({
        "data-kbg-block": "faq",
        "data-title": HTMLAttributes.title || "",
        "data-rows": HTMLAttributes.rows || "[]",
      }),
      "FAQ Block",
    ];
  },
  addNodeView() {
    return ReactNodeViewRenderer((props) => <RowsBlockNodeView {...props} mode="faq" />);
  },
});

export const TimelineBlockNode = Node.create({
  name: "timelineBlock",
  group: "block",
  atom: true,
  addAttributes() {
    return {
      title: {
        default: "Timeline of Events",
        parseHTML: (el) => el.getAttribute("data-title") || "",
      },
      rows: {
        default: JSON.stringify([{ title: "Day 1", body: "Initial announcement" }]),
        parseHTML: (el) => el.getAttribute("data-rows") || "[]",
      },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-kbg-block="timeline"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({
        "data-kbg-block": "timeline",
        "data-title": HTMLAttributes.title || "",
        "data-rows": HTMLAttributes.rows || "[]",
      }),
      "Timeline Block",
    ];
  },
  addNodeView() {
    return ReactNodeViewRenderer((props) => <RowsBlockNodeView {...props} mode="timeline" />);
  },
});

/* -------------------------------------------------------------------------- */
/* 7. Footnote & Newsletter Subscribe CTA Blocks                              */
/* -------------------------------------------------------------------------- */

function FootnoteNodeView({ node, updateAttributes, deleteNode, selected }: NodeViewProps) {
  return (
    <BlockChrome
      title="Editorial Footnote"
      icon={<FileText className="h-3.5 w-3.5 text-muted" />}
      selected={selected}
      onDelete={deleteNode}
    >
      <div className="flex gap-2">
        <input
          type="text"
          value={String(node.attrs.id || "1")}
          onChange={(e) => updateAttributes({ id: e.target.value })}
          placeholder="1"
          className="w-14 rounded-lg border border-border bg-bg px-2 py-1.5 text-center font-bold text-text"
        />
        <input
          type="text"
          value={String(node.attrs.title || "")}
          onChange={(e) => updateAttributes({ title: e.target.value })}
          placeholder="Citation, gazette reference, or editorial note..."
          className="flex-1 rounded-lg border border-border bg-bg px-2.5 py-1.5 text-text"
        />
      </div>
    </BlockChrome>
  );
}

export const FootnoteBlockNode = Node.create({
  name: "footnoteBlock",
  group: "block",
  atom: true,
  addAttributes() {
    return {
      id: { default: "1", parseHTML: (el) => el.getAttribute("data-id") || "1" },
      title: { default: "", parseHTML: (el) => el.getAttribute("data-title") || "" },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-kbg-block="footnote"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({
        "data-kbg-block": "footnote",
        "data-id": HTMLAttributes.id || "1",
        "data-title": HTMLAttributes.title || "",
      }),
      `[${HTMLAttributes.id || "1"}] ${HTMLAttributes.title || ""}`,
    ];
  },
  addNodeView() {
    return ReactNodeViewRenderer(FootnoteNodeView);
  },
});

function NewsletterCtaNodeView({ node, updateAttributes, deleteNode, selected }: NodeViewProps) {
  return (
    <BlockChrome
      title="Newsletter / Subscribe CTA Banner"
      icon={<Mail className="h-3.5 w-3.5 text-brand-red" />}
      selected={selected}
      onDelete={deleteNode}
    >
      <div className="grid gap-2 sm:grid-cols-2">
        <input
          type="text"
          value={String(node.attrs.title || "")}
          onChange={(e) => updateAttributes({ title: e.target.value })}
          placeholder="CTA Headline"
          className="rounded-lg border border-border bg-bg px-2.5 py-1.5 font-semibold text-text"
        />
        <input
          type="text"
          value={String(node.attrs.subtitle || "")}
          onChange={(e) => updateAttributes({ subtitle: e.target.value })}
          placeholder="Short value prop"
          className="rounded-lg border border-border bg-bg px-2.5 py-1.5 text-text"
        />
        <input
          type="text"
          value={String(node.attrs.ctaText || "")}
          onChange={(e) => updateAttributes({ ctaText: e.target.value })}
          placeholder="Button label"
          className="rounded-lg border border-border bg-bg px-2.5 py-1.5 text-text"
        />
        <input
          type="text"
          value={String(node.attrs.ctaHref || "")}
          onChange={(e) => updateAttributes({ ctaHref: e.target.value })}
          placeholder="/contact or subscription URL"
          className="rounded-lg border border-border bg-bg px-2.5 py-1.5 text-text"
        />
      </div>
    </BlockChrome>
  );
}

export const NewsletterCtaBlockNode = Node.create({
  name: "newsletterCtaBlock",
  group: "block",
  atom: true,
  addAttributes() {
    return {
      title: {
        default: "Get Khabar By GenZ Daily",
        parseHTML: (el) => el.getAttribute("data-title") || "Get Khabar By GenZ Daily",
      },
      subtitle: {
        default: "Fresh facts, real voices, delivered to your inbox.",
        parseHTML: (el) => el.getAttribute("data-subtitle") || "",
      },
      ctaText: {
        default: "Subscribe Free",
        parseHTML: (el) => el.getAttribute("data-cta-text") || "Subscribe Free",
      },
      ctaHref: {
        default: "/contact",
        parseHTML: (el) => el.getAttribute("data-cta-href") || "/contact",
      },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-kbg-block="newsletter-cta"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({
        "data-kbg-block": "newsletter-cta",
        "data-title": HTMLAttributes.title || "",
        "data-subtitle": HTMLAttributes.subtitle || "",
        "data-cta-text": HTMLAttributes.ctaText || "",
        "data-cta-href": HTMLAttributes.ctaHref || "",
      }),
      String(HTMLAttributes.title || "Newsletter CTA"),
    ];
  },
  addNodeView() {
    return ReactNodeViewRenderer(NewsletterCtaNodeView);
  },
});
