/** Device detection used to pick input layout and quality profile. */

export interface DeviceInfo {
  touch: boolean;
  tablet: boolean;
  ipad: boolean;
  safari: boolean;
  dpr: number;
}

export function detectDevice(): DeviceInfo {
  const ua = navigator.userAgent;
  const maxTouch = navigator.maxTouchPoints || 0;
  // iPadOS Safari pretends to be a Mac; the touch points give it away.
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && maxTouch > 1);
  const mobileUa = /Android|iPhone|iPad|Mobile/.test(ua);
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  const touch = ipad || mobileUa || (coarse && maxTouch > 0);
  const safari = /Safari/.test(ua) && !/Chrome|Chromium|Edg/.test(ua);
  const forced = new URLSearchParams(location.search).get('touch');
  return {
    touch: forced === '1' ? true : forced === '0' ? false : touch,
    tablet: ipad || (touch && Math.min(screen.width, screen.height) >= 600),
    ipad,
    safari,
    dpr: window.devicePixelRatio || 1,
  };
}

export function hasWebGL2(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!c.getContext('webgl2');
  } catch {
    return false;
  }
}
