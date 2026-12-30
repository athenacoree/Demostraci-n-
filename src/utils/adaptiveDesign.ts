import {
  AdaptiveDesignReport,
  BubblePhysicsMode,
  BusinessTemplate,
  BusinessType,
  FontPairingId,
} from '../types/template';
import { PALETTE_DEFINITIONS } from '../data/defaultTemplate';

interface RGB {
  r: number;
  g: number;
  b: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function hexToRgb(hex: string): RGB {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function rgbToHex({ r, g, b }: RGB): string {
  const toHex = (n: number) =>
    clamp(Math.round(n), 0, 255)
      .toString(16)
      .padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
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

function hslToRgb(h: number, s: number, l: number): RGB {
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
  return {
    r: (r + m) * 255,
    g: (g + m) * 255,
    b: (b + m) * 255,
  };
}

function hslToHex(h: number, s: number, l: number): string {
  return rgbToHex(hslToRgb(h, s, l));
}

function relativeLuminance({ r, g, b }: RGB): number {
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(hexA: string, hexB: string): number {
  const lumA = relativeLuminance(hexToRgb(hexA));
  const lumB = relativeLuminance(hexToRgb(hexB));
  const lighter = Math.max(lumA, lumB);
  const darker = Math.min(lumA, lumB);
  return Number(((lighter + 0.05) / (darker + 0.05)).toFixed(2));
}

interface ImageSample {
  dominant: RGB;
  secondary: RGB;
  avgLuminance: number;
}

const sampleCache = new Map<string, ImageSample>();

async function sampleImage(url: string, fallbackHex: string): Promise<ImageSample> {
  const cached = sampleCache.get(url);
  if (cached) return cached;

  const fallback = (): ImageSample => {
    const rgb = hexToRgb(fallbackHex);
    const [h, s, l] = rgbToHsl(rgb.r, rgb.g, rgb.b);
    return {
      dominant: rgb,
      secondary: hslToRgb(h + 32, s * 0.85, clamp(l + 6, 20, 82)),
      avgLuminance: relativeLuminance(rgb),
    };
  };

  if (!url) return fallback();

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 28;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) {
          resolve(fallback());
          return;
        }
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let wSum = 0;
        let lumSum = 0;
        let lumCount = 0;

        // Warm/cool secondary bucket
        let secRSum = 0;
        let secGSum = 0;
        let secBSum = 0;
        let secW = 0;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 180) continue;

          lumSum += relativeLuminance({ r, g, b });
          lumCount += 1;

          const [, s, l] = rgbToHsl(r, g, b);
          if (l < 12 || l > 93) continue;

          const weight = 0.5 + (s / 100) * 2.1;
          rSum += r * weight;
          gSum += g * weight;
          bSum += b * weight;
          wSum += weight;

          if (l > 30 && l < 78) {
            secRSum += r;
            secGSum += g;
            secBSum += b;
            secW += 1;
          }
        }

        if (wSum === 0 || lumCount === 0) {
          resolve(fallback());
          return;
        }

        const dominant: RGB = { r: rSum / wSum, g: gSum / wSum, b: bSum / wSum };
        const secondary: RGB =
          secW > 0
            ? { r: secRSum / secW, g: secGSum / secW, b: secBSum / secW }
            : dominant;

        const result: ImageSample = {
          dominant,
          secondary,
          avgLuminance: lumSum / lumCount,
        };
        sampleCache.set(url, result);
        resolve(result);
      } catch {
        resolve(fallback());
      }
    };
    img.onerror = () => resolve(fallback());
    img.src = url;
  });
}

