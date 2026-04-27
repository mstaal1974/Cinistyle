import { StylePreset } from "./types";

export const STYLE_PRESETS: StylePreset[] = [
  {
    id: "cinematic-35mm",
    name: "Cinematic 35mm",
    description: "Classic film look with natural colors and subtle grain.",
    promptSuffix: "shot on 35mm film, cinematic lighting, natural colors, subtle film grain, high dynamic range, detailed textures, professional cinematography.",
    previewUrl: "https://picsum.photos/seed/cinema/400/225",
    colors: ["#1a1a1a", "#e5e5e5", "#c5a059"]
  },
  {
    id: "cyberpunk-neon",
    name: "Cyberpunk Neon",
    description: "High contrast, neon lights, and futuristic atmosphere.",
    promptSuffix: "cyberpunk aesthetic, neon lighting, pink and teal color palette, rainy city streets, futuristic, high contrast, sharp details, synthwave vibe.",
    previewUrl: "https://picsum.photos/seed/cyber/400/225",
    colors: ["#000000", "#ff00ff", "#00ffff"]
  },
  {
    id: "noir-monochrome",
    name: "Noir Monochrome",
    description: "Dramatic black and white with high contrast shadows.",
    promptSuffix: "film noir style, black and white, dramatic shadows, chiaroscuro lighting, moody atmosphere, 1940s aesthetic, high contrast monochrome.",
    previewUrl: "https://picsum.photos/seed/noir/400/225",
    colors: ["#000000", "#ffffff", "#333333"]
  },
  {
    id: "pastel-dream",
    name: "Pastel Dream",
    description: "Soft colors, ethereal lighting, and whimsical feel.",
    promptSuffix: "pastel color palette, soft lighting, ethereal atmosphere, dreamlike, whimsical, gentle gradients, high key lighting, clean and airy.",
    previewUrl: "https://picsum.photos/seed/pastel/400/225",
    colors: ["#fdfcf0", "#ffc0cb", "#b0e0e6"]
  },
  {
    id: "studio-ghibli",
    name: "Ghibli Inspired",
    description: "Hand-painted anime style with vibrant nature and soft light.",
    promptSuffix: "Studio Ghibli style, hand-painted texture, vibrant nature, soft sunlight, anime aesthetic, detailed backgrounds, whimsical and heartwarming.",
    previewUrl: "https://picsum.photos/seed/ghibli/400/225",
    colors: ["#7fb069", "#33658a", "#f6ae2d"]
  }
];
