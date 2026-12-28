/**
 * Render-time cleanup for image alt text / titles / captions.
 *
 * Older rows in post_images were written with repeated SEO keyword
 * phrases tacked on ("... in this fairy tale kahani", "... a moral
 * story for kids and story for kids about courage"). That reads as
 * keyword stuffing to readers and search engines. The stored rows are
 * left untouched; this helper strips the repeated keyword tails at
 * render time and keeps the human sentence. If nothing is left, the
 * caller falls back to the story title, so alt text is never empty.
 */
const KEYWORD_TAILS: RegExp[] = [
  // "... in this fairy tale kahani" / "... in this adventure story for kids kahani"
  /\s+in this\s+(?:[\w-]+\s+){0,5}?(?:kahani|story for kids|moral story|bedtime story|fairy tale)\s*$/i,
  // "..., a moral story for kids and story for kids about courage"
  /[,\s]+(?:a|an|the)?\s*(?:moral story|bedtime story|fairy tale|story|kahani)(?:\s+for kids)?(?:\s+and\s+(?:story|kahani)(?:\s+for kids)?)?(?:\s+about\s+[\w\s-]+)?\s*$/i,
  // trailing bare keyword repeats
  /(?:\s+(?:story for kids|moral story|bedtime story|fairy tale|kahani|for kids))+\s*$/i,
];

export function cleanImageText(
  text: string | null | undefined,
  fallback: string
): string {
  let out = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!out) return fallback;
  // Only clean Latin-script text; Urdu alt text is left as written.
  if (/[\u0600-\u06FF]/.test(out)) return out;
  for (const re of KEYWORD_TAILS) {
    const next = out.replace(re, "").trim().replace(/[,;:]+$/, "").trim();
    // Never strip down to a fragment.
    if (next.split(/\s+/).filter(Boolean).length >= 4) out = next;
  }
  return out || fallback;
}
