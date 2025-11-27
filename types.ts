

export interface Character {
  id: string;
  name: string;
  description: string; // Visual description extracted from text
  avatarUrl?: string; // URL of generated avatar
  isGenerating?: boolean; // UI state
  customPrompt?: string; // User edited prompt
}

// New interface to track original SRT units
export interface SubSegment {
  id: string;
  text: string;
  startTime: number;
  endTime: number;
}

// The raw structure returned by the AI service before normalization
export interface RawSegment {
  text: string;
  summary: string;
  characters: { name: string; description: string }[];
  startQuote?: string;
  endQuote?: string;
  startTime?: number;
  endTime?: number;
}

export interface Segment {
  id: string;
  order: number;
  text: string;
  subSegments: SubSegment[]; // Track original units for fine-grained merging/splitting
  startQuote?: string; 
  endQuote?: string;
  startTime?: number; // In seconds
  endTime?: number;   // In seconds
  summary: string; 
  videoPrompt?: string; // New field for video generation prompt
  characterIds: string[]; // References keys in Project.characters
  sceneImageUrl?: string;
  isGeneratingScene: boolean;
  sceneVideoUrl?: string; // URL of generated video
  isGeneratingVideo?: boolean; // UI state for video generation
}

export type ArtStyleKey = 'ancient_realism' | 'wasteland_realism' | 'anime' | 'cyberpunk' | 'custom';
export type AspectRatio = "16:9" | "9:16" | "1:1" | "4:3" | "3:4";

export interface Project {
  id: string;
  title: string;
  excerpt: string; // Short preview text
  fullText: string; // Keep for legacy or store full SRT content
  audioUrl?: string; // Blob URL for audio file
  audioFileName?: string;
  segments: Segment[];
  characters: Record<string, Character>; // Global character map (id -> Character)
  styleKey: ArtStyleKey;
  customStylePrompt: string;
  defaultAspectRatio: AspectRatio; // New field for project-wide ratio
  createdAt: number;
  updatedAt: number;
}

export interface AnalysisResult {
  rawSegments: RawSegment[];
}

export enum AppState {
  DASHBOARD,
  PROJECT_VIEW,
  ANALYZING,
  ERROR
}

export interface ArtStyle {
  key: ArtStyleKey;
  label: string;
  prompt: string;
}

export interface ModelProvider {
  id: string;
  name: string;
  baseUrl: string;
  apiKey: string;
  isActive: boolean;
}

export const ART_STYLES: ArtStyle[] = [
  { 
    key: 'ancient_realism', 
    label: '古风真人 (Ancient Realism)', 
    prompt: '古风，写实照片风格，中国古装剧质感，精致的汉服，大气的场景，电影级光效，8k分辨率，完美构图。' 
  },
  { 
    key: 'wasteland_realism', 
    label: '末日真人 (Wasteland Realism)', 
    prompt: '写实照片风格，末日废土美学，粗糙的质感，荒凉的环境，电影剧照，高细节，戏剧性光影，8k分辨率。' 
  },
  { 
    key: 'anime', 
    label: '日漫风格 (Anime)', 
    prompt: '日本动画风格，新海诚画风，色彩鲜艳，唯美的背景美术，高度细节，2D赛璐珞上色。' 
  },
  { 
    key: 'cyberpunk', 
    label: '赛博朋克 (Cyberpunk)', 
    prompt: '赛博朋克美学，霓虹灯光，高科技低生活，未来城市，雨夜街道，电影级照明，3D渲染风格。' 
  },
  { 
    key: 'custom', 
    label: '自定义 (Custom)', 
    prompt: '' 
  }
];