function getBusinessDefaults(type: BusinessType): {
  fontId: FontPairingId;
  bubbleMode: BubblePhysicsMode;
  cardRadiusPx: number;
  photoFilter: string;
  label: string;
} {
  switch (type) {
    case 'estudio-creativo':
      return {
        fontId: 'architectural',
        bubbleMode: 'orbit',
        cardRadiusPx: 20,
        photoFilter: 'contrast(1.03) saturate(0.96)',
        label: 'tipografía arquitectónica y órbita equilibrada',
      };
    case 'boutique':
      return {
        fontId: 'gallery',
        bubbleMode: 'float',
        cardRadiusPx: 24,
        photoFilter: 'contrast(1.02) saturate(0.94)',
        label: 'serif de galería clásica y flotación pausada',
      };
    case 'bienestar':
      return {
        fontId: 'editorial',
        bubbleMode: 'float',
        cardRadiusPx: 30,
        photoFilter: 'brightness(1.01) saturate(0.92)',
        label: 'formas orgánicas amplias y movimiento sereno',
      };
    case 'floristeria':
      return {
        fontId: 'gallery',
        bubbleMode: 'float',
        cardRadiusPx: 28,
        photoFilter: 'saturate(0.98) contrast(1.01)',
        label: 'estética editorial botánica y flotación ligera',
      };
    case 'servicios':
      return {
        fontId: 'architectural',
        bubbleMode: 'float',
        cardRadiusPx: 18,
        photoFilter: 'contrast(1.02) saturate(0.95)',
        label: 'estructura nítida de alto contraste y lectura directa',
      };
    case 'gastronomia':
    default:
      return {
        fontId: 'editorial',
        bubbleMode: 'float',
        cardRadiusPx: 26,
        photoFilter: 'saturate(1.03) contrast(1.01)',
        label: 'serif cálida contemporánea y movimiento natural',
      };
  }
}

