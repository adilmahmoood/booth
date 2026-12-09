import { LookId, StripThemeId } from "./types";

export interface LookPreset {
  id: LookId;
  label: string;
  swatchColor: string;
  cssFilter: string;
  /** Optional subtle color overlay drawn on canvas after photo */
  tintOverlay?: string;
}

export const LOOK_PRESETS: LookPreset[] = [
  {
    id: "original",
    label: "Original",
    swatchColor: "#D9C3A5",
    cssFilter: "none",
  },
  {
    id: "warm-film",
    label: "Warm Film",
    swatchColor: "#E09F5A",
    cssFilter: "sepia(0.22) saturate(1.18) contrast(1.06) brightness(1.03)",
    tintOverlay: "rgba(255, 195, 110, 0.08)",
  },
  {
    id: "bw-noir",
    label: "B&W Noir",
    swatchColor: "#2B2927",
    cssFilter: "grayscale(1) contrast(1.24) brightness(1.02)",
  },
  {
    id: "soft-glow",
    label: "Soft Glow",
    swatchColor: "#F2C6C2",
    cssFilter: "brightness(1.09) contrast(0.94) saturate(1.08)",
    tintOverlay: "rgba(255, 225, 220, 0.09)",
  },
  {
    id: "vintage",
    label: "Vintage",
    swatchColor: "#9E4234",
    cssFilter: "sepia(0.38) contrast(1.12) brightness(0.96) saturate(0.88)",
    tintOverlay: "rgba(120, 45, 30, 0.08)",
  },
];

export interface StripTheme {
  id: StripThemeId;
  label: string;
  background: string;
  textColor: string;
  subTextColor: string;
  frameBorder: string;
  accentColor: string;
}

export const STRIP_THEMES: StripTheme[] = [
  {
    id: "cream",
    label: "Classic Cream",
    background: "#F5F1E8",
    textColor: "#1E1B18",
    subTextColor: "#787066",
    frameBorder: "#DED6C6",
    accentColor: "#9E2222",
  },
  {
    id: "white",
    label: "Crisp White",
    background: "#FFFFFF",
    textColor: "#18181B",
    subTextColor: "#71717A",
    frameBorder: "#E4E4E7",
    accentColor: "#9E2222",
  },
  {
    id: "midnight",
    label: "Midnight",
    background: "#1A1817",
    textColor: "#F5F1E8",
    subTextColor: "#A8A095",
    frameBorder: "#332F2C",
    accentColor: "#D94A4A",
  },
  {
    id: "crimson",
    label: "Booth Red",
    background: "#8F1D1D",
    textColor: "#FAF7F2",
    subTextColor: "#F0CFCF",
    frameBorder: "#B83B3B",
    accentColor: "#FAF7F2",
  },
];

export function getLookPreset(id: LookId): LookPreset {
  return LOOK_PRESETS.find((l) => l.id === id) ?? LOOK_PRESETS[0];
}

export function getStripTheme(id: StripThemeId): StripTheme {
  return STRIP_THEMES.find((t) => t.id === id) ?? STRIP_THEMES[0];
}
