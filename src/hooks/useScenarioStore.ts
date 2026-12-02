import { useCallback, useEffect, useRef, useState } from 'react';
import { createBlankProject, createId, createSampleProject } from '../data/sampleProject';
import {
  BlockType,
  Character,
  Choice,
  GameVariable,
  Project,
  Scene,
  ScriptBlock,
} from '../types/scenario';
import {
  loadWorkspaceFromVault,
  saveWorkspaceToVault,
  WorkspaceBackupPayload,
} from '../utils/workspaceFolder';

const STORAGE_KEY = 'scenarium_workspace_v1';
const BACKUP_STORAGE_KEY = 'scenarium_workspace_backup_v1';
const THEME_KEY = 'scenarium_theme_v1';

export type AutoSaveStatus = 'saved' | 'saving' | 'error';

type PersistedWorkspace = WorkspaceBackupPayload;

function parseWorkspacePayload(raw: string | null): PersistedWorkspace | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as PersistedWorkspace;
    if (Array.isArray(parsed.projects) && parsed.projects.length > 0) {
      const validActive = parsed.projects.some((p) => p.id === parsed.activeProjectId)
        ? parsed.activeProjectId
        : parsed.projects[0].id;
      return {
        projects: parsed.projects,
        activeProjectId: validActive,
        selectedSceneByProject:
          parsed.selectedSceneByProject && typeof parsed.selectedSceneByProject === 'object'
            ? parsed.selectedSceneByProject
            : {},
      };
    }
  } catch {
    return null;
  }
  return null;
}

function loadInitialWorkspace(): PersistedWorkspace {
  try {
    const primary = parseWorkspacePayload(localStorage.getItem(STORAGE_KEY));
    if (primary) return primary;

    const backup = parseWorkspacePayload(localStorage.getItem(BACKUP_STORAGE_KEY));
    if (backup) return backup;
  } catch {
    // Fallback to starter sample project if storage is unavailable
  }
  const sample = createSampleProject();
  return {
    projects: [sample],
    activeProjectId: sample.id,
    selectedSceneByProject: { [sample.id]: sample.scenes[0]?.id ?? '' },
  };
}

function writeWorkspaceToStorage(data: PersistedWorkspace): { ok: boolean; error?: string } {
  try {
    const serialized = JSON.stringify(data);
    localStorage.setItem(STORAGE_KEY, serialized);
    try {
      localStorage.setItem(BACKUP_STORAGE_KEY, serialized);
    } catch {
      // Primary succeeded; ignore secondary backup quota error
    }
    return { ok: true };
  } catch (err) {
    const message =
      err instanceof DOMException && err.name === 'QuotaExceededError'
        ? 'Недостаточно места в локальном хранилище браузера.'
        : 'Не удалось сохранить изменения в локальное хранилище.';
    return { ok: false, error: message };
  }
}

