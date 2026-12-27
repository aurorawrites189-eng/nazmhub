import poemsData from "./poems.json";

/**
 * Kids' poems (Nazm / Poem section) — DATA-DRIVEN on purpose.
 *
 * To add a new poem (e.g. the daily routine), append ONE entry to
 * lib/poems.json with: slug, published (YYYY-MM-DD), theme, keywords,
 * image {src, title, alt} (put the image file in public/poems/),
 * en {title, description, lines[]} and ur {title, description, lines[]}.
 * The hub page (/poems), the poem page (/poems/<slug>) and the sitemap
 * (scripts/generate-sitemaps.mjs reads the same JSON) pick it up
 * automatically on the next deploy — no page code changes needed.
 * Poems must be original, never copied from a published poem.
 */
export interface PoemText {
  title: string;
  description: string;
  lines: string[];
}

export interface Poem {
  slug: string;
  published: string;
  theme: string;
  keywords: string[];
  image: { src: string; title: string; alt: string };
  en: PoemText;
  ur: PoemText;
}

export const POEMS = poemsData as Poem[];

export function getPoem(slug: string): Poem | undefined {
  return POEMS.find((p) => p.slug === slug);
}
