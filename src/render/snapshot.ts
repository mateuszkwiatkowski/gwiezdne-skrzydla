/**
 * A small JPEG (4:3, from the middle of the screen) of a canvas that was just rendered, for the
 * photo album. About 10 KB, so many fit in the save. Null if the browser refuses.
 */
export function snapshot(src: HTMLCanvasElement, width = 192): string | null {
  try {
    const height = (width * 3) / 4;
    const c = document.createElement('canvas');
    c.width = width;
    c.height = height;
    const w = Math.min(src.width, (src.height * 4) / 3);
    const h = (w * 3) / 4;
    c.getContext('2d')!.drawImage(src, (src.width - w) / 2, (src.height - h) / 2, w, h, 0, 0, width, height);
    return c.toDataURL('image/jpeg', 0.72);
  } catch {
    return null;
  }
}
