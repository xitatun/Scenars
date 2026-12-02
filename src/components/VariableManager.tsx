import { useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { GameVariable, Project, VariableType } from '../types/scenario';

interface VariableManagerProps {
  project: Project;
  onAddVariable: (variable: Omit<GameVariable, 'id'>) => GameVariable;
  onUpdateVariable: (varId: string, patch: Partial<GameVariable>) => void;
  onDeleteVariable: (varId: string) => void;
}

const TYPE_LABELS: Record<VariableType, string> = {
  boolean: 'Флаг (Да / Нет)',
  number: 'Число',
  string: 'Текст',
};

export function VariableManager({
  project,
  onAddVariable,
  onUpdateVariable,
  onDeleteVariable,
}: VariableManagerProps) {
  const [label, setLabel] = useState('');
  const [key, setKey] = useState('');
  const [type, setType] = useState<VariableType>('boolean');
  const [initialRaw, setInitialRaw] = useState('false');
  const [description, setDescription] = useState('');

  const usageCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const v of project.variables) counts.set(v.id, 0);

    for (const sc of project.scenes) {
      for (const blk of sc.blocks) {
        if (blk.type === 'effect' && blk.effect && counts.has(blk.effect.variableId)) {
          counts.set(blk.effect.variableId, (counts.get(blk.effect.variableId) ?? 0) + 1);
        }
      }
      for (const ch of sc.choices) {
        for (const cond of ch.conditions) {
          if (counts.has(cond.variableId)) {
            counts.set(cond.variableId, (counts.get(cond.variableId) ?? 0) + 1);
          }
        }
        for (const eff of ch.effects) {
          if (counts.has(eff.variableId)) {
            counts.set(eff.variableId, (counts.get(eff.variableId) ?? 0) + 1);
          }
        }
      }
    }
    return counts;
  }, [project.scenes, project.variables]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    const sanitizedKey =
      key.trim().replace(/[^a-zA-Z0-9_]/g, '_') ||
      `var_${project.variables.length + 1}`;
    const initialValue =
      type === 'boolean'
        ? initialRaw === 'true'
        : type === 'number'
          ? Number(initialRaw) || 0
          : initialRaw;

    onAddVariable({
      key: sanitizedKey,
      label: label.trim(),
      type,
      initialValue,
      description: description.trim(),
    });
    setLabel('');
    setKey('');
    setDescription('');
    setInitialRaw(type === 'boolean' ? 'false' : type === 'number' ? '0' : '');
  };

  return (
    <div className="flex-1 overflow-y-auto bg-white dark:bg-[#131720] px-6 md:px-12 py-8">
      <div className="max-w-5xl mx-auto space-y-8">
        <div className="flex flex-wrap items-end justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="font-serif text-3xl font-semibold tracking-tight text-slate-950 dark:text-white">
              Переменные и состояние мира
            </h2>
            <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
              Флаги предметов, отношения с персонажами и счётчики, которые управляют ветвлениями в сценарии и плейтесте.
            </p>
          </div>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {project.variables.length} переменных
          </span>
        </div>

        {/* New Variable Form */}
        <form
          onSubmit={handleAdd}
          className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8F9FB] dark:bg-[#0F131B] space-y-4"
        >
          <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
            Новая переменная
          </div>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-3">
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                Название
              </label>
              <input
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="Напр. Ключ от архива"
                required
                className="w-full px-3 py-1.5 text-sm rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161B26] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                Ключ (для кода и экспорта)
              </label>
              <input
                type="text"
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder="has_archive_key"
                className="w-full px-3 py-1.5 text-sm font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161B26] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                Тип
              </label>
              <select
                value={type}
                onChange={(e) => {
                  const next = e.target.value as VariableType;
                  setType(next);
                  setInitialRaw(next === 'boolean' ? 'false' : next === 'number' ? '0' : '');
                }}
                className="w-full px-2.5 py-1.5 text-sm rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161B26] text-slate-900 dark:text-slate-100"
              >
                <option value="boolean">Флаг</option>
                <option value="number">Число</option>
                <option value="string">Текст</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs text-slate-500 dark:text-slate-400 mb-1">
                Начальное
              </label>
              {type === 'boolean' ? (
                <select
                  value={initialRaw}
                  onChange={(e) => setInitialRaw(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-sm rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161B26] text-slate-900 dark:text-slate-100"
                >
                  <option value="false">Нет</option>
                  <option value="true">Да</option>
                </select>
              ) : (
                <input
                  type={type === 'number' ? 'number' : 'text'}
                  value={initialRaw}
                  onChange={(e) => setInitialRaw(e.target.value)}
                  className="w-full px-3 py-1.5 text-sm font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161B26] text-slate-900 dark:text-slate-100"
                />
              )}
            </div>

            <div className="md:col-span-2 flex items-end">
              <button
                type="submit"
                className="w-full flex items-center justify-center gap-1.5 px-3 py-1.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-md transition-colors whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                Добавить
              </button>
            </div>
          </div>

          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Пояснение (необязательно): на что влияет эта переменная..."
            className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#161B26] text-slate-700 dark:text-slate-200 focus:outline-none focus:border-blue-600"
          />
        </form>

        {/* Variables Table */}
        {project.variables.length === 0 ? (
          <div className="py-12 px-6 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-sm text-slate-500 dark:text-slate-400">
            Переменных пока нет. Добавьте первый флаг или счётчик выше, чтобы использовать условия в диалогах.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-[#F8F9FB] dark:bg-[#0F131B] text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Название и описание</th>
                  <th className="py-3 px-4">Ключ</th>
                  <th className="py-3 px-4">Тип</th>
                  <th className="py-3 px-4">Старт</th>
                  <th className="py-3 px-4 text-right">Связей</th>
                  <th className="py-3 px-4 w-12" />
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                {project.variables.map((v) => {
                  const used = usageCounts.get(v.id) ?? 0;
                  return (
                    <tr
                      key={v.id}
                      className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30 transition-colors"
                    >
                      <td className="py-3 px-4 min-w-[220px]">
                        <input
                          type="text"
                          value={v.label}
                          onChange={(e) =>
                            onUpdateVariable(v.id, { label: e.target.value })
                          }
                          className="w-full font-medium text-slate-900 dark:text-slate-100 bg-transparent focus:outline-none focus:text-[#1D4ED8]"
                        />
                        <input
                          type="text"
                          value={v.description}
                          onChange={(e) =>
                            onUpdateVariable(v.id, { description: e.target.value })
                          }
                          placeholder="Добавить описание..."
                          className="w-full mt-0.5 text-xs text-slate-500 dark:text-slate-400 bg-transparent focus:outline-none"
                        />
                      </td>
                      <td className="py-3 px-4">
                        <input
                          type="text"
                          value={v.key}
                          onChange={(e) =>
                            onUpdateVariable(v.id, {
                              key: e.target.value.replace(/[^a-zA-Z0-9_]/g, '_'),
                            })
                          }
                          className="w-36 font-mono text-xs text-slate-700 dark:text-slate-300 bg-transparent focus:outline-none"
                        />
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-400 whitespace-nowrap">
                        {TYPE_LABELS[v.type]}
                      </td>
                      <td className="py-3 px-4">
                        {v.type === 'boolean' ? (
                          <select
                            value={String(Boolean(v.initialValue))}
                            onChange={(e) =>
                              onUpdateVariable(v.id, {
                                initialValue: e.target.value === 'true',
                              })
                            }
                            className="px-2 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1117]"
                          >
                            <option value="false">Нет</option>
                            <option value="true">Да</option>
                          </select>
                        ) : (
                          <input
                            type={v.type === 'number' ? 'number' : 'text'}
                            value={String(v.initialValue)}
                            onChange={(e) =>
                              onUpdateVariable(v.id, {
                                initialValue:
                                  v.type === 'number'
                                    ? Number(e.target.value) || 0
                                    : e.target.value,
                              })
                            }
                            className="w-24 px-2 py-1 text-xs font-mono tabular-nums rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1117]"
                          />
                        )}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                        {used}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => onDeleteVariable(v.id)}
                          aria-label={`Удалить переменную ${v.label}`}
                          className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
