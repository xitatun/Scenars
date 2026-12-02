import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
  FolderOpen,
  FolderPlus,
  FolderSync,
  HardDrive,
  History,
  Moon,
  RefreshCw,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  Sun,
  Trash2,
  Unlink,
  Upload,
  X,
} from 'lucide-react';
import { countProjectWords } from '../data/sampleProject';
import { AutoSaveStatus } from '../hooks/useScenarioStore';
import { FolderConnectionStatus } from '../hooks/useWorkspaceFolder';
import { DocumentSettings, Project } from '../types/scenario';
import { FolderProjectFile, RestoreSnapshot } from '../utils/workspaceFolder';

export type HubSection = 'projects' | 'folder' | 'current' | 'settings';

export interface WorkspaceFolderViewProps {
  supportsNativePicker: boolean;
  folderName: string | null;
  status: FolderConnectionStatus;
  autoSync: boolean;
  onSetAutoSync: (enabled: boolean) => void;
  lastSyncedAt: number | null;
  folderFiles: FolderProjectFile[];
  isFallbackFolder: boolean;
  folderNotice: string | null;
  folderError: string | null;
  snapshots: RestoreSnapshot[];
  onChooseWorkingFolder: () => Promise<unknown>;
  onReconnectFolderPermission: () => Promise<void>;
  onDisconnectWorkingFolder: () => Promise<void>;
  onSyncFolderNow: () => Promise<boolean>;
  onOpenFileFromWorkingFolder: (file: FolderProjectFile) => Promise<{ ok: boolean }>;
  onLoadFilesFromFallbackFolder: (files: FileList) => Promise<void>;
  onCreateManualSnapshot: () => Promise<void>;
  onRestoreFromSnapshot: (snapshot: RestoreSnapshot) => Promise<void>;
  onRemoveSnapshot: (id: string) => Promise<void>;
  onSaveActiveProjectToDisk: () => void;
}

interface WorkspaceHubModalProps {
  initialSection?: HubSection;
  projects: Project[];
  activeProject: Project;
  docSettings: DocumentSettings;
  darkMode: boolean;
  saveStatus: AutoSaveStatus;
  lastSavedAt: number | null;
  saveError: string | null;
  folder: WorkspaceFolderViewProps;
  onClose: () => void;
  onSelectProject: (projectId: string) => void;
  onCreateProject: (title: string, genre: string, logline?: string) => void;
  onDuplicateProject: (projectId: string) => void;
  onDeleteProject: (projectId: string) => void;
  onUpdateProjectMeta: (patch: Partial<Pick<Project, 'title' | 'genre' | 'logline'>>) => void;
  onImportProject: (jsonText: string) => { ok: boolean; error?: string };
  onOpenExport: () => void;
  onSaveNow: () => void;
  onToggleDarkMode: (dark: boolean) => void;
  onUpdateDocSettings: (patch: Partial<DocumentSettings>) => void;
  onResetDocSettings: () => void;
}

const GENRE_OPTIONS = [
  'Детективный квест',
  'Визуальная новелла',
  'Ролевая игра (RPG)',
  'Интерактивная история',
  'Приключение',
  'Научная фантастика',
  'Хоррор',
];

