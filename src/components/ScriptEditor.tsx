import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  AlignJustify,
  AlignLeft,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  FileText,
  Files,
  FolderSync,
  GitBranch,
  ImagePlus,
  Minus,
  Play,
  Plus,
  Ruler,
  SlidersHorizontal,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { countProjectWords, createId } from '../data/sampleProject';
import {
  BlockType,
  Choice,
  ComparisonOperator,
  DiagnosticIssue,
  DocumentSettings,
  EffectOperator,
  Project,
  Scene,
  SceneRole,
  ScriptBlock,
} from '../types/scenario';
import { AutoSaveStatus } from '../hooks/useScenarioStore';
import { formatConditionReadable, formatEffectReadable } from '../utils/exporters';
import { importImageFile } from '../utils/imageImport';

type RightDrawerTab = 'properties' | 'links' | 'cast' | 'check';

interface ScriptEditorProps {
  project: Project;
  scene: Scene | null;
  issues: DiagnosticIssue[];
  docSettings: DocumentSettings;
  saveStatus: AutoSaveStatus;
  lastSavedAt: number | null;
  saveError: string | null;
  folderName: string | null;
  folderConnected: boolean;
  onSaveNow: () => void;
  onOpenFolderHub: () => void;
  onOpenExport: () => void;
  onUpdateDocSettings: (patch: Partial<DocumentSettings>) => void;
  onSelectScene: (sceneId: string) => void;
  onAddScene: (options?: { title?: string; act?: string }) => Scene;
  onUpdateScene: (sceneId: string, patch: Partial<Scene>) => void;
  onDeleteScene: (sceneId: string) => void;
  onAddBlock: (
    sceneId: string,
    type: BlockType,
    afterBlockId?: string,
    initialPatch?: Partial<ScriptBlock>
  ) => void;
  onUpdateBlock: (sceneId: string, blockId: string, patch: Partial<ScriptBlock>) => void;
  onDeleteBlock: (sceneId: string, blockId: string) => void;
  onMoveBlock: (sceneId: string, blockId: string, direction: 'up' | 'down') => void;
  onAddChoice: (sceneId: string, initial?: Partial<Choice>) => void;
  onUpdateChoice: (sceneId: string, choiceId: string, patch: Partial<Choice>) => void;
  onDeleteChoice: (sceneId: string, choiceId: string) => void;
  onPlaytestFromScene: (sceneId: string) => void;
}

const ROLE_OPTIONS: Array<{ value: SceneRole; label: string }> = [
  { value: 'start', label: 'Начальная сцена' },
  { value: 'scene', label: 'Сцена' },
  { value: 'ending', label: 'Финальная концовка' },
];

const BLOCK_TYPE_LABELS: Record<BlockType, string> = {
  narration: 'Обычный',
  dialogue: 'Реплика',
  effect: 'Событие',
  note: 'Примечание',
  image: 'Картинка',
};

const COMP_OPS: ComparisonOperator[] = ['==', '!=', '>=', '>', '<=', '<'];