export function useScenarioStore() {
  const [workspace, setWorkspace] = useState<PersistedWorkspace>(loadInitialWorkspace);
  const [saveStatus, setSaveStatus] = useState<AutoSaveStatus>('saved');
  const [lastSavedAt, setLastSavedAt] = useState<number | null>(() => Date.now());
  const [saveError, setSaveError] = useState<string | null>(null);
  const latestWorkspaceRef = useRef<PersistedWorkspace>(workspace);
  const isFirstRenderRef = useRef(true);

  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
    } catch {
      // ignore
    }
    return false;
  });

  // Hydrate from IndexedDB vault on mount if it has a newer or recovered copy (e.g. when localStorage was cleared or hit 5MB limit)
  useEffect(() => {
    let active = true;
    (async () => {
      const vault = await loadWorkspaceFromVault();
      if (!active || !vault) return;
      const current = latestWorkspaceRef.current;
      const currentMaxUpdated = Math.max(0, ...current.projects.map((p) => p.updatedAt || 0));
      const vaultMaxUpdated = Math.max(0, ...vault.payload.projects.map((p) => p.updatedAt || 0));
      const isOnlyStarterDemo =
        current.projects.length === 1 &&
        current.projects[0].id === 'proj_lighthouse_demo' &&
        !localStorage.getItem(STORAGE_KEY);

      if (isOnlyStarterDemo || vaultMaxUpdated > currentMaxUpdated) {
        setWorkspace(vault.payload);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  // Auto-save whenever the workspace store changes (localStorage + IndexedDB large-capacity vault)
  useEffect(() => {
    latestWorkspaceRef.current = workspace;
    const result = writeWorkspaceToStorage(workspace);
    void saveWorkspaceToVault(workspace).then((vaultOk) => {
      if (!result.ok && vaultOk) {
        // Large images exceeded 5MB localStorage limit, but IndexedDB vault succeeded safely
        setSaveStatus('saved');
        setSaveError(null);
        setLastSavedAt(Date.now());
      }
    });
    if (result.ok) {
      setSaveStatus('saved');
      setSaveError(null);
      setLastSavedAt(Date.now());
    } else {
      setSaveStatus('error');
      setSaveError(result.error ?? 'Ошибка автосохранения');
    }
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
    }
  }, [workspace]);

  // Guarantee flush on page unload / tab hide and synchronize across browser tabs
  useEffect(() => {
    const flushImmediately = () => {
      writeWorkspaceToStorage(latestWorkspaceRef.current);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushImmediately();
      }
    };

    const handleStorageEvent = (event: StorageEvent) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      const incoming = parseWorkspacePayload(event.newValue);
      if (incoming) {
        setWorkspace(incoming);
        setSaveStatus('saved');
        setLastSavedAt(Date.now());
      }
    };

    window.addEventListener('beforeunload', flushImmediately);
    window.addEventListener('pagehide', flushImmediately);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('storage', handleStorageEvent);

    return () => {
      window.removeEventListener('beforeunload', flushImmediately);
      window.removeEventListener('pagehide', flushImmediately);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('storage', handleStorageEvent);
    };
  }, []);

  const saveNow = useCallback(() => {
    setSaveStatus('saving');
    const result = writeWorkspaceToStorage(latestWorkspaceRef.current);
    if (result.ok) {
      setSaveStatus('saved');
      setSaveError(null);
      setLastSavedAt(Date.now());
    } else {
      setSaveStatus('error');
      setSaveError(result.error ?? 'Ошибка сохранения');
    }
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_KEY, darkMode ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [darkMode]);

  const activeProject =
    workspace.projects.find((p) => p.id === workspace.activeProjectId) ?? workspace.projects[0];

  const savedSelectedSceneId =
    workspace.selectedSceneByProject?.[activeProject.id] ?? null;

  const setSelectedSceneForActiveProject = useCallback((sceneId: string | null) => {
    if (!sceneId) return;
    setWorkspace((prev) => {
      if (prev.selectedSceneByProject?.[prev.activeProjectId] === sceneId) {
        return prev;
      }
      return {
        ...prev,
        selectedSceneByProject: {
          ...(prev.selectedSceneByProject ?? {}),
          [prev.activeProjectId]: sceneId,
        },
      };
    });
  }, []);

  const updateActiveProject = useCallback((updater: (project: Project) => Project) => {
    setWorkspace((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === prev.activeProjectId ? { ...updater(p), updatedAt: Date.now() } : p
      ),
    }));
  }, []);

  const selectProject = useCallback((projectId: string) => {
    setWorkspace((prev) => ({ ...prev, activeProjectId: projectId }));
  }, []);

  const createProject = useCallback((title: string, genre: string, logline?: string) => {
    const base = createBlankProject(title, genre);
    const next: Project = logline?.trim() ? { ...base, logline: logline.trim() } : base;
    setWorkspace((prev) => ({
      ...prev,
      projects: [next, ...prev.projects],
      activeProjectId: next.id,
    }));
    return next;
  }, []);

  const duplicateProject = useCallback((projectId: string): Project | null => {
    const source = latestWorkspaceRef.current.projects.find((p) => p.id === projectId);
    if (!source) return null;
    const now = Date.now();
    const cloned: Project = {
      ...JSON.parse(JSON.stringify(source)),
      id: createId('proj'),
      title: `${source.title} (копия)`,
      createdAt: now,
      updatedAt: now,
    };
    setWorkspace((prev) => ({
      ...prev,
      projects: [cloned, ...prev.projects],
      activeProjectId: cloned.id,
    }));
    return cloned;
  }, []);

  const deleteProject = useCallback((projectId: string) => {
    setWorkspace((prev) => {
      const remaining = prev.projects.filter((p) => p.id !== projectId);
      if (remaining.length === 0) {
        const fresh = createBlankProject('Мой игровой сценарий');
        return { ...prev, projects: [fresh], activeProjectId: fresh.id };
      }
      const nextActive =
        prev.activeProjectId === projectId ? remaining[0].id : prev.activeProjectId;
      return { ...prev, projects: remaining, activeProjectId: nextActive };
    });
  }, []);

  const updateProjectMeta = useCallback(
    (patch: Partial<Pick<Project, 'title' | 'genre' | 'logline'>>) => {
      updateActiveProject((p) => ({ ...p, ...patch }));
    },
    [updateActiveProject]
  );

  const importProjectFromJSON = useCallback(
    (
      jsonText: string,
      mode: 'copy' | 'upsert' = 'copy'
    ): { ok: boolean; error?: string; project?: Project } => {
      try {
        const parsed = JSON.parse(jsonText);
        const candidate: Project = parsed?.project ?? parsed;
        if (
          !candidate ||
          typeof candidate.title !== 'string' ||
          !Array.isArray(candidate.scenes) ||
          !Array.isArray(candidate.characters) ||
          !Array.isArray(candidate.variables)
        ) {
          return { ok: false, error: 'Файл не соответствует формату проекта Сценариум.' };
        }

        if (mode === 'upsert' && candidate.id) {
          const updated: Project = {
            ...candidate,
            updatedAt: candidate.updatedAt || Date.now(),
          };
          setWorkspace((prev) => {
            const exists = prev.projects.some((p) => p.id === updated.id);
            return {
              ...prev,
              projects: exists
                ? prev.projects.map((p) => (p.id === updated.id ? updated : p))
                : [updated, ...prev.projects],
              activeProjectId: updated.id,
            };
          });
          return { ok: true, project: updated };
        }

        const imported: Project = {
          ...candidate,
          id: createId('proj'),
          updatedAt: Date.now(),
        };
        setWorkspace((prev) => ({
          ...prev,
          projects: [imported, ...prev.projects],
          activeProjectId: imported.id,
        }));
        return { ok: true, project: imported };
      } catch {
        return {
          ok: false,
          error: 'Не удалось разобрать JSON-файл. Проверьте целостность файла.',
        };
      }
    },
    []
  );

  const replaceWorkspace = useCallback((payload: WorkspaceBackupPayload) => {
    if (!payload || !Array.isArray(payload.projects) || payload.projects.length === 0) return;
    const validActive = payload.projects.some((p) => p.id === payload.activeProjectId)
      ? payload.activeProjectId
      : payload.projects[0].id;
    setWorkspace({
      projects: payload.projects,
      activeProjectId: validActive,
      selectedSceneByProject: payload.selectedSceneByProject ?? {},
    });
  }, []);

  // --- Scene CRUD ---
  const addScene = useCallback(
    (options?: { title?: string; act?: string; position?: { x: number; y: number } }): Scene => {
      const existingCount = activeProject.scenes.length;
      const newScene: Scene = {
        id: createId('scene'),
        title: options?.title?.trim() || `Новая сцена ${existingCount + 1}`,
        act: options?.act || activeProject.scenes[activeProject.scenes.length - 1]?.act || 'Акт I',
        location: 'Новая локация',
        timeOfDay: 'День',
        role: existingCount === 0 ? 'start' : 'scene',
        summary: '',
        blocks: [
          {
            id: createId('blk'),
            type: 'narration',
            text: '',
          },
        ],
        choices: [],
        position: options?.position ?? {
          x: 120 + (existingCount % 4) * 320,
          y: 120 + Math.floor(existingCount / 4) * 230,
        },
        updatedAt: Date.now(),
      };
      updateActiveProject((p) => ({
        ...p,
        scenes: [...p.scenes, newScene],
      }));
      return newScene;
    },
    [activeProject.scenes, updateActiveProject]
  );

  const updateScene = useCallback(
    (sceneId: string, patch: Partial<Scene>) => {
      updateActiveProject((p) => ({
        ...p,
        scenes: p.scenes.map((s) => {
          if (s.id === sceneId) {
            return { ...s, ...patch, updatedAt: Date.now() };
          }
          // If another scene became 'start', demote old start scene
          if (patch.role === 'start' && s.role === 'start') {
            return { ...s, role: 'scene' };
          }
          return s;
        }),
      }));
    },
    [updateActiveProject]
  );

  const deleteScene = useCallback(
    (sceneId: string) => {
      updateActiveProject((p) => {
        const remaining = p.scenes
          .filter((s) => s.id !== sceneId)
          .map((s) => ({
            ...s,
            choices: s.choices.map((ch) =>
              ch.targetSceneId === sceneId ? { ...ch, targetSceneId: null } : ch
            ),
          }));
        return { ...p, scenes: remaining };
      });
    },
    [updateActiveProject]
  );

  const autoLayoutScenes = useCallback(() => {
    updateActiveProject((p) => {
      if (p.scenes.length === 0) return p;
      const start = p.scenes.find((s) => s.role === 'start') ?? p.scenes[0];
      const depthMap = new Map<string, number>();
      const queue: Array<{ id: string; depth: number }> = [{ id: start.id, depth: 0 }];

      while (queue.length > 0) {
        const { id, depth } = queue.shift()!;
        if (depthMap.has(id)) continue;
        depthMap.set(id, depth);
        const sc = p.scenes.find((s) => s.id === id);
        if (!sc) continue;
        for (const ch of sc.choices) {
          if (ch.targetSceneId && !depthMap.has(ch.targetSceneId)) {
            queue.push({ id: ch.targetSceneId, depth: depth + 1 });
          }
        }
      }

      const maxDepth = Math.max(0, ...Array.from(depthMap.values()));
      for (const sc of p.scenes) {
        if (!depthMap.has(sc.id)) {
          depthMap.set(sc.id, maxDepth + 1);
        }
      }

      const columns = new Map<number, Scene[]>();
      for (const sc of p.scenes) {
        const col = depthMap.get(sc.id) ?? 0;
        const list = columns.get(col) ?? [];
        list.push(sc);
        columns.set(col, list);
      }

      const positioned = new Map<string, { x: number; y: number }>();
      for (const [col, list] of columns.entries()) {
        const totalHeight = list.length * 220;
        const startY = Math.max(70, 290 - totalHeight / 2);
        list.forEach((sc, idx) => {
          positioned.set(sc.id, {
            x: 80 + col * 340,
            y: Math.round(startY + idx * 220),
          });
        });
      }

      return {
        ...p,
        scenes: p.scenes.map((sc) => ({
          ...sc,
          position: positioned.get(sc.id) ?? sc.position,
        })),
      };
    });
  }, [updateActiveProject]);

  // --- Script Block CRUD ---
  const addBlock = useCallback(
    (
      sceneId: string,
      type: BlockType,
      afterBlockId?: string,
      initialPatch?: Partial<ScriptBlock>
    ) => {
      updateActiveProject((p) => {
        const defaultCharId = p.characters[0]?.id;
        const defaultVarId = p.variables[0]?.id;
        const newBlock: ScriptBlock = {
          id: createId('blk'),
          type,
          text: '',
          ...(type === 'dialogue' ? { characterId: defaultCharId, tone: '' } : {}),
          ...(type === 'image' ? { imageWidth: 85 } : {}),
          ...(type === 'effect' && defaultVarId
            ? {
                effect: {
                  id: createId('eff'),
                  variableId: defaultVarId,
                  operator: 'set',
                  value: String(p.variables[0].initialValue),
                },
              }
            : {}),
          ...initialPatch,
        };

        return {
          ...p,
          scenes: p.scenes.map((s) => {
            if (s.id !== sceneId) return s;
            const blocks = [...s.blocks];
            if (afterBlockId) {
              const idx = blocks.findIndex((b) => b.id === afterBlockId);
              if (idx >= 0) {
                blocks.splice(idx + 1, 0, newBlock);
                return { ...s, blocks, updatedAt: Date.now() };
              }
            }
            blocks.push(newBlock);
            return { ...s, blocks, updatedAt: Date.now() };
          }),
        };
      });
    },
    [updateActiveProject]
  );

  const updateBlock = useCallback(
    (sceneId: string, blockId: string, patch: Partial<ScriptBlock>) => {
      updateActiveProject((p) => ({
        ...p,
        scenes: p.scenes.map((s) =>
          s.id === sceneId
            ? {
                ...s,
                blocks: s.blocks.map((b) => (b.id === blockId ? { ...b, ...patch } : b)),
                updatedAt: Date.now(),
              }
            : s
        ),
      }));
    },
    [updateActiveProject]
  );

  const deleteBlock = useCallback(
    (sceneId: string, blockId: string) => {
      updateActiveProject((p) => ({
        ...p,
        scenes: p.scenes.map((s) =>
          s.id === sceneId
            ? {
                ...s,
                blocks: s.blocks.filter((b) => b.id !== blockId),
                updatedAt: Date.now(),
              }
            : s
        ),
      }));
    },
    [updateActiveProject]
  );

  const moveBlock = useCallback(
    (sceneId: string, blockId: string, direction: 'up' | 'down') => {
      updateActiveProject((p) => ({
        ...p,
        scenes: p.scenes.map((s) => {
          if (s.id !== sceneId) return s;
          const idx = s.blocks.findIndex((b) => b.id === blockId);
          if (idx < 0) return s;
          const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
          if (targetIdx < 0 || targetIdx >= s.blocks.length) return s;
          const next = [...s.blocks];
          [next[idx], next[targetIdx]] = [next[targetIdx], next[idx]];
          return { ...s, blocks: next, updatedAt: Date.now() };
        }),
      }));
    },
    [updateActiveProject]
  );

  // --- Choice CRUD ---
  const addChoice = useCallback(
    (sceneId: string, initial?: Partial<Choice>) => {
      const choice: Choice = {
        id: createId('ch'),
        text: initial?.text ?? 'Новый вариант ответа',
        targetSceneId: initial?.targetSceneId ?? null,
        isAutoContinue: initial?.isAutoContinue ?? false,
        conditions: initial?.conditions ?? [],
        effects: initial?.effects ?? [],
        lockedBehavior: initial?.lockedBehavior ?? 'hide',
        lockedHint: initial?.lockedHint ?? '',
      };
      updateActiveProject((p) => ({
        ...p,
        scenes: p.scenes.map((s) =>
          s.id === sceneId ? { ...s, choices: [...s.choices, choice], updatedAt: Date.now() } : s
        ),
      }));
    },
    [updateActiveProject]
  );

  const updateChoice = useCallback(
    (sceneId: string, choiceId: string, patch: Partial<Choice>) => {
      updateActiveProject((p) => ({
        ...p,
        scenes: p.scenes.map((s) =>
          s.id === sceneId
            ? {
                ...s,
                choices: s.choices.map((c) => (c.id === choiceId ? { ...c, ...patch } : c)),
                updatedAt: Date.now(),
              }
            : s
        ),
      }));
    },
    [updateActiveProject]
  );

  const deleteChoice = useCallback(
    (sceneId: string, choiceId: string) => {
      updateActiveProject((p) => ({
        ...p,
        scenes: p.scenes.map((s) =>
          s.id === sceneId
            ? {
                ...s,
                choices: s.choices.filter((c) => c.id !== choiceId),
                updatedAt: Date.now(),
              }
            : s
        ),
      }));
    },
    [updateActiveProject]
  );

  // --- Character CRUD ---
  const addCharacter = useCallback(
    (character: Omit<Character, 'id'>): Character => {
      const created: Character = { ...character, id: createId('char') };
      updateActiveProject((p) => ({ ...p, characters: [...p.characters, created] }));
      return created;
    },
    [updateActiveProject]
  );

  const updateCharacter = useCallback(
    (charId: string, patch: Partial<Character>) => {
      updateActiveProject((p) => ({
        ...p,
        characters: p.characters.map((c) => (c.id === charId ? { ...c, ...patch } : c)),
      }));
    },
    [updateActiveProject]
  );

  const deleteCharacter = useCallback(
    (charId: string) => {
      updateActiveProject((p) => ({
        ...p,
        characters: p.characters.filter((c) => c.id !== charId),
        scenes: p.scenes.map((s) => ({
          ...s,
          blocks: s.blocks.map((b) =>
            b.characterId === charId ? { ...b, characterId: undefined } : b
          ),
        })),
      }));
    },
    [updateActiveProject]
  );

  // --- Variable CRUD ---
  const addVariable = useCallback(
    (variable: Omit<GameVariable, 'id'>): GameVariable => {
      const created: GameVariable = { ...variable, id: createId('var') };
      updateActiveProject((p) => ({ ...p, variables: [...p.variables, created] }));
      return created;
    },
    [updateActiveProject]
  );

  const updateVariable = useCallback(
    (varId: string, patch: Partial<GameVariable>) => {
      updateActiveProject((p) => ({
        ...p,
        variables: p.variables.map((v) => (v.id === varId ? { ...v, ...patch } : v)),
      }));
    },
    [updateActiveProject]
  );

  const deleteVariable = useCallback(
    (varId: string) => {
      updateActiveProject((p) => ({
        ...p,
        variables: p.variables.filter((v) => v.id !== varId),
        scenes: p.scenes.map((s) => ({
          ...s,
          blocks: s.blocks.map((b) =>
            b.effect?.variableId === varId ? { ...b, effect: undefined } : b
          ),
          choices: s.choices.map((ch) => ({
            ...ch,
            conditions: ch.conditions.filter((c) => c.variableId !== varId),
            effects: ch.effects.filter((e) => e.variableId !== varId),
          })),
        })),
      }));
    },
    [updateActiveProject]
  );

  return {
    workspace,
    projects: workspace.projects,
    activeProject,
    savedSelectedSceneId,
    setSelectedSceneForActiveProject,
    saveStatus,
    lastSavedAt,
    saveError,
    saveNow,
    darkMode,
    setDarkMode,
    selectProject,
    createProject,
    duplicateProject,
    deleteProject,
    updateProjectMeta,
    importProjectFromJSON,
    replaceWorkspace,
    addScene,
    updateScene,
    deleteScene,
    autoLayoutScenes,
    addBlock,
    updateBlock,
    deleteBlock,
    moveBlock,
    addChoice,
    updateChoice,
    deleteChoice,
    addCharacter,
    updateCharacter,
    deleteCharacter,
    addVariable,
    updateVariable,
    deleteVariable,
  };
}
