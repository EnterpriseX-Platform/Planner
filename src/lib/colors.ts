// Editorial pastel palette — each "tint" has a soft fill and a rich ink for labels.
// Names mirror the theme tokens in globals.css.

export type Tint = {
  name: string;
  fill: string;
  ink: string;
  edge: string; // slightly deeper edge for bar border/shadow
};

export const TINTS: Tint[] = [
  { name: "sage",     fill: "#CFE0D3", ink: "#2F5A42", edge: "#A3C2AE" },
  { name: "sky",      fill: "#C7DCEA", ink: "#23466B", edge: "#9DC0D7" },
  { name: "rose",     fill: "#F2CEC9", ink: "#8E3A3A", edge: "#DFA9A1" },
  { name: "butter",   fill: "#F1E2A2", ink: "#6E5A0E", edge: "#D9C679" },
  { name: "lavender", fill: "#D6C6E7", ink: "#463A6B", edge: "#B7A2D2" },
  { name: "coral",    fill: "#F1C6B0", ink: "#82452A", edge: "#DFA488" },
  { name: "mint",     fill: "#C8E5D6", ink: "#2B5745", edge: "#9ECBB6" },
  { name: "peach",    fill: "#F3D2B2", ink: "#83522B", edge: "#DFB186" },
  { name: "plum",     fill: "#E2C5D0", ink: "#6D3A50", edge: "#C79FB0" },
];

export function hashTint(seed: string): Tint {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return TINTS[h % TINTS.length];
}

// Small palette for avatars — slightly deeper so initials pop
export const AVATAR_TINTS = [
  { fill: "#E4DDC9", ink: "#4A4132" },
  { fill: "#D9E3D0", ink: "#2F4A30" },
  { fill: "#D3DCE8", ink: "#2B466A" },
  { fill: "#ECD4CD", ink: "#7A3A3A" },
  { fill: "#EADFB8", ink: "#6C5A18" },
  { fill: "#DCCCE5", ink: "#473961" },
  { fill: "#EAD2BC", ink: "#7A4728" },
  { fill: "#CFE0D6", ink: "#2F5545" },
  { fill: "#E9D3BD", ink: "#7A5028" },
  { fill: "#DFC7D2", ink: "#5E3649" },
];

export function avatarTint(seed: string) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return AVATAR_TINTS[h % AVATAR_TINTS.length];
}

export function initials(name: string): string {
  const clean = name.replace(/[^\p{L}\p{N}\s'’]/gu, "").trim();
  const parts = clean.split(/\s+/);
  if (parts.length === 0 || parts[0].length === 0) return "·";
  const a = [...parts[0]][0] ?? "";
  const b = parts[1] ? [...parts[1]][0] ?? "" : "";
  return (a + b).toUpperCase();
}

// Contrasting text color for arbitrary hex
export function textOn(hex: string): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return "#1C1914";
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 0xff, g = (n >> 8) & 0xff, b = n & 0xff;
  const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luma > 0.62 ? "#1C1914" : "#FFFFFF";
}

export function withAlpha(hex: string, alpha: number): string {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 0xff, g = (n >> 8) & 0xff, b = n & 0xff;
  return `rgba(${r},${g},${b},${alpha})`;
}

// Legacy re-exports so any stragglers still compile
export const PALETTE = TINTS.map((t) => t.fill);
export function hashColor(seed: string): string { return hashTint(seed).fill; }
