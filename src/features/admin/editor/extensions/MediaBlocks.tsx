"use client";

import { createContext, useContext, useState } from "react";
import { mergeAttributes, Node } from "@tiptap/core";
import ImageExtension from "@tiptap/extension-image";
import { NodeViewWrapper, ReactNodeViewRenderer, type NodeViewProps } from "@tiptap/react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Film,
  Images,
  Maximize2,
  PlaySquare,
  RefreshCw,
  Trash2,
  Volume2,
} from "lucide-react";
import { EMBED_PROVIDER_LABELS, type EmbedProvider } from "@/lib/embeds";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/* 1. Editorial Image with Align / Size / Caption / Credit / Replace / Delete */
/* -------------------------------------------------------------------------- */

export const EditorialImagePickerContext = createContext<
  ((cb: (attrs: Record<string, unknown>) => void) => void) | null
>(null);

function EditorialImageNodeView({ node, updateAttributes, deleteNode, selected }: NodeViewProps) {
  const [editingMeta, setEditingMeta] = useState(false);
  const pickReplacementImage = useContext(EditorialImagePickerContext);
  const src = String(node.attrs.src || "");
  const alt = String(node.attrs.alt || "");
  const align = String(node.attrs.dataAlign || "center");
  const size = String(node.attrs.dataSize || "full");
  const caption = String(node.attrs.dataCaption || "");
  const credit = String(node.attrs.dataCredit || "");

  const widthClass =
    size === "sm"
      ? "max-w-xs"
      : size === "md"
        ? "max-w-md"
        : size === "lg"
          ? "max-w-2xl"
          : "w-full";
  const alignClass =
    align === "left"
      ? "mr-auto"
      : align === "right"
        ? "ml-auto"
        : align === "center"
          ? "mx-auto"
          : "w-full";

  const triggerReplace = () => {
    if (pickReplacementImage) {
      pickReplacementImage((nextAttrs) => updateAttributes(nextAttrs));
    }
  };

  return (
    <NodeViewWrapper
      className={cn(
        "my-4 rounded-xl border transition",
        selected ? "border-brand-blue ring-2 ring-brand-blue/30" : "border-transparent",
        align === "full" ? "w-full" : cn(widthClass, alignClass)
      )}
    >
      <div className="group relative overflow-hidden rounded-xl bg-surface-muted/30">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={alt}
          width={Number(node.attrs.width) || undefined}
          height={Number(node.attrs.height) || undefined}
          className="h-auto w-full rounded-xl object-cover"
        />

        {selected && (
          <div
            contentEditable={false}
            className="mt-2 flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-[var(--admin-card)] p-2 text-xs shadow-md"
          >
            <button
              type="button"
              onClick={() => updateAttributes({ dataAlign: "left" })}
              title="Align Left"
              className={cn(
                "rounded p-1",
                align === "left"
                  ? "bg-brand-blue text-on-brand"
                  : "text-text hover:bg-surface-muted"
              )}
            >
              <AlignLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => updateAttributes({ dataAlign: "center" })}
              title="Align Center"
              className={cn(
                "rounded p-1",
                align === "center"
                  ? "bg-brand-blue text-on-brand"
                  : "text-text hover:bg-surface-muted"
              )}
            >
              <AlignCenter className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => updateAttributes({ dataAlign: "right" })}
              title="Align Right"
              className={cn(
                "rounded p-1",
                align === "right"
                  ? "bg-brand-blue text-on-brand"
                  : "text-text hover:bg-surface-muted"
              )}
            >
              <AlignRight className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => updateAttributes({ dataAlign: "full", dataSize: "full" })}
              title="Full Width"
              className={cn(
                "rounded p-1",
                align === "full"
                  ? "bg-brand-blue text-on-brand"
                  : "text-text hover:bg-surface-muted"
              )}
            >
              <Maximize2 className="h-3.5 w-3.5" />
            </button>

            <span className="mx-1 h-4 w-px bg-border" />

            {(["sm", "md", "lg", "full"] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => updateAttributes({ dataSize: sz })}
                className={cn(
                  "rounded px-1.5 py-0.5 text-[11px] font-bold uppercase",
                  size === sz ? "bg-brand-red text-on-brand" : "text-muted hover:text-text"
                )}
              >
                {sz}
              </button>
            ))}

            <span className="mx-1 h-4 w-px bg-border" />

            <button
              type="button"
              onClick={() => setEditingMeta((v) => !v)}
              className="rounded border border-border px-2 py-0.5 font-semibold text-text hover:bg-surface-muted"
            >
              {editingMeta ? "Done" : "Alt / Caption"}
            </button>

            <button
              type="button"
              onClick={triggerReplace}
              title="Replace image"
              className="inline-flex items-center gap-1 rounded border border-border px-2 py-0.5 font-semibold text-text hover:bg-surface-muted"
            >
              <RefreshCw className="h-3 w-3" />
              Replace
            </button>

            <button
              type="button"
              onClick={deleteNode}
              title="Delete image"
              className="ml-auto inline-flex items-center gap-1 rounded bg-brand-red/10 px-2 py-0.5 font-semibold text-brand-red hover:bg-brand-red hover:text-on-brand"
            >
              <Trash2 className="h-3 w-3" />
              Delete
            </button>
          </div>
        )}

        {editingMeta && (
          <div
            contentEditable={false}
            className="mt-2 grid gap-2 rounded-xl border border-border bg-[var(--admin-card)] p-2.5 text-xs sm:grid-cols-3"
          >
            <input
              type="text"
              value={alt}
              onChange={(e) => updateAttributes({ alt: e.target.value })}
              placeholder="Alt text (accessibility)"
              className="rounded-lg border border-border bg-bg px-2.5 py-1.5 text-text"
            />
            <input
              type="text"
              value={caption}
              onChange={(e) => updateAttributes({ dataCaption: e.target.value })}
              placeholder="Image caption"
              className="rounded-lg border border-border bg-bg px-2.5 py-1.5 text-text"
            />
            <input
              type="text"
              value={credit}
              onChange={(e) => updateAttributes({ dataCredit: e.target.value })}
              placeholder="Photo credit (e.g. Reuters)"
              className="rounded-lg border border-border bg-bg px-2.5 py-1.5 text-text"
            />
          </div>
        )}

        {(caption || credit) && !editingMeta && (
          <p className="mt-1.5 px-1 text-center text-xs text-muted">
            {caption}
            {caption && credit ? " — " : ""}
            {credit && <span className="font-semibold">Credit: {credit}</span>}
          </p>
        )}
      </div>
    </NodeViewWrapper>
  );
}

