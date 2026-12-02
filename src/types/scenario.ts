export type VariableType = 'boolean' | 'number' | 'string';

export interface GameVariable {
  id: string;
  key: string;
  label: string;
  type: VariableType;
  initialValue: string | number | boolean;
  description: string;
}

export interface Character {
  id: string;
  name: string;
  role: string;
  color: string;
  avatarDataUrl?: string;
  ageOrTitle: string;
  motivation: string;
  secret: string;
  speechStyle: string;
  bio: string;
}

export type BlockType = 'narration' | 'dialogue' | 'effect' | 'note' | 'image';

export type ComparisonOperator = '==' | '!=' | '>' | '>=' | '<' | '<=';
export type EffectOperator = 'set' | 'add' | 'subtract';

export interface Condition {
  id: string;
  variableId: string;
  operator: ComparisonOperator;
  value: string;
}

export interface StateEffect {
  id: string;
  variableId: string;
  operator: EffectOperator;
  value: string;
}

export interface ScriptBlock {
  id: string;
  type: BlockType;
  text: string;
  characterId?: string;
  tone?: string;
  effect?: StateEffect;
  imageDataUrl?: string;
  imageWidth?: number;
}

export interface Choice {
  id: string;
  text: string;
  targetSceneId: string | null;
  isAutoContinue?: boolean;
  conditions: Condition[];
  effects: StateEffect[];
  lockedBehavior: 'hide' | 'disable';
  lockedHint?: string;
}

export type SceneRole = 'start' | 'scene' | 'ending';

export interface Scene {
  id: string;
  title: string;
  act: string;
  location: string;
  timeOfDay: string;
  role: SceneRole;
  summary: string;
  blocks: ScriptBlock[];
  choices: Choice[];
  position: { x: number; y: number };
  updatedAt: number;
}

export interface Project {
  id: string;
  title: string;
  genre: string;
  logline: string;
  createdAt: number;
  updatedAt: number;
  characters: Character[];
  variables: GameVariable[];
  scenes: Scene[];
}

export type WorkspaceTab = 'script' | 'graph' | 'characters' | 'variables' | 'playtest';

export interface DiagnosticIssue {
  id: string;
  severity: 'warning' | 'error';
  sceneId?: string;
  message: string;
}

export interface DocumentSettings {
  fontFamily: 'serif' | 'sans' | 'mono';
  fontSize: number;
  lineHeight: number;
  textAlign: 'left' | 'justify';
  zoom: number;
  viewMode: 'single' | 'all';
  showRuler: boolean;
  showSidebar: boolean;
  showInspector: boolean;
}

