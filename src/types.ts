export interface Scene {
  id: string;
  timestamp: string;
  description: string;
  imagePrompt: string;
  imageUrl?: string;
  status: 'pending' | 'generating' | 'completed' | 'error';
}

export interface StylePreset {
  id: string;
  name: string;
  description: string;
  promptSuffix: string;
  previewUrl?: string;
  colors: string[];
  isCustom?: boolean;
  referenceImage?: string;
}

export interface Storyboard {
  id: string;
  title: string;
  styleId: string;
  scenes: Scene[];
  createdAt: number;
}