function formatUpdatedDate(ts: number): string {
  try {
    return new Date(ts).toLocaleString('ru-RU', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} КБ`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`;
}

export function WorkspaceHubModal({
  initialSection = 'projects',
  projects,
  activeProject,
  docSettings,
  darkMode,
  saveStatus,
  lastSavedAt,
  saveError,
  folder,
  onClose,
  onSelectProject,
  onCreateProject,
  onDuplicateProject,
  onDeleteProject,
  onUpdateProjectMeta,
  onImportProject,
  onOpenExport,
  onSaveNow,
  onToggleDarkMode,
  onUpdateDocSettings,
  onResetDocSettings,
}: WorkspaceHubModalProps) {
  const [section, setSection] = useState<HubSection>(initialSection);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newGenre, setNewGenre] = useState(GENRE_OPTIONS[0]);
  const [newLogline, setNewLogline] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmRestoreId, setConfirmRestoreId] = useState<string | null>(null);
  const [importNotice, setImportNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement>(null);
  const fallbackDirInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const activeStats = useMemo(() => {
    let images = activeProject.characters.filter((c) => Boolean(c.avatarDataUrl)).length;
    for (const sc of activeProject.scenes) {
      for (const blk of sc.blocks) {
        if (blk.type === 'image' && blk.imageDataUrl) images += 1;
      }
    }
    return {
      words: countProjectWords(activeProject),
      scenes: activeProject.scenes.length,
      characters: activeProject.characters.length,
      variables: activeProject.variables.length,
      images,
    };
  }, [activeProject]);

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onCreateProject(newTitle.trim(), newGenre, newLogline.trim());
    setNewTitle('');
    setNewLogline('');
    setShowCreateForm(false);
    onClose();
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const res = onImportProject(text);
      if (res.ok) {
        setImportNotice({ type: 'ok', text: 'Проект успешно импортирован и открыт.' });
      } else {
        setImportNotice({ type: 'err', text: res.error ?? 'Не удалось импортировать файл.' });
      }
    };
    reader.readAsText(file);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Сценариум — управление проектами, рабочая папка и настройки"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/45 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl h-[min(88vh,700px)] flex flex-col sm:flex-row rounded-xl bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
      >
        {/* Left ONLYOFFICE-style Backstage Navigation */}
        <aside className="w-full sm:w-56 shrink-0 bg-[#F3F5F8] dark:bg-[#0F131B] border-b sm:border-b-0 sm:border-r border-slate-200 dark:border-slate-800 flex flex-col justify-between p-4">
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-2 px-1">
              <div>
                <div className="text-base font-bold tracking-tight text-[#1E40AF] dark:text-[#60A5FA]">
                  Сценариум
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Меню программы
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Закрыть меню"
                className="sm:hidden p-1.5 rounded-md text-slate-500 hover:bg-slate-200/70 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <nav aria-label="Разделы меню Сценариум" className="flex sm:flex-col gap-1 overflow-x-auto">
              <button
                type="button"
                onClick={() => setSection('projects')}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap text-left ${
                  section === 'projects'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/70'
                }`}
              >
                <FolderOpen className="w-4 h-4 shrink-0" />
                Мои проекты
              </button>

              <button
                type="button"
                onClick={() => setSection('folder')}
                className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap text-left ${
                  section === 'folder'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/70'
                }`}
              >
                <span className="inline-flex items-center gap-2.5">
                  <FolderSync className="w-4 h-4 shrink-0" />
                  Рабочая папка
                </span>
                {folder.status === 'connected' && (
                  <Check className="w-3.5 h-3.5 shrink-0 opacity-85" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setSection('current')}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap text-left ${
                  section === 'current'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/70'
                }`}
              >
                <FileText className="w-4 h-4 shrink-0" />
                Текущий проект
              </button>

              <button
                type="button"
                onClick={() => setSection('settings')}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors whitespace-nowrap text-left ${
                  section === 'settings'
                    ? 'bg-[#2563EB] text-white'
                    : 'text-slate-700 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/70'
                }`}
              >
                <Settings className="w-4 h-4 shrink-0" />
                Настройки
              </button>
            </nav>
          </div>

          <div className="hidden sm:flex flex-col gap-1.5 pt-4 border-t border-slate-200 dark:border-slate-800">
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenExport();
              }}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800/70 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
              Экспорт (Word / PDF)
            </button>
            <button
              type="button"
              onClick={onSaveNow}
              className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-800/70 transition-colors"
            >
              <Save className="w-3.5 h-3.5 text-slate-500" />
              Сохранить сейчас
            </button>
            <div className="px-3 pt-1 text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
              {saveStatus === 'error'
                ? saveError || 'Ошибка сохранения'
                : lastSavedAt
                  ? `Сохранено в ${new Date(lastSavedAt).toLocaleTimeString('ru-RU', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}`
                  : 'Автосохранение активно'}
            </div>
          </div>
        </aside>

        {/* Right Content Area */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
          {/* Header Bar */}
          <div className="h-14 shrink-0 px-6 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
            <h2 className="font-serif text-lg font-semibold text-slate-950 dark:text-white truncate">
              {section === 'projects'
                ? 'Управление проектами'
                : section === 'folder'
                  ? 'Рабочая папка и защита от потери'
                  : section === 'current'
                    ? 'Свойства текущего проекта'
                    : 'Настройки редактора'}
            </h2>
            <button
              type="button"
              onClick={onClose}
              aria-label="Закрыть окно"
              className="hidden sm:flex p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-6">
            {/* SECTION 1: PROJECTS */}
            {section === 'projects' && (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Всего проектов:{' '}
                    <span className="font-mono tabular-nums font-semibold text-slate-800 dark:text-slate-200">
                      {projects.length}
                    </span>{' '}
                    · Все изменения сохраняются автоматически
                  </p>
                  <div className="flex items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".json,application/json"
                      onChange={handleImportFile}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-md transition-colors whitespace-nowrap"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Открыть файл
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCreateForm((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md transition-colors whitespace-nowrap"
                    >
                      <FolderPlus className="w-3.5 h-3.5" />
                      Новый проект
                    </button>
                  </div>
                </div>

                {importNotice && (
                  <div
                    className={`px-3.5 py-2 rounded-lg text-xs border flex items-center justify-between gap-2 ${
                      importNotice.type === 'ok'
                        ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900/60 text-emerald-800 dark:text-emerald-300'
                        : 'bg-red-50 dark:bg-red-950/30 border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300'
                    }`}
                  >
                    <span>{importNotice.text}</span>
                    <button
                      type="button"
                      onClick={() => setImportNotice(null)}
                      aria-label="Скрыть уведомление"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                {showCreateForm && (
                  <form
                    onSubmit={handleCreateSubmit}
                    className="p-4 rounded-xl border border-[#C7D8FA] dark:border-slate-700 bg-[#F7FAFF] dark:bg-[#101520] space-y-3"
                  >
                    <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Создание нового игрового сценария
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                          Название игры
                        </label>
                        <input
                          type="text"
                          value={newTitle}
                          onChange={(e) => setNewTitle(e.target.value)}
                          placeholder="Например: Хроники Северного ветра"
                          autoFocus
                          className="w-full px-3 py-1.5 text-xs rounded-md border border-[#D7DCE3] dark:border-slate-700 bg-white dark:bg-[#161B24] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                          Жанр
                        </label>
                        <select
                          value={newGenre}
                          onChange={(e) => setNewGenre(e.target.value)}
                          className="w-full px-3 py-1.5 text-xs rounded-md border border-[#D7DCE3] dark:border-slate-700 bg-white dark:bg-[#161B24] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                        >
                          {GENRE_OPTIONS.map((g) => (
                            <option key={g} value={g}>
                              {g}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
                        Короткое описание (необязательно)
                      </label>
                      <input
                        type="text"
                        value={newLogline}
                        onChange={(e) => setNewLogline(e.target.value)}
                        placeholder="О чём ваша игра в одном предложении..."
                        className="w-full px-3 py-1.5 text-xs rounded-md border border-[#D7DCE3] dark:border-slate-700 bg-white dark:bg-[#161B24] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                      />
                    </div>
                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowCreateForm(false)}
                        className="px-3 py-1.5 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                      >
                        Отмена
                      </button>
                      <button
                        type="submit"
                        disabled={!newTitle.trim()}
                        className="px-4 py-1.5 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 rounded-md"
                      >
                        Создать и открыть
                      </button>
                    </div>
                  </form>
                )}

                <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                  {projects.map((proj) => {
                    const isActive = proj.id === activeProject.id;
                    const words = countProjectWords(proj);

                    return (
                      <div
                        key={proj.id}
                        className={`px-4 py-3.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 transition-colors ${
                          isActive
                            ? 'bg-[#F4F8FF] dark:bg-[#172136]'
                            : 'bg-white dark:bg-[#161B24] hover:bg-slate-50 dark:hover:bg-[#1A202B]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            onSelectProject(proj.id);
                            onClose();
                          }}
                          className="flex-1 min-w-0 text-left"
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className={`text-sm font-semibold truncate ${
                                isActive
                                  ? 'text-[#1D4ED8] dark:text-[#60A5FA]'
                                  : 'text-slate-900 dark:text-slate-100'
                              }`}
                            >
                              {proj.title}
                            </span>
                            {isActive && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB] dark:text-[#60A5FA] shrink-0">
                                <Check className="w-3 h-3" />
                                Открыт
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-0.5 tabular-nums">
                            <span>{proj.genre || 'Без жанра'}</span>
                            <span aria-hidden="true">·</span>
                            <span>{proj.scenes.length} сцен</span>
                            <span aria-hidden="true">·</span>
                            <span>{proj.characters.length} перс.</span>
                            <span aria-hidden="true">·</span>
                            <span>{words} слов</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatUpdatedDate(proj.updatedAt)}</span>
                          </div>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {!isActive && (
                            <button
                              type="button"
                              onClick={() => {
                                onSelectProject(proj.id);
                                onClose();
                              }}
                              className="px-2.5 py-1.5 text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:bg-[#E5EEFF] dark:hover:bg-[#1D2D4C] rounded-md transition-colors whitespace-nowrap"
                            >
                              Открыть
                            </button>
                          )}
                          <button
                            type="button"
                            title="Создать копию проекта"
                            onClick={() => onDuplicateProject(proj.id)}
                            className="p-1.5 text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/70 dark:hover:bg-slate-800 rounded-md transition-colors"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>

                          {projects.length > 1 &&
                            (confirmDeleteId === proj.id ? (
                              <div className="flex items-center gap-1.5 pl-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    onDeleteProject(proj.id);
                                    setConfirmDeleteId(null);
                                  }}
                                  className="px-2 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-md whitespace-nowrap"
                                >
                                  Удалить
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="px-1.5 py-1 text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                                >
                                  Отмена
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                title="Удалить проект"
                                aria-label={`Удалить проект ${proj.title}`}
                                onClick={() => setConfirmDeleteId(proj.id)}
                                className="p-1.5 text-slate-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-md transition-colors"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* SECTION 2: WORKING FOLDER & DATA PROTECTION */}
            {section === 'folder' && (
              <div className="space-y-6">
                {/* Hidden fallback directory input for browsers/iframes without File System Access API */}
                <input
                  ref={fallbackDirInputRef}
                  type="file"
                  multiple
                  accept=".json,application/json"
                  {...({ webkitdirectory: '' } as React.InputHTMLAttributes<HTMLInputElement>)}
                  onChange={(e) => {
                    if (e.target.files && e.target.files.length > 0) {
                      void folder.onLoadFilesFromFallbackFolder(e.target.files);
                    }
                    e.target.value = '';
                  }}
                  className="hidden"
                />

                {/* Working Folder Connection Card */}
                <div className="p-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#10141D] space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-[#EBF2FF] dark:bg-[#1A2742] text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
                        <HardDrive className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-slate-950 dark:text-white">
                          {folder.folderName
                            ? `Рабочая папка: ${folder.folderName}`
                            : 'Локальная рабочая папка на компьютере'}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                          {folder.status === 'connected' || folder.status === 'syncing'
                            ? 'Все изменения сценария автоматически записываются в файлы .scenarium.json прямо в вашу папку.'
                            : folder.status === 'needs_permission'
                              ? 'Браузер помнит вашу папку. Подтвердите доступ, чтобы возобновить автосохранение файлов на диск.'
                              : 'Выберите папку на компьютере, чтобы хранить сценарии в реальных файлах и открывать их напрямую оттуда.'}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {folder.status === 'needs_permission' && (
                        <button
                          type="button"
                          onClick={() => void folder.onReconnectFolderPermission()}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md whitespace-nowrap"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Возобновить доступ
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => void folder.onChooseWorkingFolder()}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap ${
                          folder.status === 'disconnected'
                            ? 'text-white bg-[#2563EB] hover:bg-[#1D4ED8]'
                            : 'text-slate-700 dark:text-slate-200 bg-white dark:bg-[#161B24] border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                        {folder.folderName ? 'Сменить папку' : 'Выбрать рабочую папку'}
                      </button>

                      {(folder.status === 'connected' || folder.status === 'syncing') && (
                        <button
                          type="button"
                          onClick={() => void folder.onSyncFolderNow()}
                          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] bg-[#EBF2FF] dark:bg-[#1A2742] hover:bg-[#DCE9FF] dark:hover:bg-[#223354] rounded-md whitespace-nowrap"
                        >
                          <RefreshCw
                            className={`w-3.5 h-3.5 ${
                              folder.status === 'syncing' ? 'animate-spin' : ''
                            }`}
                          />
                          Синхронизировать
                        </button>
                      )}

                      {folder.folderName && (
                        <button
                          type="button"
                          title="Отключить рабочую папку"
                          onClick={() => void folder.onDisconnectWorkingFolder()}
                          className="p-2 text-slate-400 hover:text-red-600 dark:hover:text-red-400 rounded-md hover:bg-slate-200/60 dark:hover:bg-slate-800"
                        >
                          <Unlink className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Auto-sync toggle + Fallback disk actions */}
                  <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div className="flex flex-wrap items-center gap-4">
                      {(folder.status === 'connected' || folder.status === 'syncing') && (
                        <label className="inline-flex items-center gap-2 cursor-pointer text-slate-700 dark:text-slate-300">
                          <input
                            type="checkbox"
                            checked={folder.autoSync}
                            onChange={(e) => folder.onSetAutoSync(e.target.checked)}
                            className="w-3.5 h-3.5 rounded accent-[#2563EB]"
                          />
                          Автосохранение в папку при правках
                        </label>
                      )}
                      {folder.lastSyncedAt && (
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          Записано на диск:{' '}
                          {new Date(folder.lastSyncedAt).toLocaleTimeString('ru-RU', {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </span>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => fallbackDirInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#161B24] border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md whitespace-nowrap"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Открыть папку с файлами
                      </button>
                      <button
                        type="button"
                        onClick={folder.onSaveActiveProjectToDisk}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#161B24] border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Сохранить файл на диск
                      </button>
                    </div>
                  </div>

                  {folder.folderNotice && (
                    <div className="px-3 py-2 rounded-lg bg-[#EEF4FF] dark:bg-[#1A2742] border border-[#C7D8FA] dark:border-blue-900/60 text-xs text-[#1E40AF] dark:text-[#93C5FD]">
                      {folder.folderNotice}
                    </div>
                  )}

                  {folder.folderError && (
                    <div className="px-3 py-2 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
                      {folder.folderError}
                    </div>
                  )}
                </div>

                {/* Files Found Inside Working Folder */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Файлы проектов в рабочей папке
                      {folder.folderFiles.length > 0 && (
                        <span className="ml-1.5 font-mono tabular-nums text-slate-400">
                          ({folder.folderFiles.length})
                        </span>
                      )}
                    </h3>
                    {folder.isFallbackFolder && (
                      <span className="text-[11px] text-slate-500 dark:text-slate-400">
                        Режим чтения папки · сохраняйте обновлённый файл кнопкой выше
                      </span>
                    )}
                  </div>

                  {folder.folderFiles.length === 0 ? (
                    <div className="p-4 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-xs text-slate-500 dark:text-slate-400">
                      {folder.status === 'connected'
                        ? 'В подключённой папке пока нет сохранённых сценариев. Нажмите «Синхронизировать», чтобы записать текущие проекты.'
                        : 'Подключите рабочую папку или выберите папку с файлами .scenarium.json — они появятся здесь для быстрого открытия.'}
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                      {folder.folderFiles.map((file) => {
                        const isLoadedActive =
                          file.projectId !== null && file.projectId === activeProject.id;
                        return (
                          <div
                            key={file.fileName}
                            className="px-4 py-3 bg-white dark:bg-[#161B24] flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                          >
                            <div className="min-w-0 flex-1">
                              <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                                {file.title}
                              </div>
                              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 tabular-nums">
                                <span className="font-mono truncate max-w-[220px]">
                                  {file.fileName}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{file.sceneCount} сцен</span>
                                <span aria-hidden="true">·</span>
                                <span>{formatFileSize(file.sizeBytes)}</span>
                                <span aria-hidden="true">·</span>
                                <span>{formatUpdatedDate(file.updatedAt)}</span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await folder.onOpenFileFromWorkingFolder(file);
                                if (res.ok) onClose();
                              }}
                              className="px-3 py-1.5 text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] bg-[#EEF4FF] dark:bg-[#1A2742] hover:bg-[#DCE9FF] dark:hover:bg-[#223354] rounded-md whitespace-nowrap"
                            >
                              {isLoadedActive ? 'Загрузить с диска' : 'Открыть'}
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* IndexedDB Local Vault Restore Points */}
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100 inline-flex items-center gap-1.5">
                        <History className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA]" />
                        Локальные точки восстановления (резервное хранилище)
                      </h3>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        Дополнительная защита в базе браузера IndexedDB (выдерживает большие проекты с картинками).
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void folder.onCreateManualSnapshot()}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md whitespace-nowrap"
                    >
                      <Save className="w-3.5 h-3.5" />
                      Создать снимок
                    </button>
                  </div>

                  {folder.snapshots.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Снимки восстановления создаются автоматически в процессе работы, а также по кнопке «Создать снимок».
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                      {folder.snapshots.map((snap) => (
                        <div
                          key={snap.id}
                          className="px-4 py-2.5 bg-white dark:bg-[#161B24] flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-slate-900 dark:text-slate-100 truncate">
                              {snap.activeProjectTitle}
                              <span className="ml-2 font-normal text-slate-500 dark:text-slate-400">
                                — {snap.reason}
                              </span>
                            </div>
                            <div className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums mt-0.5">
                              {formatUpdatedDate(snap.createdAt)} · {snap.projectCount} пр. ·{' '}
                              {snap.sceneCount} сцен
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {confirmRestoreId === snap.id ? (
                              <>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await folder.onRestoreFromSnapshot(snap);
                                    setConfirmRestoreId(null);
                                  }}
                                  className="px-2.5 py-1 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md whitespace-nowrap"
                                >
                                  Подтвердить откат
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmRestoreId(null)}
                                  className="px-2 py-1 text-xs text-slate-500"
                                >
                                  Отмена
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  type="button"
                                  onClick={() => setConfirmRestoreId(snap.id)}
                                  className="px-2.5 py-1 text-xs font-medium text-[#1D4ED8] dark:text-[#60A5FA] hover:bg-[#EEF4FF] dark:hover:bg-[#1A2742] rounded-md whitespace-nowrap"
                                >
                                  Восстановить
                                </button>
                                <button
                                  type="button"
                                  aria-label="Удалить точку восстановления"
                                  onClick={() => void folder.onRemoveSnapshot(snap.id)}
                                  className="p-1 text-slate-400 hover:text-red-600 dark:hover:text-red-400"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* SECTION 3: CURRENT PROJECT PROPERTIES */}
            {section === 'current' && (
              <div className="space-y-6 max-w-2xl">
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div className="p-3 rounded-lg bg-[#F8F9FB] dark:bg-[#10141D] border border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Сцен</div>
                    <div className="mt-0.5 text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                      {activeStats.scenes}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#F8F9FB] dark:bg-[#10141D] border border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Персонажей</div>
                    <div className="mt-0.5 text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                      {activeStats.characters}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#F8F9FB] dark:bg-[#10141D] border border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Переменных</div>
                    <div className="mt-0.5 text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                      {activeStats.variables}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#F8F9FB] dark:bg-[#10141D] border border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Картинок</div>
                    <div className="mt-0.5 text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                      {activeStats.images}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg bg-[#F8F9FB] dark:bg-[#10141D] border border-slate-200 dark:border-slate-800">
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">Слов</div>
                    <div className="mt-0.5 text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                      {activeStats.words}
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                      Название игры / сценария
                    </label>
                    <input
                      type="text"
                      value={activeProject.title}
                      onChange={(e) => onUpdateProjectMeta({ title: e.target.value })}
                      placeholder="Название вашего проекта"
                      className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8F9FB] dark:bg-[#0F131B] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                      Жанр
                    </label>
                    <input
                      type="text"
                      value={activeProject.genre}
                      onChange={(e) => onUpdateProjectMeta({ genre: e.target.value })}
                      placeholder="Например: Детективный квест"
                      className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8F9FB] dark:bg-[#0F131B] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                      Логлайн и описание мира
                    </label>
                    <textarea
                      rows={4}
                      value={activeProject.logline}
                      onChange={(e) => onUpdateProjectMeta({ logline: e.target.value })}
                      placeholder="Опишите главную завязку и атмосферу игры..."
                      className="w-full px-3.5 py-2.5 text-sm leading-relaxed rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8F9FB] dark:bg-[#0F131B] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB] resize-y"
                    />
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    Последнее изменение: {formatUpdatedDate(activeProject.updatedAt)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenExport();
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md transition-colors whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Экспортировать проект
                  </button>
                </div>
              </div>
            )}

            {/* SECTION 4: EDITOR & APPEARANCE SETTINGS */}
            {section === 'settings' && (
              <div className="space-y-6 max-w-2xl">
                {/* Appearance / Theme */}
                <div className="space-y-2.5">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Тема интерфейса
                  </div>
                  <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0D1016]">
                    <button
                      type="button"
                      onClick={() => onToggleDarkMode(false)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                        !darkMode
                          ? 'bg-white text-[#1D4ED8] shadow-xs'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                      }`}
                    >
                      <Sun className="w-3.5 h-3.5" />
                      Светлая
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleDarkMode(true)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors ${
                        darkMode
                          ? 'bg-[#1B2230] text-[#60A5FA] shadow-xs'
                          : 'text-slate-500 hover:text-slate-900'
                      }`}
                    >
                      <Moon className="w-3.5 h-3.5" />
                      Тёмная
                    </button>
                  </div>
                </div>

                {/* Typography */}
                <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Шрифт и типографика документа
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                        Гарнитура текста
                      </label>
                      <select
                        value={docSettings.fontFamily}
                        onChange={(e) =>
                          onUpdateDocSettings({
                            fontFamily: e.target.value as DocumentSettings['fontFamily'],
                          })
                        }
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8F9FB] dark:bg-[#0F131B] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                      >
                        <option value="serif">Source Serif 4 (книжный)</option>
                        <option value="sans">Manrope (гротеск)</option>
                        <option value="mono">JetBrains Mono (сценарный)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                        Размер шрифта
                      </label>
                      <select
                        value={docSettings.fontSize}
                        onChange={(e) =>
                          onUpdateDocSettings({ fontSize: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8F9FB] dark:bg-[#0F131B] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                      >
                        {[13, 14, 15, 16, 17, 18].map((sz) => (
                          <option key={sz} value={sz}>
                            {sz} px
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                        Межстрочный интервал
                      </label>
                      <select
                        value={docSettings.lineHeight}
                        onChange={(e) =>
                          onUpdateDocSettings({ lineHeight: Number(e.target.value) })
                        }
                        className="w-full px-3 py-2 text-xs font-mono tabular-nums rounded-lg border border-slate-200 dark:border-slate-700 bg-[#F8F9FB] dark:bg-[#0F131B] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                      >
                        <option value={1.45}>1.45× (плотный)</option>
                        <option value={1.65}>1.65× (комфортный)</option>
                        <option value={1.85}>1.85× (свободный)</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-6 pt-1">
                    <div>
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                        Выравнивание абзацев
                      </div>
                      <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0D1016]">
                        <button
                          type="button"
                          onClick={() => onUpdateDocSettings({ textAlign: 'left' })}
                          className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                            docSettings.textAlign === 'left'
                              ? 'bg-white dark:bg-[#1B2230] text-[#1D4ED8] dark:text-[#60A5FA] shadow-xs'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          По левому краю
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateDocSettings({ textAlign: 'justify' })}
                          className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                            docSettings.textAlign === 'justify'
                              ? 'bg-white dark:bg-[#1B2230] text-[#1D4ED8] dark:text-[#60A5FA] shadow-xs'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          По ширине
                        </button>
                      </div>
                    </div>

                    <div>
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                        Режим отображения листа
                      </div>
                      <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0D1016]">
                        <button
                          type="button"
                          onClick={() => onUpdateDocSettings({ viewMode: 'single' })}
                          className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                            docSettings.viewMode === 'single'
                              ? 'bg-white dark:bg-[#1B2230] text-[#1D4ED8] dark:text-[#60A5FA] shadow-xs'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          Одна страница
                        </button>
                        <button
                          type="button"
                          onClick={() => onUpdateDocSettings({ viewMode: 'all' })}
                          className={`px-3 py-1 text-xs font-medium rounded-md transition-colors ${
                            docSettings.viewMode === 'all'
                              ? 'bg-white dark:bg-[#1B2230] text-[#1D4ED8] dark:text-[#60A5FA] shadow-xs'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          Весь документ
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Workspace Panels & Zoom */}
                <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-3">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Панели и масштаб листа
                  </div>

                  <div className="flex items-center justify-between gap-4 py-1">
                    <div>
                      <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                        Масштаб страницы
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Текущий масштаб листа A4 в редакторе
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="range"
                        min={80}
                        max={125}
                        step={5}
                        value={docSettings.zoom}
                        onChange={(e) =>
                          onUpdateDocSettings({ zoom: Number(e.target.value) })
                        }
                        aria-label="Масштаб страницы"
                        className="w-28 accent-[#2563EB]"
                      />
                      <span className="w-11 text-right text-xs font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {docSettings.zoom}%
                      </span>
                    </div>
                  </div>

                  <label className="flex items-center justify-between gap-4 py-1 cursor-pointer">
                    <div>
                      <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                        Показывать линейки документа
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Горизонтальная и вертикальная разметка полей
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={docSettings.showRuler}
                      onChange={(e) =>
                        onUpdateDocSettings({ showRuler: e.target.checked })
                      }
                      className="w-4 h-4 rounded accent-[#2563EB]"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-4 py-1 cursor-pointer">
                    <div>
                      <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                        Левая панель навигации сцен
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Оглавление актов, поиск и быстрый список сцен
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={docSettings.showSidebar}
                      onChange={(e) =>
                        onUpdateDocSettings({ showSidebar: e.target.checked })
                      }
                      className="w-4 h-4 rounded accent-[#2563EB]"
                    />
                  </label>

                  <label className="flex items-center justify-between gap-4 py-1 cursor-pointer">
                    <div>
                      <div className="text-xs font-medium text-slate-800 dark:text-slate-200">
                        Правая панель свойств и проверки
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">
                        Связи сцены, участники диалогов и диагностика тупиков
                      </div>
                    </div>
                    <input
                      type="checkbox"
                      checked={docSettings.showInspector}
                      onChange={(e) =>
                        onUpdateDocSettings({ showInspector: e.target.checked })
                      }
                      className="w-4 h-4 rounded accent-[#2563EB]"
                    />
                  </label>
                </div>

                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Все настройки редактора сохраняются автоматически.
                  </span>
                  <button
                    type="button"
                    onClick={onResetDocSettings}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-md transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Сбросить вид
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
