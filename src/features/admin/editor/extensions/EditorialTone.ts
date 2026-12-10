import { Mark, mergeAttributes } from "@tiptap/core";

export type EditorialToneId = "muted" | "red" | "blue" | "green" | "highlight";

export const EDITORIAL_TONES: ReadonlyArray<{
  id: EditorialToneId | "default";
  label: string;
  swatchClass: string;
}> = [
  { id: "default", label: "Default", swatchClass: "bg-text" },
  { id: "muted", label: "Muted", swatchClass: "bg-muted" },
  { id: "red", label: "Accent Red", swatchClass: "bg-brand-red" },
  { id: "blue", label: "Brand Blue", swatchClass: "bg-link" },
  { id: "green", label: "Green", swatchClass: "bg-emerald-600" },
  { id: "highlight", label: "Highlight", swatchClass: "bg-brand-yellow" },
];

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    editorialTone: {
      setEditorialTone: (tone: EditorialToneId) => ReturnType;
      unsetEditorialTone: () => ReturnType;
    };
  }
}

/**
 * Theme-aware editorial text tone mark.
 * Stores semantic CSS classes (`kbg-tone-*`) rather than raw hex colors so
 * Light and Dark themes adapt automatically with WCAG AA >= 4.5:1 contrast.
 */
export const EditorialTone = Mark.create({
  name: "editorialTone",
  addAttributes() {
    return {
      tone: {
        default: null,
        parseHTML: (el) => {
          const match = (el.className || "").match(/\bkbg-tone-(muted|red|blue|green|highlight)\b/);
          return match?.[1] ?? null;
        },
        renderHTML: (attrs) => {
          if (!attrs.tone) return {};
          return { class: `kbg-tone-${String(attrs.tone)}` };
        },
      },
    };
  },
  parseHTML() {
    return [
      {
        tag: "span[class]",
        getAttrs: (el) => {
          if (typeof el === "string") return false;
          const match = (el.className || "").match(/\bkbg-tone-(muted|red|blue|green|highlight)\b/);
          return match ? { tone: match[1] } : false;
        },
      },
    ];
  },
  renderHTML({ HTMLAttributes }) {
    if (!HTMLAttributes.class) return ["span", 0];
    return ["span", mergeAttributes(HTMLAttributes), 0];
  },
  addCommands() {
    return {
      setEditorialTone:
        (tone: EditorialToneId) =>
        ({ commands }) =>
          commands.setMark(this.name, { tone }),
      unsetEditorialTone:
        () =>
        ({ commands }) =>
          commands.unsetMark(this.name),
    };
  },
});
