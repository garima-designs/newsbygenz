"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import Placeholder from "@tiptap/extension-placeholder";
import Subscript from "@tiptap/extension-subscript";
import Superscript from "@tiptap/extension-superscript";
import { TableKit } from "@tiptap/extension-table";
import TaskItem from "@tiptap/extension-task-item";
import TaskList from "@tiptap/extension-task-list";
import TextAlign from "@tiptap/extension-text-align";
import { CharacterCount } from "@tiptap/extensions";
import StarterKit from "@tiptap/starter-kit";
import Youtube from "@tiptap/extension-youtube";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  BookOpen,
  CheckSquare,
  Code2,
  Eraser,
  Film,
  Heading2,
  Heading3,
  Heading4,
  ImagePlus,
  Images,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Newspaper,
  Palette,
  PlaySquare,
  Plus,
  Quote,
  Redo2,
  Replace,
  Strikethrough,
  Subscript as SubscriptIcon,
  Superscript as SuperscriptIcon,
  Table as TableIcon,
  Underline as UnderlineIcon,
  Undo2,
  Upload,
  Volume2,
  X,
} from "lucide-react";
import { deriveImageAltText } from "@/lib/editorial";
import { isInternalHref, parseLinkRelFlags } from "@/lib/editorialLinks";
import { cn } from "@/lib/utils";
import { AlsoReadDialog, type AlsoReadInsertPayload } from "./AlsoReadDialog";
import { AudioDialog, RelatedArticleDialog } from "./AudioAndRelatedDialogs";
import { LinkDialog, type LinkDialogApplyPayload } from "./LinkDialog";
import { EmbedDialog, GalleryDialog, VideoDialog } from "./RichBlockDialogs";
import { uploadImageFileWithProgress } from "./uploadMedia";
import { createEditorialLinkExtension } from "./extensions/EditorialLink";
import { EDITORIAL_TONES, EditorialTone, type EditorialToneId } from "./extensions/EditorialTone";
import {
  AudioBlockNode,
  EditorialImage,
  EditorialImagePickerContext,
  EmbedBlockNode,
  GalleryBlockNode,
  VideoBlockNode,
} from "./extensions/MediaBlocks";
import {
  AlsoReadEditorContext,
  CalloutBlockNode,
  EditorialIndent,
  FaqBlockNode,
  FootnoteBlockNode,
  KeyTakeawaysBlockNode,
  NewsletterCtaBlockNode,
  PullQuoteBlockNode,
  ReadAlsoBlockNode,
  RelatedArticleBlockNode,
  StatBlockNode,
  TimelineBlockNode,
} from "./extensions/RichEditorialBlocks";

export interface TiptapEditorHandle {
  insertInternalLink: (payload: {
    articleId: string;
    slug: string;
    title: string;
    hasHi?: boolean;
  }) => void;
  insertAlsoRead: (payload: AlsoReadInsertPayload) => void;
}

interface TiptapEditorProps {
  value: string;
  onChange: (html: string) => void;
  onPickMediaImage: (insertImageUrl: (url: string, alt?: string) => void) => void;
  lang?: "en" | "hi";
  headline?: string;
  currentArticleId?: string;
  editorHandleRef?: React.MutableRefObject<TiptapEditorHandle | null>;
}

type ModalKind = "embed" | "video" | "gallery" | "audio" | "related" | "also-read" | "link" | null;

interface SavedLinkState {
  from: number;
  to: number;
  text: string;
  href: string;
  isInternal: boolean;
  articleId: string;
  slug: string;
  openNewTab: boolean;
  nofollow: boolean;
  sponsored: boolean;
  ugc: boolean;
  isEditingExisting: boolean;
}

interface SlashItem {
  id: string;
  label: string;
  hint: string;
  run: () => void;
}

