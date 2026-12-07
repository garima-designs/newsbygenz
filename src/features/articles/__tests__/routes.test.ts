import { createElement, Suspense } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import ArticlePage from "@/app/(site)/article/[slug]/page";
import CategoryPage from "@/app/(site)/[category]/page";

describe("Dynamic route Suspense wrappers (Cache Components safe)", () => {
  it("renders synchronous Suspense shells for /article/[slug] and /[category] without awaiting params outside Suspense", () => {
    const articleElement = ArticlePage({
      params: Promise.resolve({ slug: "youth-push-digital-privacy-bill" }),
    });
    expect(articleElement.type).toBe(Suspense);

    const categoryElement = CategoryPage({
      params: Promise.resolve({ category: "politiq" }),
    });
    expect(categoryElement.type).toBe(Suspense);

    const fallbackHtml = renderToStaticMarkup(
      createElement("div", null, articleElement.props.fallback)
    );
    expect(fallbackHtml).toContain("Loading article");
  });
});
