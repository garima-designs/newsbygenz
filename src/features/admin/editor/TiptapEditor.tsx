"use client";

import { useEffect } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import StarterKit from "@tiptap/starter-kit";
import Youtube from "@tiptap/extension-youtube";
import {
  Bold,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  Youtube as YoutubeIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface TiptapEditorProps {
  value: string;
  onChange: (html: string) => void;
  onPickMediaImage: (insertImageUrl: (url: string, alt?: string) => void) => void;
}

export function TiptapEditor({ value, onChange, onPickMediaImage }: TiptapEditorProps) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
      }),
      Link.configure({
        openOnClick: false,
        HTMLAttributes: { class: "text-brand-blue underline" },
      }),
      Image.configure({
        HTMLAttributes: { class: "my-4 rounded-xl border border-border max-w-full h-auto" },
      }),
      Youtube.configure({
        controls: true,
        nocookie: true,
        HTMLAttributes: { class: "my-4 w-full aspect-video rounded-xl" },
      }),
      Placeholder.configure({
        placeholder:
          "Write the full story, add subheadings, blockquotes, images, or YouTube explainers...",
      }),
    ],
    content: value || "<p></p>",
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getHTML());
    },
    editorProps: {
      attributes: {
        class:
          "prose max-w-none min-h-[320px] px-4 py-3 text-sm leading-relaxed text-text focus:outline-none [&_h2]:mt-5 [&_h2]:mb-2 [&_h2]:font-heading [&_h2]:text-xl [&_h2]:font-bold [&_h3]:mt-4 [&_h3]:mb-1.5 [&_h3]:font-heading [&_h3]:text-lg [&_h3]:font-bold [&_p]:mb-3 [&_blockquote]:border-l-4 [&_blockquote]:border-brand-red [&_blockquote]:pl-4 [&_blockquote]:italic [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5",
      },
    },
  });

  useEffect(() => {
    if (!editor) return;
    if (value && editor.getHTML() !== value && !editor.isFocused) {
      editor.commands.setContent(value, { emitUpdate: false });
    }
  }, [editor, value]);

  if (!editor) {
    return (
      <div className="min-h-[360px] rounded-xl border border-border bg-[var(--admin-card-subtle)] p-4 text-xs text-muted">
        Loading editor...
      </div>
    );
  }

  function handleSetLink() {
    if (!editor) return;
    const prev = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("Enter link URL (https://...):", prev || "https://");
    if (url === null) return;
    if (!url.trim()) {
      editor.chain().focus().unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
  }

  function handleAddYoutube() {
    if (!editor) return;
    const url = window.prompt("Paste YouTube URL:");
    if (!url?.trim()) return;
    editor.commands.setYoutubeVideo({ src: url.trim() });
  }

  const tools = [
    {
      label: "H2 Heading",
      icon: Heading2,
      active: editor.isActive("heading", { level: 2 }),
      action: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      label: "H3 Heading",
      icon: Heading3,
      active: editor.isActive("heading", { level: 3 }),
      action: () => editor.chain().focus().toggleHeading({ level: 3 }).run(),
    },
    {
      label: "Bold",
      icon: Bold,
      active: editor.isActive("bold"),
      action: () => editor.chain().focus().toggleBold().run(),
    },
    {
      label: "Italic",
      icon: Italic,
      active: editor.isActive("italic"),
      action: () => editor.chain().focus().toggleItalic().run(),
    },
    {
      label: "Bullet List",
      icon: List,
      active: editor.isActive("bulletList"),
      action: () => editor.chain().focus().toggleBulletList().run(),
    },
    {
      label: "Ordered List",
      icon: ListOrdered,
      active: editor.isActive("orderedList"),
      action: () => editor.chain().focus().toggleOrderedList().run(),
    },
    {
      label: "Blockquote",
      icon: Quote,
      active: editor.isActive("blockquote"),
      action: () => editor.chain().focus().toggleBlockquote().run(),
    },
    {
      label: "Link",
      icon: Link2,
      active: editor.isActive("link"),
      action: handleSetLink,
    },
    {
      label: "Insert Image from Library",
      icon: ImagePlus,
      active: false,
      action: () =>
        onPickMediaImage((url, alt) => {
          editor
            .chain()
            .focus()
            .setImage({ src: url, alt: alt || "Story image" })
            .run();
        }),
    },
    {
      label: "Embed YouTube",
      icon: YoutubeIcon,
      active: false,
      action: handleAddYoutube,
    },
  ];

  return (
    <div className="overflow-hidden rounded-xl border border-border bg-[var(--admin-card-subtle)]">
      <div className="flex flex-wrap items-center gap-1 border-b border-border bg-[var(--admin-card)] p-2">
        {tools.map((tool) => {
          const Icon = tool.icon;
          return (
            <button
              key={tool.label}
              type="button"
              onClick={tool.action}
              title={tool.label}
              aria-label={tool.label}
              className={cn(
                "inline-flex h-8 w-8 items-center justify-center rounded-lg text-text transition-colors",
                tool.active ? "bg-brand-blue text-on-brand" : "hover:bg-[var(--admin-card-subtle)]"
              )}
            >
              <Icon className="h-4 w-4" />
            </button>
          );
        })}
      </div>

      <EditorContent editor={editor} />
    </div>
  );
}