export function TiptapEditor({
  value,
  onChange,
  onPickMediaImage,
  lang = "en",
  headline = "",
  currentArticleId,
  editorHandleRef,
}: TiptapEditorProps) {
  const [modal, setModal] = useState<ModalKind>(null);
  const [savedLinkState, setSavedLinkState] = useState<SavedLinkState | null>(null);
  const [editingAlsoRead, setEditingAlsoRead] = useState<{
    pos: number;
    attrs: Partial<AlsoReadInsertPayload>;
  } | null>(null);

  const [showFindReplace, setShowFindReplace] = useState(false);
  const [findQuery, setFindQuery] = useState("");
  const [replaceQuery, setReplaceQuery] = useState("");
  const [matchCase, setMatchCase] = useState(false);

  const [slashQuery, setSlashQuery] = useState<string | null>(null);
  const [slashRange, setSlashRange] = useState<{ from: number; to: number } | null>(null);
  const [slashIndex, setSlashIndex] = useState(0);

  const [showInsertMenu, setShowInsertMenu] = useState(false);
  const [showImageMenu, setShowImageMenu] = useState(false);
  const [showToneMenu, setShowToneMenu] = useState(false);
  const [uploadStage, setUploadStage] = useState<"optimizing" | "uploading" | null>(null);
  const [uploadPercent, setUploadPercent] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState("");
  const [failedFiles, setFailedFiles] = useState<File[]>([]);

  const uploadInputId = useId();
  const handleFilesRef = useRef<(files: File[]) => Promise<void>>(async () => {});

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
      }),
      createEditorialLinkExtension(),
      EditorialTone,
      Subscript,
      Superscript,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      TaskList,
      TaskItem.configure({ nested: true }),
      TableKit.configure({ table: { resizable: true } }),
      CharacterCount.configure({ limit: null }),
      EditorialIndent,
      EditorialImage.configure({
        allowBase64: false,
        HTMLAttributes: { class: "my-4 rounded-xl border border-border max-w-full h-auto" },
      }),
      Youtube.configure({
        controls: true,
        nocookie: true,
        HTMLAttributes: { class: "my-4 w-full aspect-video rounded-xl" },
      }),
      EmbedBlockNode,
      VideoBlockNode,
      GalleryBlockNode,
      AudioBlockNode,
      CalloutBlockNode,
      KeyTakeawaysBlockNode,
      PullQuoteBlockNode,
      RelatedArticleBlockNode,
      ReadAlsoBlockNode,
      FaqBlockNode,
      TimelineBlockNode,
      StatBlockNode,
      FootnoteBlockNode,
      NewsletterCtaBlockNode,
      Placeholder.configure({
        placeholder:
          lang === "hi"
            ? "हिंदी में पूरी रिपोर्ट लिखें या '/' दबाकर ब्लॉक जोड़ें..."
            : "Write the story, type '/' for blocks, or drop/paste images from your computer...",
      }),
    ],
    content: value || "<p></p>",
    onUpdate: ({ editor: ed }) => {
      onChange(ed.getHTML());

      // Detect "/" slash-command trigger inside the current text block
      const { from, empty } = ed.state.selection;
      if (!empty) {
        setSlashQuery(null);
        return;
      }
      const $pos = ed.state.doc.resolve(from);
      const textBefore = $pos.parent.textBetween(0, $pos.parentOffset, undefined, "\ufffc");
      const slashMatch = textBefore.match(/(?:^|\s)\/([a-z0-9-]*)$/i);
      if (slashMatch) {
        const token = slashMatch[1] || "";
        const matchStartInBlock = textBefore.lastIndexOf("/");
        const absFrom = from - ($pos.parentOffset - matchStartInBlock);
        setSlashQuery(token.toLowerCase());
        setSlashRange({ from: absFrom, to: from });
        setSlashIndex(0);
      } else {
        setSlashQuery(null);
        setSlashRange(null);
      }
    },
    editorProps: {
      attributes: {
        lang,
        dir: "ltr",
        spellcheck: "true",
        class: cn(
          "prose max-w-none min-h-[380px] px-4 py-3 text-[15px] leading-relaxed text-text focus:outline-none [&_h2]:mt-5 [&_h2]:mb-2 [&_h2]:font-heading [&_h2]:text-xl [&_h2]:font-bold [&_h3]:mt-4 [&_h3]:mb-1.5 [&_h3]:font-heading [&_h3]:text-lg [&_h3]:font-bold [&_h4]:mt-3 [&_h4]:font-heading [&_h4]:font-bold [&_p]:mb-3 [&_blockquote]:border-l-4 [&_blockquote]:border-brand-red [&_blockquote]:pl-4 [&_blockquote]:italic [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5 [&_table]:w-full [&_table]:border-collapse [&_th]:border [&_th]:border-border [&_th]:bg-surface-muted/60 [&_th]:p-2 [&_td]:border [&_td]:border-border [&_td]:p-2 [&_ul[data-type='taskList']]:list-none [&_ul[data-type='taskList']]:pl-1 [&_li[data-type='taskItem']]:flex [&_li[data-type='taskItem']]:items-start [&_li[data-type='taskItem']]:gap-2",
          lang === "hi" &&
            "[font-family:var(--font-devanagari),sans-serif] leading-[1.75] tracking-normal [&_h2]:[font-family:var(--font-devanagari),sans-serif] [&_h2]:leading-[1.4] [&_h2]:tracking-normal [&_h3]:[font-family:var(--font-devanagari),sans-serif] [&_h3]:leading-[1.4] [&_h3]:tracking-normal"
        ),
      },
      handleDrop: (_view, event) => {
        const files = event.dataTransfer?.files;
        if (!files || files.length === 0) return false;
        const imageFiles = Array.from(files).filter((f) => f.type.startsWith("image/"));
        if (imageFiles.length === 0) return false;
        event.preventDefault();
        void handleFilesRef.current(imageFiles);
        return true;
      },
      handlePaste: (_view, event) => {
        const items = event.clipboardData?.items;
        if (!items) return false;
        const imageFiles: File[] = [];
        for (const item of Array.from(items)) {
          if (item.type.startsWith("image/")) {
            const file = item.getAsFile();
            if (file) imageFiles.push(file);
          }
        }
        if (imageFiles.length === 0) return false;
        event.preventDefault();
        void handleFilesRef.current(imageFiles);
        return true;
      },
    },
  });

  useEffect(() => {
    if (!editor) return;
    if (value && editor.getHTML() !== value && !editor.isFocused) {
      editor.commands.setContent(value, { emitUpdate: false });
    }
  }, [editor, value]);

  const openLinkDialog = useCallback(() => {
    if (!editor) return;
    const isLinkActive = editor.isActive("link");
    const attrs = editor.getAttributes("link") as Record<string, string | undefined>;
    const { from, to } = editor.state.selection;
    const selectedText = editor.state.doc.textBetween(from, to, " ");
    const href = String(attrs.href || "");
    const articleId = String(attrs["data-article-id"] || "");
    const slug = String(attrs["data-slug"] || "");
    const linkType = attrs["data-link-type"];
    const isInternal =
      linkType === "internal" || Boolean(articleId) || (href ? isInternalHref(href) : false);
    const relFlags = parseLinkRelFlags(attrs.rel);

    setSavedLinkState({
      from,
      to,
      text: selectedText,
      href,
      isInternal: isLinkActive ? isInternal : true,
      articleId,
      slug,
      openNewTab: attrs.target === "_blank",
      nofollow: relFlags.nofollow,
      sponsored: relFlags.sponsored,
      ugc: relFlags.ugc,
      isEditingExisting: isLinkActive,
    });
    setModal("link");
  }, [editor]);

  useEffect(() => {
    if (!editorHandleRef || !editor) return;
    editorHandleRef.current = {
      insertInternalLink: ({ articleId, slug, title, hasHi }) => {
        const href =
          lang === "hi" && hasHi !== false ? `/article/${slug}?lang=hi` : `/article/${slug}`;
        const { from, to } = editor.state.selection;
        const hasSelection = to > from;
        if (hasSelection) {
          editor
            .chain()
            .focus()
            .setLink({
              href,
              target: null,
              rel: null,
              ...({
                "data-article-id": articleId,
                "data-slug": slug,
                "data-link-type": "internal",
              } as Record<string, string>),
            })
            .run();
        } else {
          editor
            .chain()
            .focus()
            .insertContent({
              type: "text",
              text: title,
              marks: [
                {
                  type: "link",
                  attrs: {
                    href,
                    target: null,
                    rel: null,
                    "data-article-id": articleId,
                    "data-slug": slug,
                    "data-link-type": "internal",
                  },
                },
              ],
            })
            .run();
        }
      },
      insertAlsoRead: (payload) => {
        editor
          .chain()
          .focus()
          .insertContent({
            type: "readAlsoBlock",
            attrs: {
              articleId: payload.articleId,
              slug: payload.slug,
              url: payload.url,
              title: payload.title,
              titleHi: payload.titleHi,
              customTitle: payload.customTitle,
              customLabel: payload.customLabel,
              category: payload.category,
              hasHi: payload.hasHi ? "1" : "0",
            },
          })
          .run();
      },
    };
    return () => {
      editorHandleRef.current = null;
    };
  }, [editor, editorHandleRef, lang]);

  const alsoReadCtxValue = useMemo(
    () => ({
      lang,
      onEditAlsoRead: (pos: number, attrs: Record<string, unknown>) => {
        setEditingAlsoRead({
          pos,
          attrs: {
            articleId: String(attrs.articleId || ""),
            slug: String(attrs.slug || ""),
            url: String(attrs.url || ""),
            title: String(attrs.title || ""),
            titleHi: String(attrs.titleHi || ""),
            customTitle: String(attrs.customTitle || ""),
            customLabel: String(attrs.customLabel || ""),
            category: String(attrs.category || ""),
            hasHi: attrs.hasHi === "1" || attrs.hasHi === true,
          },
        });
        setModal("also-read");
      },
    }),
    [lang]
  );

  const handleComputerFiles = useCallback(
    async (files: File[]) => {
      if (!editor || files.length === 0) return;
      setUploadStage("optimizing");
      setUploadError("");
      setFailedFiles([]);
      const fallbackAlt = deriveImageAltText({ headline, fallback: "Editorial photograph" });
      try {
        if (files.length === 1) {
          setUploadPercent(5);
          const asset = await uploadImageFileWithProgress(
            files[0]!,
            fallbackAlt,
            (pct) => setUploadPercent(pct),
            {
              kind: "body",
              onStage: (stage) => setUploadStage(stage),
            }
          );
          setUploadError("");
          setFailedFiles([]);
          editor
            .chain()
            .focus()
            .insertContent({
              type: "image",
              attrs: {
                src: asset.url,
                alt: deriveImageAltText({
                  caption: undefined,
                  headline: headline || asset.alt,
                  fallback: "Editorial photograph",
                }),
                width: asset.width || null,
                height: asset.height || null,
                dataBlur: asset.blurDataURL || "",
              },
            })
            .run();
        } else {
          const uploadedItems: Array<{
            src: string;
            alt: string;
            width?: number;
            height?: number;
          }> = [];
          for (let i = 0; i < files.length; i++) {
            const base = Math.round((i / files.length) * 100);
            setUploadPercent(base);
            const asset = await uploadImageFileWithProgress(
              files[i]!,
              fallbackAlt,
              (pct) => {
                setUploadPercent(Math.min(99, Math.round(base + pct / files.length)));
              },
              {
                kind: "body",
                onStage: (stage) => setUploadStage(stage),
              }
            );
            uploadedItems.push({
              src: asset.url,
              alt: deriveImageAltText({
                headline: headline || asset.alt,
                fallback: `Gallery image ${i + 1}`,
              }),
              width: asset.width,
              height: asset.height,
            });
          }
          setUploadError("");
          setFailedFiles([]);
          editor
            .chain()
            .focus()
            .insertContent({
              type: "galleryBlock",
              attrs: {
                layout: "carousel",
                caption: "",
                items: JSON.stringify(uploadedItems),
              },
            })
            .run();
        }
      } catch (err) {
        setFailedFiles(files);
        setUploadError(err instanceof Error ? err.message : "Failed to upload image.");
      } finally {
        setUploadStage(null);
        setUploadPercent(null);
      }
    },
    [editor, headline]
  );

  useEffect(() => {
    handleFilesRef.current = handleComputerFiles;
  }, [handleComputerFiles]);

  const pickImageForNodeView = useCallback(
    (cb: (attrs: Record<string, unknown>) => void) => {
      onPickMediaImage((url, alt) =>
        cb({
          src: url,
          alt: deriveImageAltText({ headline: headline || alt, fallback: "Editorial photograph" }),
        })
      );
    },
    [headline, onPickMediaImage]
  );

  const slashItems = useMemo<SlashItem[]>(() => {
    if (!editor) return [];
    const clearSlashAnd = (fn: () => void) => {
      if (slashRange) {
        editor.chain().focus().deleteRange(slashRange).run();
      }
      setSlashQuery(null);
      setSlashRange(null);
      fn();
    };
    return [
      {
        id: "h2",
        label: "Heading 2",
        hint: "Major section header",
        run: () => clearSlashAnd(() => editor.chain().focus().toggleHeading({ level: 2 }).run()),
      },
      {
        id: "h3",
        label: "Heading 3",
        hint: "Subsection header",
        run: () => clearSlashAnd(() => editor.chain().focus().toggleHeading({ level: 3 }).run()),
      },
      {
        id: "h4",
        label: "Heading 4",
        hint: "Minor subheading",
        run: () => clearSlashAnd(() => editor.chain().focus().toggleHeading({ level: 4 }).run()),
      },
      {
        id: "checklist",
        label: "Checklist",
        hint: "Interactive check items",
        run: () => clearSlashAnd(() => editor.chain().focus().toggleTaskList().run()),
      },
      {
        id: "table",
        label: "Table (3x3)",
        hint: "Data comparison grid",
        run: () =>
          clearSlashAnd(() =>
            editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
          ),
      },
      {
        id: "code",
        label: "Code Block",
        hint: "Monospace snippet",
        run: () => clearSlashAnd(() => editor.chain().focus().toggleCodeBlock().run()),
      },
      {
        id: "divider",
        label: "Horizontal Divider",
        hint: "Section separator line",
        run: () => clearSlashAnd(() => editor.chain().focus().setHorizontalRule().run()),
      },
      {
        id: "callout",
        label: "Callout / Info Box",
        hint: "Highlighted context note",
        run: () =>
          clearSlashAnd(() => editor.chain().focus().insertContent({ type: "calloutBlock" }).run()),
      },
      {
        id: "takeaways",
        label: "Key Takeaways Box",
        hint: "Bullet summary box",
        run: () =>
          clearSlashAnd(() =>
            editor.chain().focus().insertContent({ type: "keyTakeawaysBlock" }).run()
          ),
      },
      {
        id: "pullquote",
        label: "Pull-Quote Spotlight",
        hint: "Featured editorial quote",
        run: () =>
          clearSlashAnd(() =>
            editor.chain().focus().insertContent({ type: "pullQuoteBlock" }).run()
          ),
      },
      {
        id: "stat",
        label: "Stat Highlight",
        hint: "Big metric / percentage",
        run: () =>
          clearSlashAnd(() => editor.chain().focus().insertContent({ type: "statBlock" }).run()),
      },
      {
        id: "faq",
        label: "FAQ Accordion",
        hint: "Collapsible Q&A list",
        run: () =>
          clearSlashAnd(() => editor.chain().focus().insertContent({ type: "faqBlock" }).run()),
      },
      {
        id: "timeline",
        label: "Event Timeline",
        hint: "Chronological dates & steps",
        run: () =>
          clearSlashAnd(() =>
            editor.chain().focus().insertContent({ type: "timelineBlock" }).run()
          ),
      },
      {
        id: "related",
        label: "Related Article Card",
        hint: "Pick an existing story",
        run: () => clearSlashAnd(() => setModal("related")),
      },
      {
        id: "readalso",
        label: "Also Read Block",
        hint: "Pick an article for inline Also Read",
        run: () =>
          clearSlashAnd(() => {
            setEditingAlsoRead(null);
            setModal("also-read");
          }),
      },
      {
        id: "footnote",
        label: "Footnote",
        hint: "Citation or reference note",
        run: () =>
          clearSlashAnd(() =>
            editor.chain().focus().insertContent({ type: "footnoteBlock" }).run()
          ),
      },
      {
        id: "newsletter",
        label: "Newsletter / Subscribe CTA",
        hint: "Branded subscription card",
        run: () =>
          clearSlashAnd(() =>
            editor.chain().focus().insertContent({ type: "newsletterCtaBlock" }).run()
          ),
      },
      {
        id: "embed",
        label: "Social / Map Embed",
        hint: "IG, X, YT, Spotify, Maps...",
        run: () => clearSlashAnd(() => setModal("embed")),
      },
      {
        id: "gallery",
        label: "Image Gallery",
        hint: "Multi-photo carousel/grid",
        run: () => clearSlashAnd(() => setModal("gallery")),
      },
      {
        id: "video",
        label: "Video Block",
        hint: "MP4 clip or video link",
        run: () => clearSlashAnd(() => setModal("video")),
      },
      {
        id: "audio",
        label: "Audio Clip",
        hint: "Podcast / voice report",
        run: () => clearSlashAnd(() => setModal("audio")),
      },
    ];
  }, [editor, slashRange]);

  const filteredSlashItems = useMemo(() => {
    if (slashQuery === null) return [];
    const q = slashQuery.trim().toLowerCase();
    return q
      ? slashItems.filter(
          (i) =>
            i.label.toLowerCase().includes(q) ||
            i.id.includes(q) ||
            i.hint.toLowerCase().includes(q)
        )
      : slashItems;
  }, [slashItems, slashQuery]);

  if (!editor) {
    return (
      <div className="min-h-[380px] rounded-xl border border-border bg-[var(--admin-card-subtle)] p-4 text-xs text-muted">
        Loading editor...
      </div>
    );
  }

  function handleReplaceAll() {
    if (!editor || !findQuery) return;
    const html = editor.getHTML();
    const escaped = findQuery.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escaped, matchCase ? "g" : "gi");
    // Replace inside text nodes outside HTML tags safely
    const nextHtml = html.replace(/(>[^<]*<)/g, (seg) => seg.replace(regex, replaceQuery));
    if (nextHtml !== html) {
      editor.commands.setContent(nextHtml, { emitUpdate: true });
    }
  }

  const charStorage = (
    editor.storage as { characterCount?: { words?: () => number; characters?: () => number } }
  ).characterCount;
  const wordCount = charStorage?.words ? charStorage.words() : 0;
  const charCount = charStorage?.characters ? charStorage.characters() : 0;

  return (
    <AlsoReadEditorContext.Provider value={alsoReadCtxValue}>
      <EditorialImagePickerContext.Provider value={pickImageForNodeView}>
        <div
          className="relative overflow-hidden rounded-xl border border-border bg-[var(--admin-card-subtle)]"
          onKeyDown={(e) => {
            if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
              e.preventDefault();
              openLinkDialog();
              return;
            }
            if (slashQuery !== null && filteredSlashItems.length > 0) {
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setSlashIndex((i) => (i + 1) % filteredSlashItems.length);
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setSlashIndex(
                  (i) => (i - 1 + filteredSlashItems.length) % filteredSlashItems.length
                );
              } else if (e.key === "Enter") {
                e.preventDefault();
                filteredSlashItems[slashIndex]?.run();
              } else if (e.key === "Escape") {
                setSlashQuery(null);
              }
            }
          }}
        >
          <input
            id={uploadInputId}
            type="file"
            multiple
            accept="image/jpeg,image/png,image/webp,image/avif,image/gif,image/heic,image/heif,.heic,.heif"
            className="sr-only"
            onChange={(e) => {
              if (e.target.files?.length) {
                void handleComputerFiles(Array.from(e.target.files));
                e.target.value = "";
              }
            }}
          />

          {/* Comprehensive Toolbar */}
          <div className="flex flex-wrap items-center gap-0.5 border-b border-border bg-[var(--admin-card)] p-2">
            {/* Headings & Formatting */}
            <ToolbarBtn
              label="Heading 2"
              active={editor.isActive("heading", { level: 2 })}
              onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
              icon={<Heading2 className="h-3.5 w-3.5" />}
            />
            <ToolbarBtn
              label="Heading 3"
              active={editor.isActive("heading", { level: 3 })}
              onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
              icon={<Heading3 className="h-3.5 w-3.5" />}
            />
            <ToolbarBtn
              label="Heading 4"
              active={editor.isActive("heading", { level: 4 })}
              onClick={() => editor.chain().focus().toggleHeading({ level: 4 }).run()}
              icon={<Heading4 className="h-3.5 w-3.5" />}
            />
            <ToolbarSep />
            <ToolbarBtn
              label="Bold"
              active={editor.isActive("bold")}
              onClick={() => editor.chain().focus().toggleBold().run()}
              icon={<Bold className="h-3.5 w-3.5" />}
            />
            <ToolbarBtn
              label="Italic"
              active={editor.isActive("italic")}
              onClick={() => editor.chain().focus().toggleItalic().run()}
              icon={<Italic className="h-3.5 w-3.5" />}
            />
            <ToolbarBtn
              label="Underline"
              active={editor.isActive("underline")}
              onClick={() => editor.chain().focus().toggleUnderline().run()}
              icon={<UnderlineIcon className="h-3.5 w-3.5" />}
            />
            <ToolbarBtn
              label="Strikethrough"
              active={editor.isActive("strike")}
              onClick={() => editor.chain().focus().toggleStrike().run()}
              icon={<Strikethrough className="h-3.5 w-3.5" />}
            />
            <div className="relative">
              <ToolbarBtn
                label="Theme-Aware Text Tone & Highlight"
                active={editor.isActive("editorialTone")}
                onClick={() => setShowToneMenu((v) => !v)}
                icon={<Palette className="h-3.5 w-3.5" />}
              />
              {showToneMenu && (
                <div
                  role="menu"
                  aria-label="Theme-aware editorial palette"
                  className="absolute top-9 left-0 z-30 w-44 rounded-xl border border-border bg-[var(--admin-card)] p-1.5 shadow-xl"
                >
                  {EDITORIAL_TONES.map((tone) => (
                    <button
                      key={tone.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        if (tone.id === "default") {
                          editor.chain().focus().unsetEditorialTone().run();
                        } else {
                          editor
                            .chain()
                            .focus()
                            .setEditorialTone(tone.id as EditorialToneId)
                            .run();
                        }
                        setShowToneMenu(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-text hover:bg-surface-muted/50"
                    >
                      <span
                        className={cn(
                          "h-3 w-3 shrink-0 rounded-full border border-border",
                          tone.swatchClass
                        )}
                      />
                      <span>{tone.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <ToolbarBtn
              label="Subscript"
              active={editor.isActive("subscript")}
              onClick={() => editor.chain().focus().toggleSubscript().run()}
              icon={<SubscriptIcon className="h-3.5 w-3.5" />}
            />
            <ToolbarBtn
              label="Superscript"
              active={editor.isActive("superscript")}
              onClick={() => editor.chain().focus().toggleSuperscript().run()}
              icon={<SuperscriptIcon className="h-3.5 w-3.5" />}
            />

            <ToolbarSep />

            {/* Lists, Alignment, Indent */}
            <ToolbarBtn
              label="Bullet List"
              active={editor.isActive("bulletList")}
              onClick={() => editor.chain().focus().toggleBulletList().run()}
              icon={<List className="h-3.5 w-3.5" />}
            />
            <ToolbarBtn
              label="Ordered List"
              active={editor.isActive("orderedList")}
              onClick={() => editor.chain().focus().toggleOrderedList().run()}
              icon={<ListOrdered className="h-3.5 w-3.5" />}
            />
            <ToolbarBtn
              label="Checklist"
              active={editor.isActive("taskList")}
              onClick={() => editor.chain().focus().toggleTaskList().run()}
              icon={<CheckSquare className="h-3.5 w-3.5" />}
            />
            <ToolbarBtn
              label="Align Left"
              active={editor.isActive({ textAlign: "left" })}
              onClick={() => editor.chain().focus().setTextAlign("left").run()}
              icon={<AlignLeft className="h-3.5 w-3.5" />}
            />
            <ToolbarBtn
              label="Align Center"
              active={editor.isActive({ textAlign: "center" })}
              onClick={() => editor.chain().focus().setTextAlign("center").run()}
              icon={<AlignCenter className="h-3.5 w-3.5" />}
            />
            <ToolbarBtn
              label="Align Right"
              active={editor.isActive({ textAlign: "right" })}
              onClick={() => editor.chain().focus().setTextAlign("right").run()}
              icon={<AlignRight className="h-3.5 w-3.5" />}
            />
            <ToolbarBtn
              label="Justify"
              active={editor.isActive({ textAlign: "justify" })}
              onClick={() => editor.chain().focus().setTextAlign("justify").run()}
              icon={<AlignJustify className="h-3.5 w-3.5" />}
            />
            <ToolbarBtn
              label="Increase Indent"
              active={false}
              onClick={() => editor.chain().focus().increaseIndent().run()}
              icon={<IndentIncrease className="h-3.5 w-3.5" />}
            />
            <ToolbarBtn
              label="Decrease Indent"
              active={false}
              onClick={() => editor.chain().focus().decreaseIndent().run()}
              icon={<IndentDecrease className="h-3.5 w-3.5" />}
            />

            <ToolbarSep />

            {/* Structure & Media */}
            <ToolbarBtn
              label="Blockquote"
              active={editor.isActive("blockquote")}
              onClick={() => editor.chain().focus().toggleBlockquote().run()}
              icon={<Quote className="h-3.5 w-3.5" />}
            />
            <ToolbarBtn
              label="Code Block"
              active={editor.isActive("codeBlock")}
              onClick={() => editor.chain().focus().toggleCodeBlock().run()}
              icon={<Code2 className="h-3.5 w-3.5" />}
            />
            <ToolbarBtn
              label="Divider"
              active={false}
              onClick={() => editor.chain().focus().setHorizontalRule().run()}
              icon={<Minus className="h-3.5 w-3.5" />}
            />
            <ToolbarBtn
              label="Insert Link (Ctrl+K)"
              active={editor.isActive("link")}
              onClick={openLinkDialog}
              icon={<Link2 className="h-3.5 w-3.5" />}
            />
            <ToolbarBtn
              label="Insert Also Read Block"
              active={false}
              onClick={() => {
                setEditingAlsoRead(null);
                setModal("also-read");
              }}
              icon={<Newspaper className="h-3.5 w-3.5 text-brand-red" />}
            />
            <ToolbarBtn
              label="Insert Table"
              active={editor.isActive("table")}
              onClick={() =>
                editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
              }
              icon={<TableIcon className="h-3.5 w-3.5" />}
            />

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowImageMenu((v) => !v)}
                title="Insert Image (Upload new or Choose from Media library)"
                aria-expanded={showImageMenu}
                className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs font-semibold text-text hover:bg-[var(--admin-card-subtle)]"
              >
                <ImagePlus className="h-3.5 w-3.5 text-brand-blue" />
                <span className="hidden md:inline">Insert Image</span>
              </button>
              {showImageMenu && (
                <div className="absolute top-9 left-0 z-30 w-52 rounded-xl border border-border bg-[var(--admin-card)] p-1.5 shadow-xl">
                  <label
                    htmlFor={uploadInputId}
                    onClick={() => setShowImageMenu(false)}
                    className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-text hover:bg-[var(--admin-card-subtle)]"
                  >
                    <Upload className="h-3.5 w-3.5 text-brand-blue" />
                    <span>Upload new</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setShowImageMenu(false);
                      onPickMediaImage((url, alt) => {
                        setUploadError("");
                        setFailedFiles([]);
                        editor
                          .chain()
                          .focus()
                          .setImage({
                            src: url,
                            alt: deriveImageAltText({
                              headline: headline || alt,
                              fallback: "Editorial photograph",
                            }),
                          })
                          .run();
                      });
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs font-semibold text-text hover:bg-[var(--admin-card-subtle)]"
                  >
                    <ImagePlus className="h-3.5 w-3.5 text-brand-blue" />
                    <span>Choose from Media library</span>
                  </button>
                </div>
              )}
            </div>
            <label
              htmlFor={uploadInputId}
              title="Upload Image from Computer"
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-lg px-2 text-xs font-semibold text-muted hover:bg-[var(--admin-card-subtle)] hover:text-text"
            >
              <Upload className="h-3.5 w-3.5" />
              <span className="sr-only">Upload image</span>
            </label>
            <ToolbarBtn
              label="Image Gallery"
              active={false}
              onClick={() => setModal("gallery")}
              icon={<Images className="h-3.5 w-3.5" />}
            />
            <ToolbarBtn
              label="Social / Map Embed"
              active={false}
              onClick={() => setModal("embed")}
              icon={<PlaySquare className="h-3.5 w-3.5" />}
            />
            <ToolbarBtn
              label="Video Block"
              active={false}
              onClick={() => setModal("video")}
              icon={<Film className="h-3.5 w-3.5" />}
            />
            <ToolbarBtn
              label="Audio Clip"
              active={false}
              onClick={() => setModal("audio")}
              icon={<Volume2 className="h-3.5 w-3.5" />}
            />
            <ToolbarBtn
              label="Related Article Card"
              active={false}
              onClick={() => setModal("related")}
              icon={<BookOpen className="h-3.5 w-3.5" />}
            />

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowInsertMenu((v) => !v)}
                className="inline-flex h-8 items-center gap-1 rounded-lg border border-border px-2 text-xs font-semibold text-text hover:bg-[var(--admin-card-subtle)]"
              >
                <Plus className="h-3.5 w-3.5 text-brand-red" />
                <span>Blocks</span>
              </button>
              {showInsertMenu && (
                <div className="absolute top-9 right-0 z-30 w-56 rounded-xl border border-border bg-[var(--admin-card)] p-1.5 shadow-xl">
                  {[
                    { label: "Also Read Block", type: "readAlsoBlock" },
                    { label: "Key Takeaways Box", type: "keyTakeawaysBlock" },
                    { label: "Pull-Quote Spotlight", type: "pullQuoteBlock" },
                    { label: "Callout / Info Box", type: "calloutBlock" },
                    { label: "Stat / Number Highlight", type: "statBlock" },
                    { label: "FAQ Accordion", type: "faqBlock" },
                    { label: "Event Timeline", type: "timelineBlock" },
                    { label: "Footnote", type: "footnoteBlock" },
                    { label: "Newsletter / Subscribe CTA", type: "newsletterCtaBlock" },
                  ].map((block) => (
                    <button
                      key={block.type}
                      type="button"
                      onClick={() => {
                        if (block.type === "readAlsoBlock") {
                          setEditingAlsoRead(null);
                          setModal("also-read");
                        } else {
                          editor.chain().focus().insertContent({ type: block.type }).run();
                        }
                        setShowInsertMenu(false);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs font-medium text-text hover:bg-surface-muted/50"
                    >
                      <span>{block.label}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <ToolbarSep />
            <ToolbarBtn
              label="Find & Replace"
              active={showFindReplace}
              onClick={() => setShowFindReplace((v) => !v)}
              icon={<Replace className="h-3.5 w-3.5" />}
            />
            <ToolbarBtn
              label="Clear Formatting"
              active={false}
              onClick={() => editor.chain().focus().unsetAllMarks().clearNodes().run()}
              icon={<Eraser className="h-3.5 w-3.5" />}
            />
            <ToolbarBtn
              label="Undo"
              active={false}
              onClick={() => editor.chain().focus().undo().run()}
              icon={<Undo2 className="h-3.5 w-3.5" />}
            />
            <ToolbarBtn
              label="Redo"
              active={false}
              onClick={() => editor.chain().focus().redo().run()}
              icon={<Redo2 className="h-3.5 w-3.5" />}
            />

            {uploadPercent !== null && (
              <span className="ml-auto rounded-full bg-brand-blue/10 px-3 py-1 text-xs font-bold text-brand-blue">
                {uploadStage === "optimizing"
                  ? "Optimizing image..."
                  : `Uploading... ${uploadPercent}%`}
              </span>
            )}
          </div>

          {/* Find & Replace Drawer */}
          {showFindReplace && (
            <div className="flex flex-wrap items-center gap-2 border-b border-border bg-[var(--admin-card)] px-3 py-2 text-xs">
              <input
                type="text"
                value={findQuery}
                onChange={(e) => setFindQuery(e.target.value)}
                placeholder="Find text..."
                className="rounded-lg border border-border bg-bg px-2.5 py-1 text-text"
              />
              <input
                type="text"
                value={replaceQuery}
                onChange={(e) => setReplaceQuery(e.target.value)}
                placeholder="Replace with..."
                className="rounded-lg border border-border bg-bg px-2.5 py-1 text-text"
              />
              <label className="inline-flex items-center gap-1 text-muted">
                <input
                  type="checkbox"
                  checked={matchCase}
                  onChange={(e) => setMatchCase(e.target.checked)}
                />
                Match case
              </label>
              <button
                type="button"
                onClick={handleReplaceAll}
                disabled={!findQuery}
                className="rounded-lg bg-brand-blue px-3 py-1 font-bold text-on-brand disabled:opacity-40"
              >
                Replace All
              </button>
              <button
                type="button"
                onClick={() => setShowFindReplace(false)}
                className="ml-auto rounded p-1 text-muted hover:text-text"
                aria-label="Close find and replace"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {uploadError && (
            <div
              role="alert"
              className="flex flex-wrap items-center justify-between gap-2 border-b border-brand-red/30 bg-brand-red/10 px-4 py-2 text-xs font-semibold text-brand-red"
            >
              <span>{uploadError}</span>
              <div className="flex items-center gap-2">
                {failedFiles.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleComputerFiles(failedFiles)}
                    className="rounded-lg bg-brand-red px-2.5 py-1 text-[11px] font-bold text-on-brand"
                  >
                    Retry
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setUploadError("");
                    setFailedFiles([]);
                  }}
                  className="underline"
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          <EditorContent editor={editor} />

          {/* Slash Command Menu ("/") */}
          {slashQuery !== null && filteredSlashItems.length > 0 && (
            <div
              role="listbox"
              aria-label="Slash command blocks"
              className="mx-3 mb-3 max-h-60 overflow-y-auto rounded-xl border border-border bg-[var(--admin-card)] p-1.5 shadow-xl"
            >
              <p className="px-2.5 py-1 text-[10px] font-bold tracking-wider text-muted uppercase">
                Insert Block ({filteredSlashItems.length} match)
              </p>
              {filteredSlashItems.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  role="option"
                  aria-selected={idx === slashIndex}
                  onClick={item.run}
                  className={cn(
                    "flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs",
                    idx === slashIndex
                      ? "bg-brand-blue text-on-brand"
                      : "text-text hover:bg-surface-muted/50"
                  )}
                >
                  <span className="font-semibold">{item.label}</span>
                  <span
                    className={cn(
                      "text-[11px]",
                      idx === slashIndex ? "text-on-brand/80" : "text-muted"
                    )}
                  >
                    {item.hint}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Word & Character Footer (Unlimited length) */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-[var(--admin-card)] px-3.5 py-1.5 text-[11px] text-muted">
            <span>
              {wordCount.toLocaleString()} words · {charCount.toLocaleString()} characters ·
              Unlimited
            </span>
            <span>
              Shortcuts: Ctrl+B/I/U · Ctrl+K Link · Type &ldquo;/&rdquo; for blocks · Drop images
            </span>
          </div>

          {/* Enhanced Link Dialog (Internal Article Picker + External URL) */}
          {modal === "link" && savedLinkState && (
            <LinkDialog
              initialText={savedLinkState.text}
              initialHref={savedLinkState.href}
              initialIsInternal={savedLinkState.isInternal}
              initialArticleId={savedLinkState.articleId || undefined}
              initialSlug={savedLinkState.slug || undefined}
              initialOpenNewTab={savedLinkState.openNewTab}
              initialNofollow={savedLinkState.nofollow}
              initialSponsored={savedLinkState.sponsored}
              initialUgc={savedLinkState.ugc}
              isEditingExisting={savedLinkState.isEditingExisting}
              excludeArticleId={currentArticleId}
              activeLang={lang}
              onClose={() => {
                setModal(null);
                editor
                  .chain()
                  .focus()
                  .setTextSelection({ from: savedLinkState.from, to: savedLinkState.to })
                  .run();
              }}
              onRemove={() => {
                editor
                  .chain()
                  .focus()
                  .setTextSelection({ from: savedLinkState.from, to: savedLinkState.to })
                  .extendMarkRange("link")
                  .unsetLink()
                  .run();
                setModal(null);
              }}
              onApply={(payload: LinkDialogApplyPayload) => {
                const linkAttrs = {
                  href: payload.href,
                  target: payload.target,
                  rel: payload.rel,
                  "data-article-id": payload.isInternal ? payload.articleId || null : null,
                  "data-slug": payload.isInternal ? payload.slug || null : null,
                  "data-link-type": payload.isInternal ? "internal" : "external",
                } as Parameters<ReturnType<typeof editor.chain>["setLink"]>[0];

                const textChanged = payload.text !== savedLinkState.text;
                if (textChanged || savedLinkState.from === savedLinkState.to) {
                  editor
                    .chain()
                    .focus()
                    .setTextSelection({ from: savedLinkState.from, to: savedLinkState.to })
                    .insertContent({
                      type: "text",
                      text: payload.text,
                      marks: [{ type: "link", attrs: linkAttrs }],
                    })
                    .run();
                } else {
                  editor
                    .chain()
                    .focus()
                    .setTextSelection({ from: savedLinkState.from, to: savedLinkState.to })
                    .extendMarkRange("link")
                    .setLink(linkAttrs)
                    .run();
                }
                setModal(null);
              }}
            />
          )}

          {/* Also Read Block Dialog (Insert / Edit) */}
          {modal === "also-read" && (
            <AlsoReadDialog
              excludeArticleId={currentArticleId}
              activeLang={lang}
              mode={editingAlsoRead ? "edit" : "insert"}
              initialValue={editingAlsoRead?.attrs}
              onClose={() => {
                setEditingAlsoRead(null);
                setModal(null);
              }}
              onSave={(payload) => {
                const nodeAttrs = {
                  articleId: payload.articleId,
                  slug: payload.slug,
                  url: payload.url,
                  title: payload.title,
                  titleHi: payload.titleHi,
                  customTitle: payload.customTitle,
                  customLabel: payload.customLabel,
                  category: payload.category,
                  hasHi: payload.hasHi ? "1" : "0",
                };
                if (editingAlsoRead) {
                  const { state } = editor;
                  const targetNode = state.doc.nodeAt(editingAlsoRead.pos);
                  if (targetNode) {
                    editor.view.dispatch(
                      state.tr.setNodeMarkup(editingAlsoRead.pos, undefined, nodeAttrs)
                    );
                  }
                } else {
                  editor
                    .chain()
                    .focus()
                    .insertContent({
                      type: "readAlsoBlock",
                      attrs: nodeAttrs,
                    })
                    .run();
                }
                setEditingAlsoRead(null);
                setModal(null);
              }}
            />
          )}

          {modal === "embed" && (
            <EmbedDialog
              onClose={() => setModal(null)}
              onInsert={({ embed, caption, align, width }) => {
                editor
                  .chain()
                  .focus()
                  .insertContent({
                    type: "embedBlock",
                    attrs: {
                      provider: embed.provider,
                      url: embed.url,
                      id: embed.id,
                      iframeSrc: embed.iframeSrc || "",
                      embedType: embed.embedType,
                      aspectRatio: embed.aspectRatio,
                      caption,
                      align,
                      width,
                    },
                  })
                  .run();
                setModal(null);
              }}
            />
          )}

          {modal === "video" && (
            <VideoDialog
              onClose={() => setModal(null)}
              onInsert={({ url, caption, width }) => {
                editor
                  .chain()
                  .focus()
                  .insertContent({
                    type: "videoBlock",
                    attrs: { url, caption, align: "center", width },
                  })
                  .run();
                setModal(null);
              }}
            />
          )}

          {modal === "gallery" && (
            <GalleryDialog
              onClose={() => setModal(null)}
              onPickMediaImage={onPickMediaImage}
              onInsert={({ items, layout, caption }) => {
                editor
                  .chain()
                  .focus()
                  .insertContent({
                    type: "galleryBlock",
                    attrs: { layout, caption, items: JSON.stringify(items) },
                  })
                  .run();
                setModal(null);
              }}
            />
          )}

          {modal === "audio" && (
            <AudioDialog
              onClose={() => setModal(null)}
              onInsert={({ url, title, caption }) => {
                editor
                  .chain()
                  .focus()
                  .insertContent({
                    type: "audioBlock",
                    attrs: { url, title, caption },
                  })
                  .run();
                setModal(null);
              }}
            />
          )}

          {modal === "related" && (
            <RelatedArticleDialog
              onClose={() => setModal(null)}
              onInsert={({ slug, title, category, image }) => {
                editor
                  .chain()
                  .focus()
                  .insertContent({
                    type: "relatedArticleBlock",
                    attrs: { slug, title, category, image },
                  })
                  .run();
                setModal(null);
              }}
            />
          )}
        </div>
      </EditorialImagePickerContext.Provider>
    </AlsoReadEditorContext.Provider>
  );
}

function ToolbarBtn({
  label,
  active,
  onClick,
  icon,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={cn(
        "inline-flex h-8 w-8 items-center justify-center rounded-lg text-text transition-colors",
        active ? "bg-brand-blue text-on-brand" : "hover:bg-[var(--admin-card-subtle)]"
      )}
    >
      {icon}
    </button>
  );
}

function ToolbarSep() {
  return <span aria-hidden="true" className="mx-1 h-5 w-px bg-border" />;
}