export const EditorialImage = ImageExtension.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      width: {
        default: null,
        parseHTML: (el) => {
          const val = el.getAttribute("width");
          return val ? Number.parseInt(val, 10) : null;
        },
        renderHTML: (attrs) => (attrs.width ? { width: String(attrs.width) } : {}),
      },
      height: {
        default: null,
        parseHTML: (el) => {
          const val = el.getAttribute("height");
          return val ? Number.parseInt(val, 10) : null;
        },
        renderHTML: (attrs) => (attrs.height ? { height: String(attrs.height) } : {}),
      },
      dataAlign: {
        default: "center",
        parseHTML: (el) => el.getAttribute("data-align") || "center",
        renderHTML: (attrs) => (attrs.dataAlign ? { "data-align": String(attrs.dataAlign) } : {}),
      },
      dataSize: {
        default: "full",
        parseHTML: (el) => el.getAttribute("data-size") || "full",
        renderHTML: (attrs) => (attrs.dataSize ? { "data-size": String(attrs.dataSize) } : {}),
      },
      dataCaption: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-caption") || "",
        renderHTML: (attrs) =>
          attrs.dataCaption ? { "data-caption": String(attrs.dataCaption) } : {},
      },
      dataCredit: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-credit") || "",
        renderHTML: (attrs) =>
          attrs.dataCredit ? { "data-credit": String(attrs.dataCredit) } : {},
      },
      dataBlur: {
        default: "",
        parseHTML: (el) => el.getAttribute("data-blur") || "",
        renderHTML: (attrs) => (attrs.dataBlur ? { "data-blur": String(attrs.dataBlur) } : {}),
      },
    };
  },
  addNodeView() {
    return ReactNodeViewRenderer(EditorialImageNodeView);
  },
});

