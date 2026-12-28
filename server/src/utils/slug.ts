/**
 * Generates an SEO-friendly lowercase hyphenated slug.
 */
export function toSlug(input: string, maxLength = 180): string {
  const cleaned = input
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');

  return cleaned.slice(0, maxLength).replace(/-+$/, '');
}
