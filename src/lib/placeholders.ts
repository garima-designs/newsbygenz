/**
 * Local WebP media path helpers for editorial mock content.
 */

export function getPlaceholderHeroPath(slug: string): string {
  return `/mock/articles/${slug}-hero.webp`;
}

export function getPlaceholderThumbPath(slug: string): string {
  return `/mock/articles/${slug}-card.webp`;
}

export function getPlaceholderAuthorAvatarPath(authorSlug: string): string {
  return `/mock/authors/${authorSlug}-192.webp`;
}

export function getPlaceholderShowCoverPath(showSlug: string): string {
  return `/mock/shows/${showSlug}.webp`;
}
