import type { Metadata } from "next";
import { Suspense } from "react";
import { Container } from "@/components/ui/Container";
import { SavedArticlesView } from "@/features/articles/SavedArticlesView";

export const metadata: Metadata = {
  title: "Saved Articles",
  description: "Stories bookmarked in this browser for later reading on Khabar By GenZ.",
  robots: {
    index: false,
    follow: true,
  },
};

export default function SavedPage() {
  return (
    <Suspense
      fallback={
        <Container className="pt-6 pb-16 md:pt-8">
          <div className="skeleton-shimmer h-10 w-56 rounded-pill" />
          <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[1, 2, 3, 4].map((slot) => (
              <div key={slot} className="skeleton-shimmer h-80 rounded-card border border-border" />
            ))}
          </div>
        </Container>
      }
    >
      <SavedArticlesView />
    </Suspense>
  );
}
