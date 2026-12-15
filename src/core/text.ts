/** Escape text before it goes into innerHTML. */
export function esc(s: string): string {
  return s.replace(/[&<>"'`]/g, (c) => `&#${c.charCodeAt(0)};`);
}

/**
 * A name typed by the player or read from a save: trimmed, short, and without characters that could
 * turn into HTML (names end up in bubbles and the album). Empty → ''.
 */
export function cleanName(v: unknown, max = 20): string {
  if (typeof v !== 'string') return '';
  return v.replace(/[<>&"'`\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
}