export async function analyzeBusinessDesign(
  template: BusinessTemplate
): Promise<AdaptiveDesignReport> {
  const typeDefaults = getBusinessDefaults(template.profile.businessType || 'gastronomia');

  // If admin explicitly disabled auto-adapt, return chosen overrides cleanly
  if (!template.design.autoAdapt) {
    const manualPalette =
      PALETTE_DEFINITIONS.find((p) => p.id === template.design.overridePaletteId) ??
      PALETTE_DEFINITIONS[0];
    const selectedFontId = template.design.overrideFontPairingId ?? typeDefaults.fontId;
    const selectedBubbleMode = template.design.overrideBubbleMode ?? typeDefaults.bubbleMode;
    return {
      isDark: manualPalette.isDark,
      dominantHex: manualPalette.accent,
      secondaryHex: manualPalette.ambientA,
      contrastRatioAccent: contrastRatio(manualPalette.accent, manualPalette.accentInk),
      contrastRatioText: contrastRatio(manualPalette.ink, manualPalette.canvas),
      analyzedImagesCount: 0,
      selectedFontId,
      selectedBubbleMode,
      cardRadiusPx: typeDefaults.cardRadiusPx,
      photoFilter: typeDefaults.photoFilter,
      reasoningSummary: `Modo manual activo desde administración (${manualPalette.name}).`,
      tokens: {
        canvas: manualPalette.canvas,
        surface: manualPalette.surface,
        surfaceSubtle: manualPalette.surfaceSubtle,
        ink: manualPalette.ink,
        inkMuted: manualPalette.inkMuted,
        border: manualPalette.border,
        accent: manualPalette.accent,
        accentInk: manualPalette.accentInk,
        ambientA: manualPalette.ambientA,
        ambientB: manualPalette.ambientB,
        ambientC: manualPalette.ambientC,
        bubbleRim: manualPalette.bubbleRim,
      },
    };
  }

  // Analyze logo (weighted strongly) + up to 5 featured offering photos
  const targets: { url: string; fallback: string; weight: number }[] = [];
  if (template.profile.logoUrl?.trim()) {
    targets.push({ url: template.profile.logoUrl.trim(), fallback: '#5d6c5d', weight: 1.8 });
  }
  template.offerings.slice(0, 5).forEach((item, idx) => {
    targets.push({
      url: item.imageUrl,
      fallback: item.fallbackColor || '#8c887b',
      weight: item.featured || idx < 2 ? 1.3 : 0.9,
    });
  });

  const samples = await Promise.all(
    targets.map((t) => sampleImage(t.url, t.fallback).then((s) => ({ ...s, weight: t.weight })))
  );

  let dR = 0;
  let dG = 0;
  let dB = 0;
  let sR = 0;
  let sG = 0;
  let sB = 0;
  let wTotal = 0;
  let avgLum = 0;

  for (const s of samples) {
    dR += s.dominant.r * s.weight;
    dG += s.dominant.g * s.weight;
    dB += s.dominant.b * s.weight;
    sR += s.secondary.r * s.weight;
    sG += s.secondary.g * s.weight;
    sB += s.secondary.b * s.weight;
    avgLum += s.avgLuminance * s.weight;
    wTotal += s.weight;
  }

  const dominant: RGB = wTotal
    ? { r: dR / wTotal, g: dG / wTotal, b: dB / wTotal }
    : { r: 95, g: 112, b: 96 };
  const secondary: RGB = wTotal
    ? { r: sR / wTotal, g: sG / wTotal, b: sB / wTotal }
    : { r: 168, g: 158, b: 140 };
  const globalLuminance = wTotal ? avgLum / wTotal : 0.52;

  const [domH, domS] = rgbToHsl(dominant.r, dominant.g, dominant.b);
  const [secH] = rgbToHsl(secondary.r, secondary.g, secondary.b);

  // Choose dark atmospheric mode only if the photography set is clearly moody/low-key
  const isDark = globalLuminance < 0.24;

  // Compute refined neutral canvas & surfaces tinted lightly (<5% saturation)
  const neutralSat = clamp(domS * 0.12, 2, 5);
  const canvas = isDark ? hslToHex(domH, neutralSat, 8) : hslToHex(domH, neutralSat + 1, 96.5);
  const surface = isDark ? hslToHex(domH, neutralSat, 12.5) : hslToHex(domH, Math.max(1, neutralSat - 1), 99.5);
  const surfaceSubtle = isDark ? hslToHex(domH, neutralSat, 16) : hslToHex(domH, neutralSat + 2, 92.8);
  const ink = isDark ? hslToHex(domH, 6, 94) : hslToHex(domH, 8, 12);
  const inkMuted = isDark ? hslToHex(domH, 5, 68) : hslToHex(domH, 5, 36);
  const border = isDark ? 'rgba(244, 242, 236, 0.13)' : 'rgba(27, 26, 23, 0.11)';

  // Guarantee WCAG AA (>= 4.5:1) contrast for accent vs accentInk
  const accentSat = clamp(domS * 0.85, 18, 36);
  let accentLig = isDark ? 68 : 29;
  const accentInk = isDark ? '#121210' : '#f7f6f2';
  let accent = hslToHex(domH, accentSat, accentLig);
  while (contrastRatio(accent, accentInk) < 4.7 && accentLig > 16 && accentLig < 84) {
    accentLig += isDark ? 3 : -3;
    accent = hslToHex(domH, accentSat, accentLig);
  }

  // Ambient lighting blooms derived directly from dominant + secondary photo tones
  const ambientA = isDark
    ? hslToHex(domH, clamp(accentSat * 0.75, 12, 28), 22)
    : hslToHex(domH, clamp(accentSat * 0.7, 14, 28), 84);
  const ambientB = isDark
    ? hslToHex(secH, clamp(accentSat * 0.65, 10, 24), 19)
    : hslToHex(secH, clamp(accentSat * 0.6, 12, 25), 87);
  const ambientC = isDark
    ? hslToHex(domH - 28, clamp(accentSat * 0.55, 10, 22), 20)
    : hslToHex(domH - 26, clamp(accentSat * 0.55, 12, 24), 86);

  const bubbleRim = isDark ? 'rgba(255, 255, 255, 0.24)' : 'rgba(255, 255, 255, 0.82)';

  const reasoningSummary = `Analizadas ${samples.length} imágenes: tono dominante ${rgbToHex(
    dominant
  )}, iluminación ${isDark ? 'nocturna/ténue' : 'natural luminosa'}. Se aplicó automáticamente ${
    typeDefaults.label
  } con contraste verificado.`;

  return {
    isDark,
    dominantHex: rgbToHex(dominant),
    secondaryHex: rgbToHex(secondary),
    contrastRatioAccent: contrastRatio(accent, accentInk),
    contrastRatioText: contrastRatio(ink, canvas),
    analyzedImagesCount: samples.length,
    selectedFontId: typeDefaults.fontId,
    selectedBubbleMode: typeDefaults.bubbleMode,
    cardRadiusPx: typeDefaults.cardRadiusPx,
    photoFilter: typeDefaults.photoFilter,
    reasoningSummary,
    tokens: {
      canvas,
      surface,
      surfaceSubtle,
      ink,
      inkMuted,
      border,
      accent,
      accentInk,
      ambientA,
      ambientB,
      ambientC,
      bubbleRim,
    },
  };
}
