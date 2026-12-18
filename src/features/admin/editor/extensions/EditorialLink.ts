"use client";

import Link from "@tiptap/extension-link";
import { sanitizeLinkHref } from "@/lib/editorialLinks";

export interface EditorialLinkOptions {
  onOpenLinkDialog?: () => void;
}

/**
 * Extended Tiptap Link mark supporting stable internal article IDs, slugs,
 * link type classification, safe URL validation, and Ctrl+K / Cmd+K trigger.
 */
export function createEditorialLinkExtension(onOpenLinkDialog?: () => void) {
  return Link.extend({
    addAttributes() {
      return {
        ...this.parent?.(),
        "data-article-id": {
          default: null,
          parseHTML: (element) => element.getAttribute("data-article-id") || null,
          renderHTML: (attributes) =>
            attributes["data-article-id"]
              ? { "data-article-id": String(attributes["data-article-id"]) }
              : {},
        },
        "data-slug": {
          default: null,
          parseHTML: (element) => element.getAttribute("data-slug") || null,
          renderHTML: (attributes) =>
            attributes["data-slug"] ? { "data-slug": String(attributes["data-slug"]) } : {},
        },
        "data-link-type": {
          default: null,
          parseHTML: (element) => element.getAttribute("data-link-type") || null,
          renderHTML: (attributes) =>
            attributes["data-link-type"]
              ? { "data-link-type": String(attributes["data-link-type"]) }
              : {},
        },
        title: {
          default: null,
          parseHTML: (element) => element.getAttribute("title") || null,
          renderHTML: (attributes) => (attributes.title ? { title: String(attributes.title) } : {}),
        },
      };
    },
    addKeyboardShortcuts() {
      return {
        "Mod-k": () => {
          if (onOpenLinkDialog) {
            onOpenLinkDialog();
            return true;
          }
          return false;
        },
      };
    },
  }).configure({
    openOnClick: false,
    autolink: true,
    linkOnPaste: true,
    validate: (url) => Boolean(sanitizeLinkHref(url)),
    HTMLAttributes: { class: "text-link underline" },
  });
}
