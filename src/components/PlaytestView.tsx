import { useEffect, useMemo, useState } from 'react';
import { Lock, Pencil, RotateCcw, Undo2 } from 'lucide-react';
import { Choice, Project } from '../types/scenario';
import {
  applyEffect,
  buildInitialRuntimeState,
  evaluateCondition,
  formatConditionReadable,
  formatEffectReadable,
  RuntimeState,
} from '../utils/exporters';

interface PlaytestViewProps {
  project: Project;
  initialSceneId?: string | null;
  onEditScene: (sceneId: string) => void;
}

interface HistorySnapshot {
  sceneId: string;
  state: RuntimeState;
  choiceLabel?: string;
}

export function PlaytestView({
  project,
  initialSceneId,
  onEditScene,
}: PlaytestViewProps) {
  const startScene = useMemo(() => {
    if (initialSceneId) {
      const explicit = project.scenes.find((s) => s.id === initialSceneId);
      if (explicit) return explicit;
    }
    return project.scenes.find((s) => s.role === 'start') ?? project.scenes[0] ?? null;
  }, [project.scenes, initialSceneId]);

  const computeSceneEntryState = (sceneId: string, baseState: RuntimeState): RuntimeState => {
    const sc = project.scenes.find((s) => s.id === sceneId);
    if (!sc) return baseState;
    let next = { ...baseState };
    for (const blk of sc.blocks) {
      if (blk.type === 'effect' && blk.effect) {
        next = applyEffect(blk.effect, next, project.variables);
      }
    }
    return next;
  };

  const [currentSceneId, setCurrentSceneId] = useState<string | null>(
    startScene?.id ?? null
  );
  const [runtimeState, setRuntimeState] = useState<RuntimeState>(() => {
    const base = buildInitialRuntimeState(project.variables);
    return startScene ? computeSceneEntryState(startScene.id, base) : base;
  });
  const [history, setHistory] = useState<HistorySnapshot[]>([]);

  useEffect(() => {
    const target =
      (initialSceneId && project.scenes.find((s) => s.id === initialSceneId)) ||
      project.scenes.find((s) => s.role === 'start') ||
      project.scenes[0] ||
      null;
    const base = buildInitialRuntimeState(project.variables);
    setCurrentSceneId(target?.id ?? null);
    setRuntimeState(target ? computeSceneEntryState(target.id, base) : base);
    setHistory([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [project.id, initialSceneId]);

  const currentScene =
    project.scenes.find((s) => s.id === currentSceneId) ?? startScene ?? null;

  const handleRestart = (sceneId?: string) => {
    const target =
      (sceneId && project.scenes.find((s) => s.id === sceneId)) ||
      project.scenes.find((s) => s.role === 'start') ||
      project.scenes[0] ||
      null;
    const base = buildInitialRuntimeState(project.variables);
    setCurrentSceneId(target?.id ?? null);
    setRuntimeState(target ? computeSceneEntryState(target.id, base) : base);
    setHistory([]);
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const previous = history[history.length - 1];
    setHistory((prev) => prev.slice(0, -1));
    setCurrentSceneId(previous.sceneId);
    setRuntimeState(previous.state);
  };

  const handleChoose = (choice: Choice) => {
    if (!currentScene || !choice.targetSceneId) return;
    setHistory((prev) => [
      ...prev,
      { sceneId: currentScene.id, state: runtimeState, choiceLabel: choice.text },
    ]);

    let nextState = { ...runtimeState };
    for (const eff of choice.effects) {
      nextState = applyEffect(eff, nextState, project.variables);
    }
    nextState = computeSceneEntryState(choice.targetSceneId, nextState);
    setRuntimeState(nextState);
    setCurrentSceneId(choice.targetSceneId);
  };

  if (!currentScene) {
    return (
      <div className="flex-1 flex items-center justify-center p-10 text-sm text-slate-500 dark:text-slate-400">
        Добавьте хотя бы одну сцену, чтобы запустить плейтест.
      </div>
    );
  }

  const visibleChoices = currentScene.choices
    .map((choice) => {
      const passed = choice.conditions.every((cond) =>
        evaluateCondition(cond, runtimeState, project.variables)
      );
      return { choice, passed };
    })
    .filter(({ choice, passed }) => passed || choice.lockedBehavior === 'disable');

  return (
    <div className="flex-1 flex min-w-0 h-full overflow-hidden bg-[#F7F8FA] dark:bg-[#0D1016]">
      {/* Reader Stage */}
      <div className="flex-1 overflow-y-auto px-6 md:px-12 py-10">
        <div className="max-w-2xl mx-auto">
          {/* Playtest Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-8 pb-4 border-b border-slate-200 dark:border-slate-800">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              <span>{currentScene.act}</span>
              <span aria-hidden="true"> · </span>
              <span>{currentScene.location}</span>
              {currentScene.timeOfDay && (
                <>
                  <span aria-hidden="true"> · </span>
                  <span>{currentScene.timeOfDay}</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={history.length === 0}
                onClick={handleUndo}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#161B26] border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-md disabled:opacity-40 whitespace-nowrap"
              >
                <Undo2 className="w-3.5 h-3.5" />
                Назад
              </button>
              <button
                type="button"
                onClick={() => handleRestart()}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#161B26] border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 rounded-md whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Сначала
              </button>
              <button
                type="button"
                onClick={() => onEditScene(currentScene.id)}
                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] bg-white dark:bg-[#161B26] border border-slate-200 dark:border-slate-800 hover:border-blue-500/50 rounded-md whitespace-nowrap"
              >
                <Pencil className="w-3.5 h-3.5" />
                Править
              </button>
            </div>
          </div>

          {/* Story Paper */}
          <article className="bg-white dark:bg-[#131720] rounded-xl border border-slate-200 dark:border-slate-800 p-8 md:p-10 space-y-6">
            <header className="space-y-1">
              {currentScene.role === 'ending' && (
                <div className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                  Финал ветки
                </div>
              )}
              <h2 className="font-serif text-3xl font-semibold tracking-tight text-slate-950 dark:text-white text-balance">
                {currentScene.title}
              </h2>
            </header>

            <div className="space-y-5 font-serif">
              {currentScene.blocks
                .filter((b) => b.type !== 'note')
                .map((block) => {
                  if (block.type === 'narration') {
                    return (
                      <p
                        key={block.id}
                        className="text-[17px] leading-[1.75] text-slate-800 dark:text-slate-200 whitespace-pre-wrap"
                      >
                        {block.text}
                      </p>
                    );
                  }

                  if (block.type === 'effect') {
                    return (
                      <div
                        key={block.id}
                        className="font-sans py-3 px-4 rounded-lg bg-[#F4F6FA] dark:bg-[#181E2B] space-y-1"
                      >
                        {block.text && (
                          <p className="text-sm text-slate-800 dark:text-slate-200">
                            {block.text}
                          </p>
                        )}
                        {block.effect && (
                          <div className="text-xs font-mono text-[#1D4ED8] dark:text-[#60A5FA]">
                            Изменение состояния: {formatEffectReadable(block.effect, project.variables)}
                          </div>
                        )}
                      </div>
                    );
                  }

                  if (block.type === 'image') {
                    if (!block.imageDataUrl) return null;
                    return (
                      <figure
                        key={block.id}
                        className="my-4 flex flex-col items-center gap-2"
                      >
                        <img
                          src={block.imageDataUrl}
                          alt={block.text || 'Иллюстрация сцены'}
                          referrerPolicy="no-referrer"
                          style={{ width: `${block.imageWidth ?? 85}%` }}
                          className="max-w-full h-auto max-h-[440px] object-contain rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F131B]"
                        />
                        {block.text.trim() && (
                          <figcaption className="font-sans text-xs italic text-slate-500 dark:text-slate-400 text-center">
                            {block.text}
                          </figcaption>
                        )}
                      </figure>
                    );
                  }

                  const speaker = project.characters.find((c) => c.id === block.characterId);
                  return (
                    <div key={block.id} className="space-y-1">
                      <div className="font-sans flex items-center gap-2">
                        {speaker?.avatarDataUrl && (
                          <img
                            src={speaker.avatarDataUrl}
                            alt={`Портрет ${speaker.name}`}
                            referrerPolicy="no-referrer"
                            className="w-6 h-6 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                          />
                        )}
                        <span
                          style={speaker ? { color: speaker.color } : undefined}
                          className="text-sm font-semibold text-slate-900 dark:text-slate-100"
                        >
                          {speaker?.name ?? 'Персонаж'}
                        </span>
                        {block.tone && (
                          <span className="text-xs italic text-slate-500 dark:text-slate-400">
                            ({block.tone})
                          </span>
                        )}
                      </div>
                      <p className="text-[17px] leading-[1.75] text-slate-900 dark:text-slate-100 whitespace-pre-wrap">
                        «{block.text}»
                      </p>
                    </div>
                  );
                })}
            </div>

            {/* Player Choices */}
            <div className="pt-6 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
              {currentScene.role === 'ending' || currentScene.choices.length === 0 ? (
                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <span className="text-sm text-slate-600 dark:text-slate-400">
                    {currentScene.role === 'ending'
                      ? 'Вы достигли финала этой сюжетной ветки.'
                      : 'В этой сцене пока нет исходящих переходов.'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRestart()}
                    className="px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg whitespace-nowrap"
                  >
                    Начать заново
                  </button>
                </div>
              ) : visibleChoices.length === 0 ? (
                <div className="text-sm text-amber-700 dark:text-amber-400">
                  Ни один из вариантов выбора сейчас не удовлетворяет текущим условиям переменных. Вы можете изменить значения переменных в правой панели для проверки.
                </div>
              ) : (
                visibleChoices.map(({ choice, passed }, idx) => {
                  const missingTarget = !choice.targetSceneId;
                  const disabled = !passed || missingTarget;
                  return (
                    <button
                      key={choice.id}
                      type="button"
                      disabled={disabled}
                      onClick={() => handleChoose(choice)}
                      className={`w-full text-left px-4 py-3.5 rounded-lg border transition-colors flex items-start justify-between gap-3 ${
                        disabled
                          ? 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0F131B] text-slate-400 dark:text-slate-500 cursor-not-allowed'
                          : 'border-slate-200 dark:border-slate-700 bg-[#F8F9FB] dark:bg-[#171C28] hover:border-[#1D4ED8] dark:hover:border-[#60A5FA] hover:bg-blue-50/40 dark:hover:bg-blue-950/20 text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span className="font-mono tabular-nums text-xs text-slate-400 mt-1">
                          {idx + 1}.
                        </span>
                        <div className="min-w-0">
                          <div className="text-sm font-medium leading-snug">
                            {choice.text}
                          </div>
                          {!passed && (
                            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                              {choice.lockedHint ||
                                choice.conditions
                                  .map((c) => formatConditionReadable(c, project.variables))
                                  .join(' · ')}
                            </div>
                          )}
                          {passed && missingTarget && (
                            <div className="mt-1 text-xs text-amber-600 dark:text-amber-400">
                              Целевая сцена не задана в редакторе
                            </div>
                          )}
                        </div>
                      </div>
                      {!passed && <Lock className="w-4 h-4 shrink-0 mt-0.5 text-slate-400" />}
                    </button>
                  );
                })
              )}
            </div>
          </article>
        </div>
      </div>

      {/* Right State Debugger & History */}
      <aside className="hidden lg:flex w-80 shrink-0 flex-col border-l border-slate-200 dark:border-slate-800 bg-white dark:bg-[#11151D] p-5 overflow-y-auto space-y-6">
        <div className="space-y-3">
          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
            Состояние переменных
          </div>
          {project.variables.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              В проекте нет переменных.
            </p>
          ) : (
            <div className="space-y-2.5">
              {project.variables.map((v) => {
                const val = runtimeState[v.id] ?? v.initialValue;
                return (
                  <div
                    key={v.id}
                    className="p-2.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-[#F8F9FB] dark:bg-[#161B26] flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                        {v.label}
                      </div>
                      <div className="text-[11px] font-mono text-slate-400 truncate">
                        {v.key}
                      </div>
                    </div>
                    {v.type === 'boolean' ? (
                      <button
                        type="button"
                        onClick={() =>
                          setRuntimeState((prev) => ({ ...prev, [v.id]: !Boolean(val) }))
                        }
                        className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                          val
                            ? 'bg-emerald-600/15 text-emerald-700 dark:text-emerald-400'
                            : 'bg-slate-200/70 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {val ? 'Да' : 'Нет'}
                      </button>
                    ) : (
                      <input
                        type={v.type === 'number' ? 'number' : 'text'}
                        value={String(val)}
                        onChange={(e) =>
                          setRuntimeState((prev) => ({
                            ...prev,
                            [v.id]:
                              v.type === 'number'
                                ? Number(e.target.value) || 0
                                : e.target.value,
                          }))
                        }
                        className="w-20 px-2 py-1 text-xs font-mono tabular-nums text-right rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1117]"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Jump to Scene */}
        <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <label className="block text-xs font-semibold text-slate-900 dark:text-slate-100">
            Быстрый переход к сцене
          </label>
          <select
            value={currentScene.id}
            onChange={(e) => handleRestart(e.target.value)}
            className="w-full px-2.5 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8F9FB] dark:bg-[#161B26] text-slate-800 dark:text-slate-200"
          >
            {project.scenes.map((sc) => (
              <option key={sc.id} value={sc.id}>
                {sc.title}
              </option>
            ))}
          </select>
        </div>

        {/* Walk History */}
        <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              История прохождения
            </span>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              {history.length + 1} шаг
            </span>
          </div>
          {history.length === 0 ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Вы на старте выбранной сцены.
            </p>
          ) : (
            <ol className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
              {history.map((snap, idx) => {
                const sc = project.scenes.find((s) => s.id === snap.sceneId);
                return (
                  <li key={`${snap.sceneId}_${idx}`} className="leading-snug">
                    <span className="font-mono tabular-nums text-slate-400 mr-1.5">
                      {idx + 1}.
                    </span>
                    <span className="font-medium text-slate-800 dark:text-slate-200">
                      {sc?.title ?? 'Сцена'}
                    </span>
                    {snap.choiceLabel && (
                      <div className="pl-5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        → {snap.choiceLabel}
                      </div>
                    )}
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </aside>
    </div>
  );
}
