import { ExtractedColors } from '../types/template';

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h * 360, s * 100, l * 100];
}

function hslToHex(h: number, s: number, l: number): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = clamp(s, 0, 100) / 100;
  const lig = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;

  let r = 0;
  let g = 0;
  let b = 0;
  if (hue < 60) {
    r = c;
    g = x;
  } else if (hue < 120) {
    r = x;
    g = c;
  } else if (hue < 180) {
    g = c;
    b = x;
  } else if (hue < 240) {
    g = x;
    b = c;
  } else if (hue < 300) {
    r = x;
    b = c;
  } else {
    r = c;
    b = x;
  }

  const toHex = (n: number) =>
    Math.round((n + m) * 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

const colorCache = new Map<string, ExtractedColors>();

export function buildHarmonizedColors(
  r: number,
  g: number,
  b: number,
  isDark = false
): ExtractedColors {
  const [h, s] = rgbToHsl(r, g, b);
  const refinedSat = clamp(s, 14, 34);

  if (isDark) {
    return {
      accent: hslToHex(h, clamp(refinedSat + 10, 22, 42), 68),
      accentInk: '#121210',
      ambientA: hslToHex(h, clamp(refinedSat, 14, 28), 22),
      ambientB: hslToHex(h + 38, clamp(refinedSat - 4, 12, 24), 19),
      ambientC: hslToHex(h - 32, clamp(refinedSat - 2, 12, 26), 21),
    };
  }

  return {
    accent: hslToHex(h, clamp(refinedSat + 4, 18, 36), 31),
    accentInk: '#f7f6f2',
    ambientA: hslToHex(h, clamp(refinedSat, 16, 30), 84),
    ambientB: hslToHex(h + 34, clamp(refinedSat - 4, 14, 26), 87),
    ambientC: hslToHex(h - 28, clamp(refinedSat - 4, 14, 26), 86),
  };
}

export async function extractColorsFromImage(
  imageUrl: string,
  fallbackHex: string,
  isDark = false
): Promise<ExtractedColors> {
  const cacheKey = `${imageUrl}::${isDark ? 'dark' : 'light'}`;
  const cached = colorCache.get(cacheKey);
  if (cached) return cached;

  return new Promise((resolve) => {
    const fallback = () => {
      const clean = fallbackHex.replace('#', '');
      const num = parseInt(clean.length === 6 ? clean : '5b6b5c', 16);
      const result = buildHarmonizedColors((num >> 16) & 255, (num >> 8) & 255, num & 255, isDark);
      colorCache.set(cacheKey, result);
      resolve(result);
    };

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const size = 28;
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          fallback();
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let wSum = 0;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 180) continue;

          const [, s, l] = rgbToHsl(r, g, b);
          // Favor natural mid-tones with moderate chroma over pure white/black backgrounds
          if (l < 14 || l > 92) continue;
          const weight = 0.6 + (s / 100) * 1.9;
          rSum += r * weight;
          gSum += g * weight;
          bSum += b * weight;
          wSum += weight;
        }

        if (wSum === 0) {
          fallback();
          return;
        }

        const result = buildHarmonizedColors(rSum / wSum, gSum / wSum, bSum / wSum, isDark);
        colorCache.set(cacheKey, result);
        resolve(result);
      } catch {
        fallback();
      }
    };
    img.onerror = fallback;
    img.src = imageUrl;
  });
}