/* -------------------------------------------------------------------------- */
/* 2. Normalized Social / Maps / Audio Embed Block Node                       */
/* -------------------------------------------------------------------------- */

function EmbedNodeView({ node, deleteNode, selected }: NodeViewProps) {
  const provider = String(node.attrs.provider || "generic") as EmbedProvider;
  const url = String(node.attrs.url || "");
  const iframeSrc = String(node.attrs.iframeSrc || "");
  const caption = String(node.attrs.caption || "");
  const label = EMBED_PROVIDER_LABELS[provider] || "Embed";

  return (
    <NodeViewWrapper
      className={cn(
        "my-4 overflow-hidden rounded-2xl border bg-[var(--admin-card)] shadow-sm",
        selected ? "border-brand-blue ring-2 ring-brand-blue/30" : "border-border"
      )}
    >
      <div
        contentEditable={false}
        className="flex items-center justify-between border-b border-border bg-surface-muted/40 px-3.5 py-2 text-xs"
      >
        <span className="inline-flex items-center gap-1.5 font-bold text-text">
          <PlaySquare className="h-3.5 w-3.5 text-brand-red" />
          {label} Embed ({String(node.attrs.width || "lg").toUpperCase()} ·{" "}
          {String(node.attrs.align || "center")})
        </span>
        <button
          type="button"
          onClick={deleteNode}
          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-brand-red hover:bg-brand-red/10"
        >
          <Trash2 className="h-3 w-3" />
          Remove
        </button>
      </div>
      <div contentEditable={false} className="p-3">
        {iframeSrc ? (
          <iframe
            src={iframeSrc}
            title={`${label} preview`}
            className="aspect-video w-full rounded-xl border border-border"
            loading="lazy"
          />
        ) : (
          <p className="text-xs break-all text-muted">{url}</p>
        )}
        {caption && <p className="mt-2 text-center text-xs text-muted">{caption}</p>}
      </div>
    </NodeViewWrapper>
  );
}

export const EmbedBlockNode = Node.create({
  name: "embedBlock",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      provider: {
        default: "generic",
        parseHTML: (el) => el.getAttribute("data-provider") || "generic",
      },
      url: { default: "", parseHTML: (el) => el.getAttribute("data-url") || "" },
      id: { default: "", parseHTML: (el) => el.getAttribute("data-id") || "" },
      iframeSrc: { default: "", parseHTML: (el) => el.getAttribute("data-iframe-src") || "" },
      embedType: {
        default: "iframe",
        parseHTML: (el) => el.getAttribute("data-embed-type") || "iframe",
      },
      aspectRatio: { default: "16/9", parseHTML: (el) => el.getAttribute("data-aspect") || "16/9" },
      caption: { default: "", parseHTML: (el) => el.getAttribute("data-caption") || "" },
      align: { default: "center", parseHTML: (el) => el.getAttribute("data-align") || "center" },
      width: { default: "lg", parseHTML: (el) => el.getAttribute("data-width") || "lg" },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-kbg-block="embed"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({
        "data-kbg-block": "embed",
        "data-provider": HTMLAttributes.provider || "generic",
        "data-url": HTMLAttributes.url || "",
        "data-id": HTMLAttributes.id || "",
        "data-iframe-src": HTMLAttributes.iframeSrc || "",
        "data-embed-type": HTMLAttributes.embedType || "iframe",
        "data-aspect": HTMLAttributes.aspectRatio || "16/9",
        "data-caption": HTMLAttributes.caption || "",
        "data-align": HTMLAttributes.align || "center",
        "data-width": HTMLAttributes.width || "lg",
      }),
      `${EMBED_PROVIDER_LABELS[HTMLAttributes.provider as EmbedProvider] || "Embed"}: ${HTMLAttributes.url || ""}`,
    ];
  },
  addNodeView() {
    return ReactNodeViewRenderer(EmbedNodeView);
  },
});

