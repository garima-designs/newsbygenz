import type { Metadata } from "next";
import { Suspense } from "react";
import { Container } from "@/components/ui/Container";
import { SavedArticlesView } from "@/features/articles/SavedArticlesView";

export const metadata: Metadata = {
  title: "Saved Articles",
  description: "Stories bookmarked in this browser for later reading on Khabar By GenZ.",
};

export default function SavedPage() {
  return (
    <Suspense
      fallback={
        <Container className="py-12">
          <div className="skeleton-shimmer h-40 rounded-card bg-surface" />
        </Container>
      }
    >
      <SavedArticlesView />
    </Suspense>
  );
}
