export const round1 = (n: number) => Math.round(n * 10) / 10;
export const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : null);
export const mean1 = (xs: number[]) => {
  const m = mean(xs);
  return m === null ? null : round1(m);
};
export const truncate = (s: string, max: number) => (s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`);

/** Lowercase, straighten quotes and collapse whitespace so texts can be compared. */
export const normalize = (s: string) =>
  s.toLowerCase().replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim();

const STOP = new Set(
  'a an and are as at be been by can did do does for from had has have how i if in into is it its me my of on or our that the their them then there these they this to was we were what when where which who why will with would you your about tell describe explain time'.split(' '),
);
export const tokenize = (s: string) =>
  (s.toLowerCase().match(/[a-z0-9][a-z0-9+#.]*/g) ?? []).map((t) => t.replace(/\.+$/, '')).filter((t) => t.length > 1 && !STOP.has(t));

/** Finds `quote` in `text` ignoring case, whitespace and quote style; returns the original substring. */
export function findVerbatim(text: string, quote: string): string | null {
  const words = quote.trim().replace(/^["'“”‘’]+|["'“”‘’.…]+$/g, '').split(/\s+/).filter(Boolean);
  if (!words.length || words.length > 60) return null;
  const pattern = words
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/['‘’]/g, "['‘’]").replace(/["“”]/g, '["“”]'))
    .join('\\s+');
  return new RegExp(pattern, 'i').exec(text)?.[0] ?? null;
}
