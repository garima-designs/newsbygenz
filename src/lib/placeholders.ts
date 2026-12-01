/**
 * Local SVG placeholder path helpers for mock content.
 * NOTE: Real editorial photography, author avatars, and show posters will be
 * served from cloud storage / CMS in production.
 */

export function getPlaceholderHeroPath(slug: string): string {
  return `/mock/articles/${slug}-hero.svg`;
}

export function getPlaceholderThumbPath(slug: string): string {
  return `/mock/articles/${slug}-thumb.svg`;
}

export function getPlaceholderAuthorAvatarPath(authorSlug: string): string {
  return `/mock/authors/${authorSlug}.svg`;
}

export function getPlaceholderShowCoverPath(showSlug: string): string {
  return `/mock/shows/${showSlug}.svg`;
}