function AutoResizeTextarea({
  value,
  onChange,
  onFocus,
  placeholder,
  className,
  style,
}: {
  value: string;
  onChange: (value: string) => void;
  onFocus?: () => void;
  placeholder?: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(el.scrollHeight, 26)}px`;
  }, [value, style?.fontSize, style?.lineHeight, style?.fontFamily]);

  return (
    <textarea
      ref={ref}
      rows={1}
      value={value}
      onFocus={onFocus}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      style={style}
      className={className}
    />
  );
}

function HorizontalRuler({ pageWidthPx }: { pageWidthPx: number }) {
  const ticks = Array.from({ length: 18 }, (_, i) => i);
  return (
    <div className="shrink-0 bg-[#F0F2F5] dark:bg-[#0D1016] pt-2 pb-1 px-4 flex justify-center overflow-hidden select-none">
      <div
        style={{ width: pageWidthPx }}
        className="max-w-full h-[18px] bg-white dark:bg-[#171C26] border border-[#D4D8DF] dark:border-slate-700 flex items-end justify-between px-12 relative"
      >
        <div
          aria-hidden="true"
          className="absolute inset-y-0 left-0 w-12 bg-[#E3E6EC] dark:bg-[#10141D] border-r border-[#C5CBD6] dark:border-slate-700"
        />
        <div
          aria-hidden="true"
          className="absolute inset-y-0 right-0 w-12 bg-[#E3E6EC] dark:bg-[#10141D] border-l border-[#C5CBD6] dark:border-slate-700"
        />
        {ticks.map((cm) => (
          <div key={cm} className="relative z-10 flex flex-col items-center">
            <span className="text-[9px] font-mono tabular-nums text-slate-500 dark:text-slate-400 leading-none mb-[2px]">
              {cm > 0 && cm < 17 ? cm : ''}
            </span>
            <span className="w-px h-1 bg-slate-400 dark:bg-slate-600" />
          </div>
        ))}
      </div>
    </div>
  );
}

function VerticalRuler() {
  const ticks = Array.from({ length: 19 }, (_, i) => i + 1);
  return (
    <div className="hidden md:flex w-5 shrink-0 bg-[#F0F2F5] dark:bg-[#0D1016] pt-9 pb-6 pl-1.5 flex-col items-center select-none overflow-hidden">
      <div className="w-[14px] flex-1 bg-white dark:bg-[#171C26] border border-[#D4D8DF] dark:border-slate-700 flex flex-col justify-between py-8 items-end relative">
        <div
          aria-hidden="true"
          className="absolute inset-x-0 top-0 h-8 bg-[#E3E6EC] dark:bg-[#10141D] border-b border-[#C5CBD6] dark:border-slate-700"
        />
        {ticks.map((cm) => (
          <div key={cm} className="relative z-10 flex items-center gap-[1px]">
            <span className="text-[8px] font-mono tabular-nums text-slate-400 dark:text-slate-500 leading-none -rotate-90">
              {cm}
            </span>
            <span className="h-px w-1 bg-slate-400 dark:bg-slate-600" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ScriptEditor({
  project,
  scene,
  issues,
  docSettings,
  saveStatus,
  lastSavedAt,
  saveError,
  folderName,
  folderConnected,
  onSaveNow,
  onOpenFolderHub,
  onOpenExport,
  onUpdateDocSettings,
  onSelectScene,
  onAddScene,
  onUpdateScene,
  onDeleteScene,
  onAddBlock,
  onUpdateBlock,
  onDeleteBlock,
  onMoveBlock,
  onAddChoice,
  onUpdateChoice,
  onDeleteChoice,
  onPlaytestFromScene,
}: ScriptEditorProps) {
  const [expandedChoiceId, setExpandedChoiceId] = useState<string | null>(null);
  const [confirmDeleteSceneId, setConfirmDeleteSceneId] = useState<string | null>(null);
  const [focusedBlock, setFocusedBlock] = useState<{
    sceneId: string;
    blockId: string;
    type: BlockType;
  } | null>(null);
  const [rightTab, setRightTab] = useState<RightDrawerTab>('properties');
  const [imageError, setImageError] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const pendingImageActionRef = useRef<
    | { mode: 'insert'; sceneId: string; afterBlockId?: string }
    | { mode: 'replace'; sceneId: string; blockId: string }
    | null
  >(null);

  const openImagePicker = (
    action:
      | { mode: 'insert'; sceneId: string; afterBlockId?: string }
      | { mode: 'replace'; sceneId: string; blockId: string }
  ) => {
    setImageError(null);
    pendingImageActionRef.current = action;
    imageInputRef.current?.click();
  };

  const handleImageFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const action = pendingImageActionRef.current;
    pendingImageActionRef.current = null;
    if (!file || !action) return;

    try {
      const imported = await importImageFile(file, {
        maxWidth: 1000,
        maxHeight: 800,
        quality: 0.84,
      });
      setImageError(null);
      const defaultCaption = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ');
      if (action.mode === 'insert') {
        onAddBlock(action.sceneId, 'image', action.afterBlockId, {
          imageDataUrl: imported.dataUrl,
          imageWidth: 85,
          text: defaultCaption,
        });
      } else {
        onUpdateBlock(action.sceneId, action.blockId, {
          type: 'image',
          imageDataUrl: imported.dataUrl,
        });
      }
    } catch (err) {
      setImageError(
        err instanceof Error ? err.message : 'Не удалось загрузить изображение.'
      );
    }
  };

  const totalWords = useMemo(() => countProjectWords(project), [project]);

  const currentSceneWords = useMemo(() => {
    if (!scene) return 0;
    let count = 0;
    for (const b of scene.blocks) {
      if (b.type === 'effect' || b.type === 'image') continue;
      count += b.text.trim().split(/\s+/).filter(Boolean).length;
    }
    for (const c of scene.choices) {
      count += c.text.trim().split(/\s+/).filter(Boolean).length;
    }
    return count;
  }, [scene]);

  const activeSceneIndex = useMemo(() => {
    if (!scene) return 0;
    return Math.max(0, project.scenes.findIndex((s) => s.id === scene.id));
  }, [project.scenes, scene]);

  const incomingScenes = useMemo(() => {
    if (!scene) return [];
    return project.scenes.filter((s) =>
      s.choices.some((c) => c.targetSceneId === scene.id)
    );
  }, [project.scenes, scene]);

  const sceneIssues = useMemo(() => {
    if (!scene) return [];
    return issues.filter((i) => !i.sceneId || i.sceneId === scene.id);
  }, [issues, scene]);

  const fontStack =
    docSettings.fontFamily === 'serif'
      ? 'var(--font-serif)'
      : docSettings.fontFamily === 'mono'
        ? 'var(--font-mono)'
        : 'var(--font-sans)';

  const pageWidthPx = Math.round(794 * (docSettings.zoom / 100));

  const scenesToRender = useMemo(() => {
    if (docSettings.viewMode === 'all') return project.scenes;
    return scene ? [scene] : [];
  }, [docSettings.viewMode, project.scenes, scene]);

  const handleStyleGalleryClick = (type: BlockType) => {
    if (!scene) return;
    if (focusedBlock && focusedBlock.sceneId === scene.id) {
      const targetBlock = scene.blocks.find((b) => b.id === focusedBlock.blockId);
      if (
        targetBlock &&
        targetBlock.text.trim() === '' &&
        !targetBlock.imageDataUrl &&
        targetBlock.type !== type
      ) {
        onUpdateBlock(scene.id, targetBlock.id, {
          type,
          ...(type === 'dialogue' && !targetBlock.characterId
            ? { characterId: project.characters[0]?.id }
            : {}),
          ...(type === 'effect' && !targetBlock.effect && project.variables[0]
            ? {
                effect: {
                  id: createId('eff'),
                  variableId: project.variables[0].id,
                  operator: 'set',
                  value: String(project.variables[0].initialValue),
                },
              }
            : {}),
        });
        setFocusedBlock({ sceneId: scene.id, blockId: targetBlock.id, type });
        return;
      }
      onAddBlock(scene.id, type, focusedBlock.blockId);
      return;
    }
    onAddBlock(scene.id, type);
  };

  const handleRightRailClick = (tab: RightDrawerTab) => {
    if (docSettings.showInspector && rightTab === tab) {
      onUpdateDocSettings({ showInspector: false });
    } else {
      setRightTab(tab);
      onUpdateDocSettings({ showInspector: true });
    }
  };

  const handleCreateLinkedScene = (targetParent: Scene, choice: Choice) => {
    const cleanTitle =
      choice.text.trim().length > 3
        ? choice.text.trim().slice(0, 42)
        : `Продолжение: ${targetParent.title}`;
    const created = onAddScene({ title: cleanTitle, act: targetParent.act });
    onUpdateChoice(targetParent.id, choice.id, { targetSceneId: created.id });
    onSelectScene(created.id);
  };

  const handleAddCondition = (sceneId: string, choice: Choice) => {
    const firstVar = project.variables[0];
    if (!firstVar) return;
    onUpdateChoice(sceneId, choice.id, {
      conditions: [
        ...choice.conditions,
        {
          id: createId('cond'),
          variableId: firstVar.id,
          operator: '==',
          value: String(firstVar.initialValue),
        },
      ],
    });
  };

  const handleAddChoiceEffect = (sceneId: string, choice: Choice) => {
    const firstVar = project.variables[0];
    if (!firstVar) return;
    onUpdateChoice(sceneId, choice.id, {
      effects: [
        ...choice.effects,
        {
          id: createId('eff'),
          variableId: firstVar.id,
          operator: firstVar.type === 'number' ? 'add' : 'set',
          value: firstVar.type === 'number' ? '1' : firstVar.type === 'boolean' ? 'true' : '',
        },
      ],
    });
  };

  const activeStyleType: BlockType = focusedBlock?.type ?? 'narration';

  return (
    <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden bg-[#F3F4F6] dark:bg-[#11151C]">
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageFileSelected}
        className="hidden"
      />
      {/* ONLYOFFICE-Style Floating Rounded White Ribbon Card */}
      <div className="shrink-0 px-2 pt-1.5 pb-1.5 bg-[#F3F4F6] dark:bg-[#11151C] border-b border-[#E2E5EA] dark:border-slate-800">
        <div className="bg-white dark:bg-[#161B24] border border-[#DFE3E8] dark:border-slate-800 rounded-lg px-3 py-1.5 overflow-x-auto shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
          <div className="flex items-center gap-3 min-w-max">
            {/* 2-Row Font & Paragraph Group (matching ONLYOFFICE left ribbon) */}
            <div className="flex flex-col gap-1 pr-3 border-r border-[#E6E9EE] dark:border-slate-800">
              <div className="flex items-center gap-1">
                <select
                  aria-label="Шрифт документа"
                  value={docSettings.fontFamily}
                  onChange={(e) =>
                    onUpdateDocSettings({
                      fontFamily: e.target.value as DocumentSettings['fontFamily'],
                    })
                  }
                  className="h-6 px-2 text-xs rounded border border-[#D7DCE3] dark:border-slate-700 bg-white dark:bg-[#11151C] text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                >
                  <option value="serif">Source Serif</option>
                  <option value="sans">Manrope</option>
                  <option value="mono">JetBrains Mono</option>
                </select>

                <select
                  aria-label="Размер шрифта"
                  value={docSettings.fontSize}
                  onChange={(e) =>
                    onUpdateDocSettings({ fontSize: Number(e.target.value) })
                  }
                  className="h-6 w-14 px-1.5 text-xs font-mono tabular-nums rounded border border-[#D7DCE3] dark:border-slate-700 bg-white dark:bg-[#11151C] text-slate-800 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                >
                  {[13, 14, 15, 16, 17, 18].map((sz) => (
                    <option key={sz} value={sz}>
                      {sz}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  title="Увеличить шрифт"
                  onClick={() =>
                    onUpdateDocSettings({
                      fontSize: Math.min(18, docSettings.fontSize + 1),
                    })
                  }
                  className="h-6 px-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#EEF4FF] dark:hover:bg-slate-800 rounded"
                >
                  A+
                </button>
                <button
                  type="button"
                  title="Уменьшить шрифт"
                  onClick={() =>
                    onUpdateDocSettings({
                      fontSize: Math.max(13, docSettings.fontSize - 1),
                    })
                  }
                  className="h-6 px-1.5 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-[#EEF4FF] dark:hover:bg-slate-800 rounded"
                >
                  A−
                </button>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  title="Выравнивание по левому краю"
                  aria-label="По левому краю"
                  onClick={() => onUpdateDocSettings({ textAlign: 'left' })}
                  className={`h-6 w-7 flex items-center justify-center rounded transition-colors ${
                    docSettings.textAlign === 'left'
                      ? 'bg-[#E5EEFF] dark:bg-[#1D2D4C] text-[#2563EB] dark:text-[#60A5FA]'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <AlignLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  title="Выравнивание по ширине"
                  aria-label="По ширине"
                  onClick={() => onUpdateDocSettings({ textAlign: 'justify' })}
                  className={`h-6 w-7 flex items-center justify-center rounded transition-colors ${
                    docSettings.textAlign === 'justify'
                      ? 'bg-[#E5EEFF] dark:bg-[#1D2D4C] text-[#2563EB] dark:text-[#60A5FA]'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <AlignJustify className="w-3.5 h-3.5" />
                </button>

                <span className="h-4 w-px bg-[#E6E9EE] dark:bg-slate-800 mx-0.5" />

                <select
                  aria-label="Межстрочный интервал"
                  value={docSettings.lineHeight}
                  onChange={(e) =>
                    onUpdateDocSettings({ lineHeight: Number(e.target.value) })
                  }
                  title="Межстрочный интервал"
                  className="h-6 px-1.5 text-[11px] font-mono tabular-nums rounded border border-transparent hover:border-[#D7DCE3] dark:hover:border-slate-700 bg-transparent text-slate-700 dark:text-slate-300 focus:outline-none"
                >
                  <option value={1.45} className="bg-white dark:bg-[#161B24]">
                    1.45×
                  </option>
                  <option value={1.65} className="bg-white dark:bg-[#161B24]">
                    1.65×
                  </option>
                  <option value={1.85} className="bg-white dark:bg-[#161B24]">
                    1.85×
                  </option>
                </select>

                <button
                  type="button"
                  title="Показать или скрыть линейки"
                  onClick={() =>
                    onUpdateDocSettings({ showRuler: !docSettings.showRuler })
                  }
                  className={`h-6 px-2 inline-flex items-center gap-1 text-[11px] font-medium rounded transition-colors ${
                    docSettings.showRuler
                      ? 'bg-[#E5EEFF] dark:bg-[#1D2D4C] text-[#2563EB] dark:text-[#60A5FA]'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <Ruler className="w-3 h-3" />
                  Линейка
                </button>
              </div>
            </div>

            {/* ONLYOFFICE-Style Horizontal Style Gallery (tailored to Game Script Styles) */}
            <div className="flex items-stretch gap-1.5 pr-3 border-r border-[#E6E9EE] dark:border-slate-800">
              <button
                type="button"
                disabled={!scene}
                onClick={() => handleStyleGalleryClick('narration')}
                className={`h-[52px] min-w-[92px] px-3 rounded border text-left flex flex-col justify-center transition-colors disabled:opacity-40 ${
                  activeStyleType === 'narration'
                    ? 'border-[#2563EB] bg-[#F5F8FF] dark:bg-[#1A253A] dark:border-[#60A5FA]'
                    : 'border-[#E2E5EA] dark:border-slate-700 bg-white dark:bg-[#121620] hover:border-[#93B4F5] dark:hover:border-slate-600'
                }`}
              >
                <span className="text-[13px] font-normal text-slate-900 dark:text-slate-100 leading-tight whitespace-nowrap">
                  Обычный
                </span>
                <span className="text-[10px] text-slate-400 leading-tight mt-0.5 whitespace-nowrap">
                  Нарратив
                </span>
              </button>

              <button
                type="button"
                disabled={!scene}
                onClick={() => handleStyleGalleryClick('dialogue')}
                className={`h-[52px] min-w-[96px] px-3 rounded border text-left flex flex-col justify-center transition-colors disabled:opacity-40 ${
                  activeStyleType === 'dialogue'
                    ? 'border-[#2563EB] bg-[#F5F8FF] dark:bg-[#1A253A] dark:border-[#60A5FA]'
                    : 'border-[#E2E5EA] dark:border-slate-700 bg-white dark:bg-[#121620] hover:border-[#93B4F5] dark:hover:border-slate-600'
                }`}
              >
                <span className="text-[13px] font-semibold text-[#1D4ED8] dark:text-[#60A5FA] leading-tight whitespace-nowrap">
                  Реплика
                </span>
                <span className="text-[10px] text-slate-400 leading-tight mt-0.5 whitespace-nowrap">
                  Диалог героя
                </span>
              </button>

              <button
                type="button"
                disabled={!scene}
                onClick={() => handleStyleGalleryClick('effect')}
                className={`h-[52px] min-w-[94px] px-3 rounded border text-left flex flex-col justify-center transition-colors disabled:opacity-40 ${
                  activeStyleType === 'effect'
                    ? 'border-[#2563EB] bg-[#F5F8FF] dark:bg-[#1A253A] dark:border-[#60A5FA]'
                    : 'border-[#E2E5EA] dark:border-slate-700 bg-white dark:bg-[#121620] hover:border-[#93B4F5] dark:hover:border-slate-600'
                }`}
              >
                <span className="text-[12px] font-mono font-medium text-[#2563EB] dark:text-[#93C5FD] leading-tight whitespace-nowrap">
                  Событие
                </span>
                <span className="text-[10px] text-slate-400 leading-tight mt-0.5 whitespace-nowrap">
                  Переменная
                </span>
              </button>

              <button
                type="button"
                disabled={!scene}
                onClick={() => handleStyleGalleryClick('note')}
                className={`h-[52px] min-w-[98px] px-3 rounded border text-left flex flex-col justify-center transition-colors disabled:opacity-40 ${
                  activeStyleType === 'note'
                    ? 'border-[#2563EB] bg-[#F5F8FF] dark:bg-[#1A253A] dark:border-[#60A5FA]'
                    : 'border-[#E2E5EA] dark:border-slate-700 bg-white dark:bg-[#121620] hover:border-[#93B4F5] dark:hover:border-slate-600'
                }`}
              >
                <span className="text-[13px] italic text-slate-600 dark:text-slate-300 leading-tight whitespace-nowrap">
                  Примечание
                </span>
                <span className="text-[10px] text-slate-400 leading-tight mt-0.5 whitespace-nowrap">
                  Для автора
                </span>
              </button>

              <button
                type="button"
                disabled={!scene}
                onClick={() =>
                  scene &&
                  openImagePicker({
                    mode: 'insert',
                    sceneId: scene.id,
                    afterBlockId:
                      focusedBlock && focusedBlock.sceneId === scene.id
                        ? focusedBlock.blockId
                        : undefined,
                  })
                }
                className={`h-[52px] min-w-[98px] px-3 rounded border text-left flex flex-col justify-center transition-colors disabled:opacity-40 ${
                  activeStyleType === 'image'
                    ? 'border-[#2563EB] bg-[#F5F8FF] dark:bg-[#1A253A] dark:border-[#60A5FA]'
                    : 'border-[#E2E5EA] dark:border-slate-700 bg-white dark:bg-[#121620] hover:border-[#2563EB] dark:hover:border-[#60A5FA]'
                }`}
              >
                <span className="text-[13px] font-medium text-slate-900 dark:text-slate-100 leading-tight whitespace-nowrap inline-flex items-center gap-1">
                  <ImagePlus className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
                  Картинка
                </span>
                <span className="text-[10px] text-slate-400 leading-tight mt-0.5 whitespace-nowrap">
                  Импорт фото
                </span>
              </button>

              <button
                type="button"
                disabled={!scene}
                onClick={() => scene && onAddChoice(scene.id)}
                className="h-[52px] min-w-[94px] px-3 rounded border border-[#E2E5EA] dark:border-slate-700 bg-white dark:bg-[#121620] hover:border-[#2563EB] dark:hover:border-[#60A5FA] text-left flex flex-col justify-center transition-colors disabled:opacity-40"
              >
                <span className="text-[13px] font-medium text-slate-900 dark:text-slate-100 leading-tight whitespace-nowrap">
                  + Выбор
                </span>
                <span className="text-[10px] text-slate-400 leading-tight mt-0.5 whitespace-nowrap">
                  Ветвление
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const created = onAddScene({ act: scene?.act || 'Акт I' });
                  onSelectScene(created.id);
                }}
                className="h-[52px] min-w-[96px] px-3 rounded border border-[#E2E5EA] dark:border-slate-700 bg-white dark:bg-[#121620] hover:border-[#2563EB] dark:hover:border-[#60A5FA] text-left flex flex-col justify-center transition-colors"
              >
                <span className="text-[13px] font-medium text-[#1D4ED8] dark:text-[#60A5FA] leading-tight whitespace-nowrap">
                  + Сцена
                </span>
                <span className="text-[10px] text-slate-400 leading-tight mt-0.5 whitespace-nowrap">
                  Новый лист
                </span>
              </button>
            </div>

            {/* Quick Playtest Accent Action */}
            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                disabled={!scene}
                onClick={() => scene && onPlaytestFromScene(scene.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1D4ED8] dark:text-[#93C5FD] bg-[#EEF4FF] hover:bg-[#E0ECFF] dark:bg-[#1A2742] dark:hover:bg-[#233457] rounded-md transition-colors whitespace-nowrap disabled:opacity-40"
              >
                <Play className="w-3.5 h-3.5" />
                Плейтест сцены
              </button>
            </div>
          </div>
        </div>
        {imageError && (
          <div className="mt-1.5 px-3 py-1.5 rounded-md bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
            <span>{imageError}</span>
            <button
              type="button"
              onClick={() => setImageError(null)}
              aria-label="Скрыть ошибку"
              className="text-red-500 hover:text-red-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Main Document Desk + Vertical Ruler + Right Drawer & Slim Rail */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Vertical Ruler + Horizontal Ruler + A4 Desk */}
        <div className="flex-1 flex min-w-0 overflow-hidden bg-[#F0F2F5] dark:bg-[#0D1016]">
          {docSettings.showRuler && scenesToRender.length > 0 && <VerticalRuler />}

          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
            {docSettings.showRuler && scenesToRender.length > 0 && (
              <HorizontalRuler pageWidthPx={pageWidthPx} />
            )}

            <div className="flex-1 overflow-y-auto px-4 sm:px-8 py-4">
              {scenesToRender.length === 0 ? (
                <div className="max-w-xl mx-auto mt-16 bg-white dark:bg-[#161B24] border border-[#D8DCE3] dark:border-slate-800 p-12 text-center">
                  <h2 className="font-serif text-2xl font-semibold text-slate-900 dark:text-slate-100">
                    Документ пуст
                  </h2>
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
                    Создайте первую сцену, чтобы начать писать сценарий вашей игры.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      const created = onAddScene({ title: 'Начало истории', act: 'Акт I' });
                      onSelectScene(created.id);
                    }}
                    className="mt-6 px-4 py-2 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md"
                  >
                    Создать первую страницу
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-6 pb-12">
                  {scenesToRender.map((pageScene) => {
                    const pageNumber =
                      project.scenes.findIndex((s) => s.id === pageScene.id) + 1;
                    const isFocusedPage = scene?.id === pageScene.id;

                    return (
                      <article
                        key={pageScene.id}
                        onMouseDown={() => {
                          if (scene?.id !== pageScene.id) {
                            onSelectScene(pageScene.id);
                          }
                        }}
                        style={{ width: pageWidthPx }}
                        className={`max-w-full min-h-[920px] bg-white dark:bg-[#161B24] text-slate-900 dark:text-slate-100 border transition-colors px-8 sm:px-14 md:px-16 py-10 sm:py-12 flex flex-col justify-between ${
                          docSettings.viewMode === 'all' && isFocusedPage
                            ? 'border-[#2563EB]/60 dark:border-[#60A5FA]/50'
                            : 'border-[#D8DCE3] dark:border-slate-800'
                        }`}
                      >
                        <div>
                          {/* Quiet Page Running Header */}
                          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-6 border-b border-[#EEF0F4] dark:border-slate-800 text-[11px] text-slate-400 dark:text-slate-500">
                            <div className="flex items-center gap-2">
                              <input
                                type="text"
                                value={pageScene.act}
                                onChange={(e) =>
                                  onUpdateScene(pageScene.id, { act: e.target.value })
                                }
                                placeholder="Акт I"
                                aria-label="Акт"
                                className="bg-transparent font-medium text-slate-500 dark:text-slate-400 focus:outline-none focus:text-[#2563EB] dark:focus:text-[#60A5FA] w-44"
                              />
                              <span aria-hidden="true">·</span>
                              <select
                                value={pageScene.role}
                                onChange={(e) =>
                                  onUpdateScene(pageScene.id, {
                                    role: e.target.value as SceneRole,
                                  })
                                }
                                aria-label="Тип сцены"
                                className="bg-transparent font-medium text-[#2563EB] dark:text-[#60A5FA] focus:outline-none cursor-pointer"
                              >
                                {ROLE_OPTIONS.map((opt) => (
                                  <option
                                    key={opt.value}
                                    value={opt.value}
                                    className="bg-white dark:bg-[#161B24] text-slate-900 dark:text-slate-100"
                                  >
                                    {opt.label}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="flex items-center gap-3">
                              <span className="font-mono tabular-nums">
                                Стр. {pageNumber}
                              </span>
                              {project.scenes.length > 1 && (
                                confirmDeleteSceneId === pageScene.id ? (
                                  <span className="inline-flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        onDeleteScene(pageScene.id);
                                        setConfirmDeleteSceneId(null);
                                      }}
                                      className="text-red-600 dark:text-red-400 font-medium hover:underline"
                                    >
                                      Удалить
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteSceneId(null)}
                                      className="text-slate-500 hover:text-slate-800"
                                    >
                                      Отмена
                                    </button>
                                  </span>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteSceneId(pageScene.id)}
                                    aria-label="Удалить страницу сцены"
                                    className="text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )
                              )}
                            </div>
                          </div>

                          {/* Heading 1: Scene Title (in ONLYOFFICE crisp azure-tinted or deep ink heading) */}
                          <input
                            type="text"
                            value={pageScene.title}
                            onChange={(e) =>
                              onUpdateScene(pageScene.id, { title: e.target.value })
                            }
                            placeholder="Заголовок сцены..."
                            style={{ fontFamily: fontStack }}
                            className="w-full text-[25px] font-bold tracking-tight text-slate-950 dark:text-white bg-transparent focus:outline-none placeholder:text-slate-300 dark:placeholder:text-slate-600"
                          />

                          {/* Location & Time slugline */}
                          <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <input
                              type="text"
                              value={pageScene.location}
                              onChange={(e) =>
                                onUpdateScene(pageScene.id, { location: e.target.value })
                              }
                              placeholder="Место действия..."
                              className="bg-transparent font-medium text-slate-700 dark:text-slate-300 focus:outline-none focus:text-[#2563EB] dark:focus:text-[#60A5FA] min-w-[140px]"
                            />
                            <span aria-hidden="true">—</span>
                            <input
                              type="text"
                              value={pageScene.timeOfDay}
                              onChange={(e) =>
                                onUpdateScene(pageScene.id, { timeOfDay: e.target.value })
                              }
                              placeholder="Время суток..."
                              className="bg-transparent text-slate-500 dark:text-slate-400 focus:outline-none focus:text-[#2563EB] dark:focus:text-[#60A5FA] min-w-[120px]"
                            />
                          </div>

                          <input
                            type="text"
                            value={pageScene.summary}
                            onChange={(e) =>
                              onUpdateScene(pageScene.id, { summary: e.target.value })
                            }
                            placeholder="Краткое описание сцены..."
                            className="mt-1.5 w-full text-xs italic text-slate-400 dark:text-slate-500 bg-transparent focus:outline-none placeholder:text-slate-300 dark:placeholder:text-slate-600"
                          />

                          {/* Manuscript Paragraphs */}
                          <div className="mt-7 space-y-3.5">
                            {pageScene.blocks.length === 0 ? (
                              <p className="py-6 text-sm italic text-slate-400 dark:text-slate-500">
                                Нажмите «Обычный» или «Реплика» на панели стилей сверху, чтобы начать писать.
                              </p>
                            ) : (
                              pageScene.blocks.map((block, idx) => {
                                const speaker = project.characters.find(
                                  (c) => c.id === block.characterId
                                );

                                return (
                                  <div
                                    key={block.id}
                                    className={`group relative rounded transition-colors -mx-3 px-3 py-1.5 ${
                                      block.type === 'note'
                                        ? 'bg-amber-50/75 dark:bg-amber-950/20'
                                        : block.type === 'effect'
                                          ? 'bg-[#F3F7FF] dark:bg-[#1A2233]'
                                          : 'hover:bg-slate-50/90 dark:hover:bg-slate-800/30 focus-within:bg-[#F7FAFF] dark:focus-within:bg-[#192030]'
                                    }`}
                                  >
                                    <div className="flex items-center justify-between gap-2 mb-0.5">
                                      <div className="flex flex-wrap items-center gap-2">
                                        {block.type === 'dialogue' ? (
                                          <>
                                            <select
                                              value={block.characterId ?? ''}
                                              onChange={(e) =>
                                                onUpdateBlock(pageScene.id, block.id, {
                                                  characterId: e.target.value || undefined,
                                                })
                                              }
                                              aria-label="Персонаж"
                                              style={
                                                speaker ? { color: speaker.color } : undefined
                                              }
                                              className="text-sm font-bold bg-transparent focus:outline-none cursor-pointer"
                                            >
                                              <option
                                                value=""
                                                className="bg-white dark:bg-[#161B24] text-slate-700 dark:text-slate-300"
                                              >
                                                Персонаж
                                              </option>
                                              {project.characters.map((c) => (
                                                <option
                                                  key={c.id}
                                                  value={c.id}
                                                  className="bg-white dark:bg-[#161B24] text-slate-900 dark:text-slate-100"
                                                >
                                                  {c.name}
                                                </option>
                                              ))}
                                            </select>
                                            <input
                                              type="text"
                                              value={block.tone ?? ''}
                                              onChange={(e) =>
                                                onUpdateBlock(pageScene.id, block.id, {
                                                  tone: e.target.value,
                                                })
                                              }
                                              placeholder="(интонация)"
                                              className="text-xs italic text-slate-500 dark:text-slate-400 bg-transparent focus:outline-none w-40 placeholder:text-slate-300 dark:placeholder:text-slate-600"
                                            />
                                          </>
                                        ) : block.type === 'note' ? (
                                          <span className="text-[11px] font-medium text-amber-800 dark:text-amber-300">
                                            Примечание
                                          </span>
                                        ) : block.type === 'effect' ? (
                                          <span className="text-[11px] font-medium text-[#2563EB] dark:text-[#60A5FA]">
                                            Событие мира
                                          </span>
                                        ) : block.type === 'image' ? (
                                          <div className="flex items-center gap-2">
                                            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                                              Иллюстрация
                                            </span>
                                            {block.imageDataUrl && (
                                              <>
                                                <div className="flex items-center gap-0.5 text-[10px] font-mono tabular-nums">
                                                  {[50, 75, 100].map((pct) => {
                                                    const currentPct = block.imageWidth ?? 85;
                                                    const active =
                                                      (pct === 75 && currentPct === 85) ||
                                                      currentPct === pct;
                                                    return (
                                                      <button
                                                        key={pct}
                                                        type="button"
                                                        onClick={() =>
                                                          onUpdateBlock(pageScene.id, block.id, {
                                                            imageWidth: pct,
                                                          })
                                                        }
                                                        className={`px-1.5 py-0.5 rounded transition-colors ${
                                                          active
                                                            ? 'bg-[#E5EEFF] dark:bg-[#1D2D4C] text-[#2563EB] dark:text-[#60A5FA]'
                                                            : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200'
                                                        }`}
                                                      >
                                                        {pct}%
                                                      </button>
                                                    );
                                                  })}
                                                </div>
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    openImagePicker({
                                                      mode: 'replace',
                                                      sceneId: pageScene.id,
                                                      blockId: block.id,
                                                    })
                                                  }
                                                  className="text-[11px] text-[#2563EB] dark:text-[#60A5FA] hover:underline"
                                                >
                                                  Заменить
                                                </button>
                                              </>
                                            )}
                                          </div>
                                        ) : null}
                                      </div>

                                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
                                        <select
                                          value={block.type}
                                          onChange={(e) => {
                                            const nextType = e.target.value as BlockType;
                                            onUpdateBlock(pageScene.id, block.id, {
                                              type: nextType,
                                              ...(nextType === 'dialogue' && !block.characterId
                                                ? { characterId: project.characters[0]?.id }
                                                : {}),
                                              ...(nextType === 'effect' &&
                                              !block.effect &&
                                              project.variables[0]
                                                ? {
                                                    effect: {
                                                      id: createId('eff'),
                                                      variableId: project.variables[0].id,
                                                      operator: 'set',
                                                      value: String(
                                                        project.variables[0].initialValue
                                                      ),
                                                    },
                                                  }
                                                : {}),
                                            });
                                            setFocusedBlock({
                                              sceneId: pageScene.id,
                                              blockId: block.id,
                                              type: nextType,
                                            });
                                          }}
                                          aria-label="Стиль абзаца"
                                          className="text-[11px] text-slate-500 dark:text-slate-400 bg-transparent hover:text-slate-900 dark:hover:text-white focus:outline-none cursor-pointer mr-1"
                                        >
                                          {(Object.keys(BLOCK_TYPE_LABELS) as BlockType[]).map(
                                            (t) => (
                                              <option
                                                key={t}
                                                value={t}
                                                className="bg-white dark:bg-[#161B24] text-slate-900 dark:text-slate-100"
                                              >
                                                {BLOCK_TYPE_LABELS[t]}
                                              </option>
                                            )
                                          )}
                                        </select>

                                        <button
                                          type="button"
                                          title="Вставить абзац ниже"
                                          onClick={() =>
                                            onAddBlock(pageScene.id, block.type, block.id)
                                          }
                                          className="p-0.5 text-slate-400 hover:text-[#2563EB] dark:hover:text-[#60A5FA]"
                                        >
                                          <Plus className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={idx === 0}
                                          onClick={() =>
                                            onMoveBlock(pageScene.id, block.id, 'up')
                                          }
                                          aria-label="Вверх"
                                          className="p-0.5 text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 disabled:opacity-25"
                                        >
                                          <ArrowUp className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          disabled={idx === pageScene.blocks.length - 1}
                                          onClick={() =>
                                            onMoveBlock(pageScene.id, block.id, 'down')
                                          }
                                          aria-label="Вниз"
                                          className="p-0.5 text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 disabled:opacity-25"
                                        >
                                          <ArrowDown className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            onDeleteBlock(pageScene.id, block.id)
                                          }
                                          aria-label="Удалить абзац"
                                          className="p-0.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                                        >
                                          <Trash2 className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </div>

                                    {block.type === 'effect' && (
                                      <div className="my-1.5 flex flex-wrap items-center gap-2 text-xs">
                                        {project.variables.length === 0 ? (
                                          <span className="text-slate-500">
                                            Создайте переменные в разделе «Переменные».
                                          </span>
                                        ) : (
                                          (() => {
                                            const currentVar =
                                              project.variables.find(
                                                (v) => v.id === block.effect?.variableId
                                              ) ?? project.variables[0];
                                            const currentEffect = block.effect ?? {
                                              id: createId('eff'),
                                              variableId: currentVar.id,
                                              operator: 'set' as EffectOperator,
                                              value: String(currentVar.initialValue),
                                            };

                                            return (
                                              <>
                                                <select
                                                  value={currentEffect.variableId}
                                                  onChange={(e) => {
                                                    const v = project.variables.find(
                                                      (item) => item.id === e.target.value
                                                    );
                                                    onUpdateBlock(pageScene.id, block.id, {
                                                      effect: {
                                                        ...currentEffect,
                                                        variableId: e.target.value,
                                                        operator: 'set',
                                                        value: v
                                                          ? String(v.initialValue)
                                                          : '',
                                                      },
                                                    });
                                                  }}
                                                  className="px-2 py-0.5 rounded border border-[#D7DCE3] dark:border-slate-700 bg-white dark:bg-[#0E1117] font-mono text-slate-800 dark:text-slate-200"
                                                >
                                                  {project.variables.map((v) => (
                                                    <option key={v.id} value={v.id}>
                                                      {v.label} ({v.key})
                                                    </option>
                                                  ))}
                                                </select>
                                                <select
                                                  value={currentEffect.operator}
                                                  onChange={(e) =>
                                                    onUpdateBlock(pageScene.id, block.id, {
                                                      effect: {
                                                        ...currentEffect,
                                                        operator: e.target
                                                          .value as EffectOperator,
                                                      },
                                                    })
                                                  }
                                                  className="px-2 py-0.5 rounded border border-[#D7DCE3] dark:border-slate-700 bg-white dark:bg-[#0E1117] font-mono"
                                                >
                                                  <option value="set">=</option>
                                                  {currentVar.type === 'number' && (
                                                    <>
                                                      <option value="add">+</option>
                                                      <option value="subtract">−</option>
                                                    </>
                                                  )}
                                                </select>
                                                {currentVar.type === 'boolean' ? (
                                                  <select
                                                    value={currentEffect.value}
                                                    onChange={(e) =>
                                                      onUpdateBlock(pageScene.id, block.id, {
                                                        effect: {
                                                          ...currentEffect,
                                                          value: e.target.value,
                                                        },
                                                      })
                                                    }
                                                    className="px-2 py-0.5 rounded border border-[#D7DCE3] dark:border-slate-700 bg-white dark:bg-[#0E1117]"
                                                  >
                                                    <option value="true">Да</option>
                                                    <option value="false">Нет</option>
                                                  </select>
                                                ) : (
                                                  <input
                                                    type={
                                                      currentVar.type === 'number'
                                                        ? 'number'
                                                        : 'text'
                                                    }
                                                    value={currentEffect.value}
                                                    onChange={(e) =>
                                                      onUpdateBlock(pageScene.id, block.id, {
                                                        effect: {
                                                          ...currentEffect,
                                                          value: e.target.value,
                                                        },
                                                      })
                                                    }
                                                    className="w-24 px-2 py-0.5 rounded border border-[#D7DCE3] dark:border-slate-700 bg-white dark:bg-[#0E1117] font-mono"
                                                  />
                                                )}
                                              </>
                                            );
                                          })()
                                        )}
                                      </div>
                                    )}

                                    {block.type === 'image' ? (
                                      <div
                                        onClick={() =>
                                          setFocusedBlock({
                                            sceneId: pageScene.id,
                                            blockId: block.id,
                                            type: 'image',
                                          })
                                        }
                                        className="my-2 flex flex-col items-center gap-2"
                                      >
                                        {block.imageDataUrl ? (
                                          <figure
                                            style={{ width: `${block.imageWidth ?? 85}%` }}
                                            className="max-w-full flex flex-col items-center gap-2"
                                          >
                                            <img
                                              src={block.imageDataUrl}
                                              alt={block.text || 'Иллюстрация к сцене'}
                                              referrerPolicy="no-referrer"
                                              className="w-full h-auto max-h-[460px] object-contain rounded border border-[#E2E5EA] dark:border-slate-700 bg-slate-50 dark:bg-[#0F131B]"
                                            />
                                            <input
                                              type="text"
                                              value={block.text}
                                              onFocus={() =>
                                                setFocusedBlock({
                                                  sceneId: pageScene.id,
                                                  blockId: block.id,
                                                  type: 'image',
                                                })
                                              }
                                              onChange={(e) =>
                                                onUpdateBlock(pageScene.id, block.id, {
                                                  text: e.target.value,
                                                })
                                              }
                                              placeholder="Подпись к иллюстрации (необязательно)..."
                                              className="w-full text-center text-xs italic text-slate-500 dark:text-slate-400 bg-transparent focus:outline-none focus:text-slate-800 dark:focus:text-slate-200 placeholder:text-slate-300 dark:placeholder:text-slate-600"
                                            />
                                          </figure>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              openImagePicker({
                                                mode: 'replace',
                                                sceneId: pageScene.id,
                                                blockId: block.id,
                                              })
                                            }
                                            className="w-full py-8 px-4 rounded-lg border border-dashed border-[#C7D2E5] dark:border-slate-700 bg-[#F8FAFE] dark:bg-[#121722] hover:border-[#2563EB] dark:hover:border-[#60A5FA] flex flex-col items-center justify-center gap-2 text-slate-500 dark:text-slate-400 transition-colors"
                                          >
                                            <Upload className="w-5 h-5 text-[#2563EB] dark:text-[#60A5FA]" />
                                            <span className="text-xs font-medium text-slate-700 dark:text-slate-200">
                                              Загрузить изображение с компьютера
                                            </span>
                                            <span className="text-[11px] text-slate-400">
                                              PNG, JPG, WebP — автоматически сохраняется и попадёт в Word и PDF
                                            </span>
                                          </button>
                                        )}
                                      </div>
                                    ) : (
                                      <AutoResizeTextarea
                                        value={block.text}
                                        onFocus={() =>
                                          setFocusedBlock({
                                            sceneId: pageScene.id,
                                            blockId: block.id,
                                            type: block.type,
                                          })
                                        }
                                        onChange={(val) =>
                                          onUpdateBlock(pageScene.id, block.id, { text: val })
                                        }
                                        placeholder={
                                          block.type === 'dialogue'
                                            ? 'Введите реплику персонажа...'
                                            : block.type === 'note'
                                              ? 'Примечание по звуку, свету или режиссуре...'
                                              : block.type === 'effect'
                                                ? 'Описание события для игрока (необязательно)...'
                                                : 'Введите текст повествования...'
                                        }
                                        style={{
                                          fontFamily: fontStack,
                                          fontSize: `${docSettings.fontSize}px`,
                                          lineHeight: docSettings.lineHeight,
                                          textAlign:
                                            block.type === 'narration'
                                              ? docSettings.textAlign
                                              : 'left',
                                        }}
                                        className={`w-full bg-transparent focus:outline-none resize-none overflow-hidden ${
                                          block.type === 'dialogue'
                                            ? 'pl-5 text-slate-900 dark:text-slate-100'
                                            : block.type === 'note'
                                              ? 'italic text-amber-900 dark:text-amber-200'
                                              : 'text-slate-900 dark:text-slate-100'
                                        } placeholder:text-slate-300 dark:placeholder:text-slate-600`}
                                      />
                                    )}
                                  </div>
                                );
                              })
                            )}
                          </div>
                        </div>

                        {/* End-of-Page Choices */}
                        <div className="mt-10 pt-5 border-t border-[#EBEEF2] dark:border-slate-800 space-y-2.5">
                          <div className="flex items-center justify-between gap-4">
                            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                              {pageScene.role === 'ending'
                                ? 'Конец сюжетной ветки'
                                : 'Выборы игрока и переходы'}
                            </span>
                            <button
                              type="button"
                              onClick={() => onAddChoice(pageScene.id)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              Добавить выбор
                            </button>
                          </div>

                          {pageScene.choices.length > 0 && (
                            <div className="space-y-2">
                              {pageScene.choices.map((choice, idx) => {
                                const isExpanded = expandedChoiceId === choice.id;
                                const targetScene = project.scenes.find(
                                  (s) => s.id === choice.targetSceneId
                                );

                                return (
                                  <div
                                    key={choice.id}
                                    className="rounded border border-[#E4E7EC] dark:border-slate-800 bg-[#FAFBFD] dark:bg-[#121620] px-3.5 py-2.5 space-y-2"
                                  >
                                    <div className="flex items-start gap-2.5">
                                      <span className="mt-1 text-xs font-mono tabular-nums text-slate-400">
                                        {idx + 1}.
                                      </span>
                                      <div className="flex-1 min-w-0 space-y-1.5">
                                        <input
                                          type="text"
                                          value={choice.text}
                                          onChange={(e) =>
                                            onUpdateChoice(pageScene.id, choice.id, {
                                              text: e.target.value,
                                            })
                                          }
                                          placeholder="Текст выбора игрока..."
                                          className="w-full text-sm font-medium bg-transparent text-slate-900 dark:text-slate-100 focus:outline-none border-b border-transparent focus:border-[#2563EB] pb-0.5"
                                        />

                                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                                          <span>→</span>
                                          <select
                                            value={choice.targetSceneId ?? ''}
                                            onChange={(e) =>
                                              onUpdateChoice(pageScene.id, choice.id, {
                                                targetSceneId: e.target.value || null,
                                              })
                                            }
                                            className="px-2 py-0.5 rounded border border-[#D7DCE3] dark:border-slate-700 bg-white dark:bg-[#0E1117] text-slate-800 dark:text-slate-200 max-w-[220px]"
                                          >
                                            <option value="">Выберите сцену...</option>
                                            {project.scenes
                                              .filter((s) => s.id !== pageScene.id)
                                              .map((s) => (
                                                <option key={s.id} value={s.id}>
                                                  {s.title}
                                                </option>
                                              ))}
                                          </select>

                                          {targetScene ? (
                                            <button
                                              type="button"
                                              onClick={() => onSelectScene(targetScene.id)}
                                              className="inline-flex items-center gap-1 text-[#2563EB] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
                                            >
                                              Открыть
                                              <ArrowRight className="w-3 h-3" />
                                            </button>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={() =>
                                                handleCreateLinkedScene(pageScene, choice)
                                              }
                                              className="inline-flex items-center gap-1 text-[#2563EB] dark:text-[#60A5FA] hover:underline whitespace-nowrap"
                                            >
                                              <Plus className="w-3 h-3" />
                                              Создать сцену
                                            </button>
                                          )}

                                          <span aria-hidden="true">·</span>

                                          <button
                                            type="button"
                                            onClick={() =>
                                              setExpandedChoiceId(
                                                isExpanded ? null : choice.id
                                              )
                                            }
                                            className="hover:text-slate-900 dark:hover:text-white whitespace-nowrap"
                                          >
                                            {isExpanded
                                              ? 'Свернуть логику'
                                              : `Условия (${choice.conditions.length}) · Эффекты (${choice.effects.length})`}
                                          </button>
                                        </div>

                                        {!isExpanded &&
                                          (choice.conditions.length > 0 ||
                                            choice.effects.length > 0) && (
                                            <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] font-mono text-slate-500 dark:text-slate-400">
                                              {choice.conditions.map((c) => (
                                                <span key={c.id}>
                                                  Если:{' '}
                                                  {formatConditionReadable(
                                                    c,
                                                    project.variables
                                                  )}
                                                </span>
                                              ))}
                                              {choice.effects.map((e) => (
                                                <span
                                                  key={e.id}
                                                  className="text-[#2563EB] dark:text-[#60A5FA]"
                                                >
                                                  Эффект:{' '}
                                                  {formatEffectReadable(
                                                    e,
                                                    project.variables
                                                  )}
                                                </span>
                                              ))}
                                            </div>
                                          )}

                                        {isExpanded && (
                                          <div className="pt-2.5 mt-1.5 border-t border-[#E6E9EE] dark:border-slate-800 space-y-3 text-xs">
                                            <div className="space-y-1.5">
                                              <div className="flex items-center justify-between">
                                                <span className="font-semibold text-slate-700 dark:text-slate-300">
                                                  Условия
                                                </span>
                                                <button
                                                  type="button"
                                                  disabled={project.variables.length === 0}
                                                  onClick={() =>
                                                    handleAddCondition(pageScene.id, choice)
                                                  }
                                                  className="text-[#2563EB] dark:text-[#60A5FA] hover:underline disabled:opacity-40"
                                                >
                                                  + Условие
                                                </button>
                                              </div>
                                              {choice.conditions.map((cond) => {
                                                const v = project.variables.find(
                                                  (item) => item.id === cond.variableId
                                                );
                                                return (
                                                  <div
                                                    key={cond.id}
                                                    className="flex flex-wrap items-center gap-1.5"
                                                  >
                                                    <select
                                                      value={cond.variableId}
                                                      onChange={(e) => {
                                                        const nextVar = project.variables.find(
                                                          (item) => item.id === e.target.value
                                                        );
                                                        onUpdateChoice(pageScene.id, choice.id, {
                                                          conditions: choice.conditions.map((c) =>
                                                            c.id === cond.id
                                                              ? {
                                                                  ...c,
                                                                  variableId: e.target.value,
                                                                  operator: '==',
                                                                  value: nextVar
                                                                    ? String(nextVar.initialValue)
                                                                    : '',
                                                                }
                                                              : c
                                                          ),
                                                        });
                                                      }}
                                                      className="px-2 py-0.5 rounded border border-[#D7DCE3] dark:border-slate-700 bg-white dark:bg-[#0E1117]"
                                                    >
                                                      {project.variables.map((item) => (
                                                        <option key={item.id} value={item.id}>
                                                          {item.label}
                                                        </option>
                                                      ))}
                                                    </select>
                                                    <select
                                                      value={cond.operator}
                                                      onChange={(e) =>
                                                        onUpdateChoice(pageScene.id, choice.id, {
                                                          conditions: choice.conditions.map((c) =>
                                                            c.id === cond.id
                                                              ? {
                                                                  ...c,
                                                                  operator: e.target
                                                                    .value as ComparisonOperator,
                                                                }
                                                              : c
                                                          ),
                                                        })
                                                      }
                                                      className="px-1.5 py-0.5 rounded border border-[#D7DCE3] dark:border-slate-700 bg-white dark:bg-[#0E1117] font-mono"
                                                    >
                                                      {(v?.type === 'number'
                                                        ? COMP_OPS
                                                        : (['==', '!='] as ComparisonOperator[])
                                                      ).map((op) => (
                                                        <option key={op} value={op}>
                                                          {op}
                                                        </option>
                                                      ))}
                                                    </select>
                                                    {v?.type === 'boolean' ? (
                                                      <select
                                                        value={cond.value}
                                                        onChange={(e) =>
                                                          onUpdateChoice(pageScene.id, choice.id, {
                                                            conditions: choice.conditions.map((c) =>
                                                              c.id === cond.id
                                                                ? { ...c, value: e.target.value }
                                                                : c
                                                            ),
                                                          })
                                                        }
                                                        className="px-2 py-0.5 rounded border border-[#D7DCE3] dark:border-slate-700 bg-white dark:bg-[#0E1117]"
                                                      >
                                                        <option value="true">Да</option>
                                                        <option value="false">Нет</option>
                                                      </select>
                                                    ) : (
                                                      <input
                                                        type={v?.type === 'number' ? 'number' : 'text'}
                                                        value={cond.value}
                                                        onChange={(e) =>
                                                          onUpdateChoice(pageScene.id, choice.id, {
                                                            conditions: choice.conditions.map((c) =>
                                                              c.id === cond.id
                                                                ? { ...c, value: e.target.value }
                                                                : c
                                                            ),
                                                          })
                                                        }
                                                        className="w-20 px-2 py-0.5 rounded border border-[#D7DCE3] dark:border-slate-700 bg-white dark:bg-[#0E1117] font-mono"
                                                      />
                                                    )}
                                                    <button
                                                      type="button"
                                                      onClick={() =>
                                                        onUpdateChoice(pageScene.id, choice.id, {
                                                          conditions: choice.conditions.filter(
                                                            (c) => c.id !== cond.id
                                                          ),
                                                        })
                                                      }
                                                      className="text-slate-400 hover:text-red-600"
                                                    >
                                                      Удалить
                                                    </button>
                                                  </div>
                                                );
                                              })}
                                              {choice.conditions.length > 0 && (
                                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                                  <select
                                                    value={choice.lockedBehavior}
                                                    onChange={(e) =>
                                                      onUpdateChoice(pageScene.id, choice.id, {
                                                        lockedBehavior: e.target.value as
                                                          | 'hide'
                                                          | 'disable',
                                                      })
                                                    }
                                                    className="px-2 py-0.5 rounded border border-[#D7DCE3] dark:border-slate-700 bg-white dark:bg-[#0E1117]"
                                                  >
                                                    <option value="hide">Скрыть, если не выполнено</option>
                                                    <option value="disable">Показать заблокированным</option>
                                                  </select>
                                                  {choice.lockedBehavior === 'disable' && (
                                                    <input
                                                      type="text"
                                                      value={choice.lockedHint ?? ''}
                                                      onChange={(e) =>
                                                        onUpdateChoice(pageScene.id, choice.id, {
                                                          lockedHint: e.target.value,
                                                        })
                                                      }
                                                      placeholder="Подсказка (напр. Нужен ключ)"
                                                      className="flex-1 min-w-[160px] px-2 py-0.5 rounded border border-[#D7DCE3] dark:border-slate-700 bg-white dark:bg-[#0E1117]"
                                                    />
                                                  )}
                                                </div>
                                              )}
                                            </div>

                                            <div className="space-y-1.5">
                                              <div className="flex items-center justify-between">
                                                <span className="font-semibold text-slate-700 dark:text-slate-300">
                                                  Эффекты
                                                </span>
                                                <button
                                                  type="button"
                                                  disabled={project.variables.length === 0}
                                                  onClick={() =>
                                                    handleAddChoiceEffect(pageScene.id, choice)
                                                  }
                                                  className="text-[#2563EB] dark:text-[#60A5FA] hover:underline disabled:opacity-40"
                                                >
                                                  + Эффект
                                                </button>
                                              </div>
                                              {choice.effects.map((eff) => {
                                                const v = project.variables.find(
                                                  (item) => item.id === eff.variableId
                                                );
                                                return (
                                                  <div
                                                    key={eff.id}
                                                    className="flex flex-wrap items-center gap-1.5"
                                                  >
                                                    <select
                                                      value={eff.variableId}
                                                      onChange={(e) => {
                                                        const nextVar = project.variables.find(
                                                          (item) => item.id === e.target.value
                                                        );
                                                        onUpdateChoice(pageScene.id, choice.id, {
                                                          effects: choice.effects.map((item) =>
                                                            item.id === eff.id
                                                              ? {
                                                                  ...item,
                                                                  variableId: e.target.value,
                                                                  operator: 'set',
                                                                  value: nextVar
                                                                    ? String(nextVar.initialValue)
                                                                    : '',
                                                                }
                                                              : item
                                                          ),
                                                        });
                                                      }}
                                                      className="px-2 py-0.5 rounded border border-[#D7DCE3] dark:border-slate-700 bg-white dark:bg-[#0E1117]"
                                                    >
                                                      {project.variables.map((item) => (
                                                        <option key={item.id} value={item.id}>
                                                          {item.label}
                                                        </option>
                                                      ))}
                                                    </select>
                                                    <select
                                                      value={eff.operator}
                                                      onChange={(e) =>
                                                        onUpdateChoice(pageScene.id, choice.id, {
                                                          effects: choice.effects.map((item) =>
                                                            item.id === eff.id
                                                              ? {
                                                                  ...item,
                                                                  operator: e.target
                                                                    .value as EffectOperator,
                                                                }
                                                              : item
                                                          ),
                                                        })
                                                      }
                                                      className="px-1.5 py-0.5 rounded border border-[#D7DCE3] dark:border-slate-700 bg-white dark:bg-[#0E1117] font-mono"
                                                    >
                                                      <option value="set">=</option>
                                                      {v?.type === 'number' && (
                                                        <>
                                                          <option value="add">+</option>
                                                          <option value="subtract">−</option>
                                                        </>
                                                      )}
                                                    </select>
                                                    {v?.type === 'boolean' ? (
                                                      <select
                                                        value={eff.value}
                                                        onChange={(e) =>
                                                          onUpdateChoice(pageScene.id, choice.id, {
                                                            effects: choice.effects.map((item) =>
                                                              item.id === eff.id
                                                                ? { ...item, value: e.target.value }
                                                                : item
                                                            ),
                                                          })
                                                        }
                                                        className="px-2 py-0.5 rounded border border-[#D7DCE3] dark:border-slate-700 bg-white dark:bg-[#0E1117]"
                                                      >
                                                        <option value="true">Да</option>
                                                        <option value="false">Нет</option>
                                                      </select>
                                                    ) : (
                                                      <input
                                                        type={v?.type === 'number' ? 'number' : 'text'}
                                                        value={eff.value}
                                                        onChange={(e) =>
                                                          onUpdateChoice(pageScene.id, choice.id, {
                                                            effects: choice.effects.map((item) =>
                                                              item.id === eff.id
                                                                ? { ...item, value: e.target.value }
                                                                : item
                                                            ),
                                                          })
                                                        }
                                                        className="w-20 px-2 py-0.5 rounded border border-[#D7DCE3] dark:border-slate-700 bg-white dark:bg-[#0E1117] font-mono"
                                                      />
                                                    )}
                                                    <button
                                                      type="button"
                                                      onClick={() =>
                                                        onUpdateChoice(pageScene.id, choice.id, {
                                                          effects: choice.effects.filter(
                                                            (item) => item.id !== eff.id
                                                          ),
                                                        })
                                                      }
                                                      className="text-slate-400 hover:text-red-600"
                                                    >
                                                      Удалить
                                                    </button>
                                                  </div>
                                                );
                                              })}
                                            </div>
                                          </div>
                                        )}
                                      </div>

                                      <button
                                        type="button"
                                        onClick={() => onDeleteChoice(pageScene.id, choice.id)}
                                        aria-label="Удалить выбор"
                                        className="mt-1 p-0.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Collapsible ONLYOFFICE-Style Right Inspector Drawer */}
        {docSettings.showInspector && scene && (
          <aside className="hidden lg:flex w-64 shrink-0 flex-col border-l border-[#E2E5EA] dark:border-slate-800 bg-white dark:bg-[#141821] overflow-hidden">
            <div className="h-10 shrink-0 px-3.5 border-b border-[#EBEEF2] dark:border-slate-800 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
                {rightTab === 'properties'
                  ? 'Параметры сцены'
                  : rightTab === 'links'
                    ? 'Переходы и связи'
                    : rightTab === 'cast'
                      ? 'Персонажи на странице'
                      : 'Проверка логики'}
              </span>
              <button
                type="button"
                aria-label="Закрыть правую панель"
                onClick={() => onUpdateDocSettings({ showInspector: false })}
                className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
              {rightTab === 'properties' && (
                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                      Акт / Глава
                    </label>
                    <input
                      type="text"
                      value={scene.act}
                      onChange={(e) => onUpdateScene(scene.id, { act: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded border border-[#D7DCE3] dark:border-slate-700 bg-[#F9FAFB] dark:bg-[#0F131A]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                      Роль сцены
                    </label>
                    <select
                      value={scene.role}
                      onChange={(e) =>
                        onUpdateScene(scene.id, { role: e.target.value as SceneRole })
                      }
                      className="w-full px-2 py-1.5 rounded border border-[#D7DCE3] dark:border-slate-700 bg-[#F9FAFB] dark:bg-[#0F131A]"
                    >
                      {ROLE_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                      Локация
                    </label>
                    <input
                      type="text"
                      value={scene.location}
                      onChange={(e) => onUpdateScene(scene.id, { location: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded border border-[#D7DCE3] dark:border-slate-700 bg-[#F9FAFB] dark:bg-[#0F131A]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                      Время и атмосфера
                    </label>
                    <input
                      type="text"
                      value={scene.timeOfDay}
                      onChange={(e) =>
                        onUpdateScene(scene.id, { timeOfDay: e.target.value })
                      }
                      className="w-full px-2.5 py-1.5 rounded border border-[#D7DCE3] dark:border-slate-700 bg-[#F9FAFB] dark:bg-[#0F131A]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-500 dark:text-slate-400 mb-1">
                      Синопсис
                    </label>
                    <textarea
                      rows={4}
                      value={scene.summary}
                      onChange={(e) => onUpdateScene(scene.id, { summary: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded border border-[#D7DCE3] dark:border-slate-700 bg-[#F9FAFB] dark:bg-[#0F131A] resize-none"
                    />
                  </div>
                </div>
              )}

              {rightTab === 'links' && (
                <div className="space-y-4 text-xs">
                  <div className="space-y-1.5">
                    <div className="font-semibold text-slate-700 dark:text-slate-300">
                      Входящие ({incomingScenes.length})
                    </div>
                    {incomingScenes.length === 0 ? (
                      <p className="text-slate-500 dark:text-slate-400">
                        {scene.role === 'start'
                          ? 'Это стартовая страница сценария.'
                          : 'Сюда пока не ведёт ни один переход.'}
                      </p>
                    ) : (
                      incomingScenes.map((src) => (
                        <button
                          key={src.id}
                          type="button"
                          onClick={() => onSelectScene(src.id)}
                          className="w-full text-left px-2.5 py-2 rounded border border-[#E2E5EA] dark:border-slate-800 bg-[#F9FAFB] dark:bg-[#0F131A] hover:border-[#2563EB]/60"
                        >
                          <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                            {src.title}
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">{src.act}</div>
                        </button>
                      ))
                    )}
                  </div>

                  <div className="pt-3 border-t border-[#EBEEF2] dark:border-slate-800 space-y-1.5">
                    <div className="font-semibold text-slate-700 dark:text-slate-300">
                      Исходящие ({scene.choices.length})
                    </div>
                    {scene.choices.length === 0 ? (
                      <p className="text-slate-500 dark:text-slate-400">Нет переходов.</p>
                    ) : (
                      scene.choices.map((ch) => {
                        const target = project.scenes.find((s) => s.id === ch.targetSceneId);
                        return (
                          <button
                            key={ch.id}
                            type="button"
                            disabled={!target}
                            onClick={() => target && onSelectScene(target.id)}
                            className="w-full text-left px-2.5 py-2 rounded border border-[#E2E5EA] dark:border-slate-800 bg-[#F9FAFB] dark:bg-[#0F131A] hover:border-[#2563EB]/60 disabled:opacity-50"
                          >
                            <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                              {target ? target.title : 'Цель не выбрана'}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {ch.text}
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              )}

              {rightTab === 'cast' && (
                <div className="space-y-2.5 text-xs">
                  {(() => {
                    const ids = Array.from(
                      new Set(
                        scene.blocks
                          .filter((b) => b.type === 'dialogue' && b.characterId)
                          .map((b) => b.characterId!)
                      )
                    );
                    const present = ids
                      .map((id) => project.characters.find((c) => c.id === id))
                      .filter(Boolean);
                    if (present.length === 0) {
                      return (
                        <p className="text-slate-500 dark:text-slate-400">
                          На этой странице пока нет реплик персонажей.
                        </p>
                      );
                    }
                    return present.map((char) => (
                      <div
                        key={char!.id}
                        className="p-2.5 rounded border border-[#E2E5EA] dark:border-slate-800 bg-[#F9FAFB] dark:bg-[#0F131A]"
                      >
                        <div className="font-semibold" style={{ color: char!.color }}>
                          {char!.name}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                          {char!.role}
                        </div>
                        {char!.speechStyle && (
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 mt-1.5">
                            Речь: {char!.speechStyle}
                          </div>
                        )}
                      </div>
                    ));
                  })()}
                </div>
              )}

              {rightTab === 'check' && (
                <div className="space-y-3 text-xs">
                  {issues.length === 0 ? (
                    <p className="text-emerald-700 dark:text-emerald-400">
                      Логических ошибок в сценарии не найдено.
                    </p>
                  ) : (
                    <>
                      {sceneIssues.length > 0 && (
                        <div className="space-y-2">
                          <div className="font-semibold text-slate-700 dark:text-slate-300">
                            На этой странице ({sceneIssues.length})
                          </div>
                          {sceneIssues.map((issue) => (
                            <div
                              key={issue.id}
                              className="p-2.5 rounded border border-amber-300/80 dark:border-amber-900/60 bg-amber-50/70 dark:bg-amber-950/20 text-amber-900 dark:text-amber-200 flex items-start gap-2"
                            >
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                              <span className="leading-snug">{issue.message}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      {(() => {
                        const otherIssues = issues.filter(
                          (i) => i.sceneId && i.sceneId !== scene.id
                        );
                        if (otherIssues.length === 0) return null;
                        return (
                          <div className="space-y-2 pt-2 border-t border-[#EBEEF2] dark:border-slate-800">
                            <div className="font-semibold text-slate-700 dark:text-slate-300">
                              Другие сцены ({otherIssues.length})
                            </div>
                            {otherIssues.map((issue) => (
                              <button
                                key={issue.id}
                                type="button"
                                onClick={() => issue.sceneId && onSelectScene(issue.sceneId)}
                                className="w-full text-left p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-[#F9FAFB] dark:bg-[#0F131A] hover:border-[#2563EB]/60 text-slate-700 dark:text-slate-300 flex items-start gap-2"
                              >
                                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                                <span className="leading-snug">{issue.message}</span>
                              </button>
                            ))}
                          </div>
                        );
                      })()}
                    </>
                  )}
                </div>
              )}
            </div>
          </aside>
        )}

        {/* Slim ONLYOFFICE-Style Right Icon Rail */}
        <div className="hidden lg:flex w-10 shrink-0 bg-[#F3F4F6] dark:bg-[#11151C] border-l border-[#E2E5EA] dark:border-slate-800 flex-col items-center py-2.5 gap-1 select-none">
          <button
            type="button"
            title="Параметры сцены"
            aria-label="Параметры сцены"
            onClick={() => handleRightRailClick('properties')}
            className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors ${
              docSettings.showInspector && rightTab === 'properties'
                ? 'bg-[#E5EEFF] dark:bg-[#1D2D4C] text-[#2563EB] dark:text-[#60A5FA]'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          <button
            type="button"
            title="Связи и переходы"
            aria-label="Связи и переходы"
            onClick={() => handleRightRailClick('links')}
            className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors ${
              docSettings.showInspector && rightTab === 'links'
                ? 'bg-[#E5EEFF] dark:bg-[#1D2D4C] text-[#2563EB] dark:text-[#60A5FA]'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <GitBranch className="w-4 h-4" />
          </button>

          <button
            type="button"
            title="Персонажи в сцене"
            aria-label="Персонажи в сцене"
            onClick={() => handleRightRailClick('cast')}
            className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors ${
              docSettings.showInspector && rightTab === 'cast'
                ? 'bg-[#E5EEFF] dark:bg-[#1D2D4C] text-[#2563EB] dark:text-[#60A5FA]'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <Users className="w-4 h-4" />
          </button>

          <button
            type="button"
            title="Проверка логики сценария"
            aria-label="Проверка логики сценария"
            onClick={() => handleRightRailClick('check')}
            className={`relative w-8 h-8 rounded-md flex items-center justify-center transition-colors ${
              docSettings.showInspector && rightTab === 'check'
                ? 'bg-[#E5EEFF] dark:bg-[#1D2D4C] text-[#2563EB] dark:text-[#60A5FA]'
                : sceneIssues.length > 0
                  ? 'text-amber-600 dark:text-amber-400 hover:bg-amber-100/60 dark:hover:bg-slate-800'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <AlertTriangle className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* ONLYOFFICE-Style Crisp White Bottom Status Bar */}
      <div className="h-7 shrink-0 px-3 bg-white dark:bg-[#131720] border-t border-[#E2E5EA] dark:border-slate-800 flex items-center justify-between gap-4 text-[11px] text-slate-600 dark:text-slate-400 select-none">
        <div className="flex items-center gap-3 tabular-nums truncate">
          <span>
            Страница {project.scenes.length > 0 ? activeSceneIndex + 1 : 0} из{' '}
            {project.scenes.length}
          </span>
          <span className="h-3 w-px bg-[#E2E5EA] dark:bg-slate-800" />
          <span>
            Количество слов: {totalWords} (на странице: {currentSceneWords})
          </span>
          <span className="hidden sm:inline h-3 w-px bg-[#E2E5EA] dark:bg-slate-800" />
          {saveStatus === 'error' ? (
            <button
              type="button"
              title={saveError ?? 'Ошибка локального сохранения'}
              onClick={onOpenExport}
              className="hidden sm:inline text-red-600 dark:text-red-400 font-medium hover:underline"
            >
              Ошибка сохранения — скачать копию
            </button>
          ) : (
            <button
              type="button"
              title="Автосохранение включено (Ctrl+S — сохранить принудительно)"
              onClick={onSaveNow}
              className="hidden sm:inline text-slate-500 dark:text-slate-400 hover:text-[#2563EB] dark:hover:text-[#60A5FA]"
            >
              {saveStatus === 'saving'
                ? 'Сохранение...'
                : lastSavedAt
                  ? `Сохранено в ${new Date(lastSavedAt).toLocaleTimeString('ru-RU', {
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}`
                  : 'Автосохранение активно'}
            </button>
          )}
          <span className="hidden lg:inline h-3 w-px bg-[#E2E5EA] dark:bg-slate-800" />
          <button
            type="button"
            onClick={onOpenFolderHub}
            title="Настроить локальную рабочую папку и точки восстановления"
            className={`hidden lg:inline-flex items-center gap-1 hover:underline truncate max-w-[180px] ${
              folderConnected
                ? 'text-[#1D4ED8] dark:text-[#60A5FA] font-medium'
                : 'text-slate-500 dark:text-slate-400 hover:text-[#2563EB] dark:hover:text-[#60A5FA]'
            }`}
          >
            <FolderSync className="w-3 h-3 shrink-0" />
            <span className="truncate">
              {folderConnected && folderName ? `Папка: ${folderName}` : 'Рабочая папка'}
            </span>
          </button>
          {issues.length > 0 && (
            <>
              <span className="hidden md:inline h-3 w-px bg-[#E2E5EA] dark:bg-slate-800" />
              <button
                type="button"
                onClick={() => {
                  setRightTab('check');
                  onUpdateDocSettings({ showInspector: true });
                }}
                className="hidden md:inline text-amber-700 dark:text-amber-400 hover:underline font-medium"
              >
                Замечаний: {issues.length}
              </button>
            </>
          )}
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <span className="hidden sm:inline text-slate-500 dark:text-slate-400">
            Русский — Сценарий
          </span>

          <div className="flex items-center gap-0.5">
            <button
              type="button"
              title="Одна страница"
              aria-label="Одна страница"
              onClick={() => onUpdateDocSettings({ viewMode: 'single' })}
              className={`p-1 rounded transition-colors ${
                docSettings.viewMode === 'single'
                  ? 'bg-[#E5EEFF] dark:bg-[#1D2D4C] text-[#2563EB] dark:text-[#60A5FA]'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title="Весь документ (все страницы подряд)"
              aria-label="Весь документ"
              onClick={() => onUpdateDocSettings({ viewMode: 'all' })}
              className={`p-1 rounded transition-colors ${
                docSettings.viewMode === 'all'
                  ? 'bg-[#E5EEFF] dark:bg-[#1D2D4C] text-[#2563EB] dark:text-[#60A5FA]'
                  : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Files className="w-3.5 h-3.5" />
            </button>
          </div>

          <span className="h-3 w-px bg-[#E2E5EA] dark:bg-slate-800" />

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Уменьшить масштаб"
              onClick={() =>
                onUpdateDocSettings({ zoom: Math.max(80, docSettings.zoom - 10) })
              }
              className="p-0.5 text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              <Minus className="w-3 h-3" />
            </button>
            <button
              type="button"
              title="Сбросить масштаб на 100%"
              onClick={() => onUpdateDocSettings({ zoom: 100 })}
              className="font-mono tabular-nums text-slate-700 dark:text-slate-300 hover:text-[#2563EB] dark:hover:text-[#60A5FA] whitespace-nowrap"
            >
              Масштаб {docSettings.zoom}%
            </button>
            <button
              type="button"
              aria-label="Увеличить масштаб"
              onClick={() =>
                onUpdateDocSettings({ zoom: Math.min(125, docSettings.zoom + 10) })
              }
              className="p-0.5 text-slate-500 hover:text-slate-900 dark:hover:text-white"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