/* -------------------------------------------------------------------------- */
/* 3. Video Block Node (Uploaded Video URL or Social Video URL)               */
/* -------------------------------------------------------------------------- */

function VideoNodeView({ node, deleteNode, selected }: NodeViewProps) {
  const url = String(node.attrs.url || "");
  const caption = String(node.attrs.caption || "");
  return (
    <NodeViewWrapper
      className={cn(
        "my-4 overflow-hidden rounded-2xl border bg-[var(--admin-card)] shadow-sm",
        selected ? "border-brand-blue ring-2 ring-brand-blue/30" : "border-border"
      )}
    >
      <div
        contentEditable={false}
        className="flex items-center justify-between border-b border-border bg-surface-muted/40 px-3.5 py-2 text-xs"
      >
        <span className="inline-flex items-center gap-1.5 font-bold text-text">
          <Film className="h-3.5 w-3.5 text-brand-red" />
          Video Block
        </span>
        <button
          type="button"
          onClick={deleteNode}
          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-brand-red hover:bg-brand-red/10"
        >
          <Trash2 className="h-3 w-3" />
          Remove
        </button>
      </div>
      <div contentEditable={false} className="p-3">
        <p className="text-xs break-all text-muted">{url}</p>
        {caption && <p className="mt-1 text-xs font-medium text-text">{caption}</p>}
      </div>
    </NodeViewWrapper>
  );
}

export const VideoBlockNode = Node.create({
  name: "videoBlock",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      url: { default: "", parseHTML: (el) => el.getAttribute("data-url") || "" },
      caption: { default: "", parseHTML: (el) => el.getAttribute("data-caption") || "" },
      align: { default: "center", parseHTML: (el) => el.getAttribute("data-align") || "center" },
      width: { default: "full", parseHTML: (el) => el.getAttribute("data-width") || "full" },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-kbg-block="video"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({
        "data-kbg-block": "video",
        "data-url": HTMLAttributes.url || "",
        "data-caption": HTMLAttributes.caption || "",
        "data-align": HTMLAttributes.align || "center",
        "data-width": HTMLAttributes.width || "full",
      }),
      `Video: ${HTMLAttributes.url || ""}`,
    ];
  },
  addNodeView() {
    return ReactNodeViewRenderer(VideoNodeView);
  },
});

/* -------------------------------------------------------------------------- */
/* 4. Image Gallery / Carousel Block Node                                     */
/* -------------------------------------------------------------------------- */

function GalleryNodeView({ node, deleteNode, selected }: NodeViewProps) {
  const layout = String(node.attrs.layout || "carousel");
  const caption = String(node.attrs.caption || "");
  let items: Array<{ src: string; alt?: string }> = [];
  try {
    items = JSON.parse(String(node.attrs.items || "[]"));
  } catch {
    items = [];
  }

  return (
    <NodeViewWrapper
      className={cn(
        "my-4 overflow-hidden rounded-2xl border bg-[var(--admin-card)] shadow-sm",
        selected ? "border-brand-blue ring-2 ring-brand-blue/30" : "border-border"
      )}
    >
      <div
        contentEditable={false}
        className="flex items-center justify-between border-b border-border bg-surface-muted/40 px-3.5 py-2 text-xs"
      >
        <span className="inline-flex items-center gap-1.5 font-bold text-text">
          <Images className="h-3.5 w-3.5 text-brand-blue" />
          Photo Gallery ({items.length} images · {layout})
        </span>
        <button
          type="button"
          onClick={deleteNode}
          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-brand-red hover:bg-brand-red/10"
        >
          <Trash2 className="h-3 w-3" />
          Remove
        </button>
      </div>
      <div contentEditable={false} className="grid grid-cols-3 gap-2 p-3 sm:grid-cols-4">
        {items.slice(0, 8).map((item, i) => (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            key={`${item.src}-${i}`}
            src={item.src}
            alt={item.alt || ""}
            className="aspect-[16/10] w-full rounded-lg object-cover"
          />
        ))}
      </div>
      {caption && (
        <p contentEditable={false} className="px-3 pb-2.5 text-center text-xs text-muted">
          {caption}
        </p>
      )}
    </NodeViewWrapper>
  );
}

export const GalleryBlockNode = Node.create({
  name: "galleryBlock",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      layout: {
        default: "carousel",
        parseHTML: (el) => el.getAttribute("data-layout") || "carousel",
      },
      caption: { default: "", parseHTML: (el) => el.getAttribute("data-caption") || "" },
      items: { default: "[]", parseHTML: (el) => el.getAttribute("data-items") || "[]" },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-kbg-block="gallery"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({
        "data-kbg-block": "gallery",
        "data-layout": HTMLAttributes.layout || "carousel",
        "data-caption": HTMLAttributes.caption || "",
        "data-items": HTMLAttributes.items || "[]",
      }),
      "Image Gallery",
    ];
  },
  addNodeView() {
    return ReactNodeViewRenderer(GalleryNodeView);
  },
});

/* -------------------------------------------------------------------------- */
/* 5. Audio Block Node                                                        */
/* -------------------------------------------------------------------------- */

function AudioNodeView({ node, deleteNode, selected }: NodeViewProps) {
  return (
    <NodeViewWrapper
      className={cn(
        "my-4 overflow-hidden rounded-2xl border bg-[var(--admin-card)] shadow-sm",
        selected ? "border-brand-blue ring-2 ring-brand-blue/30" : "border-border"
      )}
    >
      <div
        contentEditable={false}
        className="flex items-center justify-between border-b border-border bg-surface-muted/40 px-3.5 py-2 text-xs"
      >
        <span className="inline-flex items-center gap-1.5 font-bold text-text">
          <Volume2 className="h-3.5 w-3.5 text-brand-red" />
          Audio: {String(node.attrs.title || "Audio Report")}
        </span>
        <button
          type="button"
          onClick={deleteNode}
          className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-brand-red hover:bg-brand-red/10"
        >
          <Trash2 className="h-3 w-3" />
          Remove
        </button>
      </div>
      <div contentEditable={false} className="p-3">
        <audio src={String(node.attrs.url || "")} controls className="w-full" />
      </div>
    </NodeViewWrapper>
  );
}

export const AudioBlockNode = Node.create({
  name: "audioBlock",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      url: { default: "", parseHTML: (el) => el.getAttribute("data-url") || "" },
      title: {
        default: "Audio Report",
        parseHTML: (el) => el.getAttribute("data-title") || "Audio Report",
      },
      caption: { default: "", parseHTML: (el) => el.getAttribute("data-caption") || "" },
    };
  },
  parseHTML() {
    return [{ tag: 'div[data-kbg-block="audio"]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return [
      "div",
      mergeAttributes({
        "data-kbg-block": "audio",
        "data-url": HTMLAttributes.url || "",
        "data-title": HTMLAttributes.title || "Audio Report",
        "data-caption": HTMLAttributes.caption || "",
      }),
      `Audio: ${HTMLAttributes.title || "Audio Report"}`,
    ];
  },
  addNodeView() {
    return ReactNodeViewRenderer(AudioNodeView);
  },
});
