import { useMemo, useState } from 'react';
import {
  FilePlus2,
  FolderOpen,
  FolderPlus,
  ListTree,
  Moon,
  Search,
  Settings2,
  Sun,
  Trash2,
  X,
} from 'lucide-react';
import { countProjectWords } from '../data/sampleProject';
import { DiagnosticIssue, Project, Scene } from '../types/scenario';

type LeftDrawerTab = 'outline' | 'search' | 'projects';

interface SceneSidebarProps {
  projects: Project[];
  activeProject: Project;
  selectedSceneId: string | null;
  issues: DiagnosticIssue[];
  isOpen: boolean;
  darkMode: boolean;
  onToggleOpen: (open: boolean) => void;
  onToggleDarkMode: () => void;
  onSelectProject: (projectId: string) => void;
  onCreateProject: (title: string, genre: string) => void;
  onDeleteProject: (projectId: string) => void;
  onUpdateProjectMeta: (patch: Partial<Pick<Project, 'title' | 'genre' | 'logline'>>) => void;
  onSelectScene: (sceneId: string) => void;
  onAddScene: () => void;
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

export function SceneSidebar({
  projects,
  activeProject,
  selectedSceneId,
  issues,
  isOpen,
  darkMode,
  onToggleOpen,
  onToggleDarkMode,
  onSelectProject,
  onCreateProject,
  onDeleteProject,
  onUpdateProjectMeta,
  onSelectScene,
  onAddScene,
}: SceneSidebarProps) {
  const [drawerTab, setDrawerTab] = useState<LeftDrawerTab>('outline');
  const [searchQuery, setSearchQuery] = useState('');
  const [showNewProjectForm, setShowNewProjectForm] = useState(false);
  const [showProjectSettings, setShowProjectSettings] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newGenre, setNewGenre] = useState(GENRE_OPTIONS[0]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const wordCount = useMemo(() => countProjectWords(activeProject), [activeProject]);

  const issueSceneSet = useMemo(() => {
    const map = new Map<string, number>();
    for (const issue of issues) {
      if (issue.sceneId) {
        map.set(issue.sceneId, (map.get(issue.sceneId) ?? 0) + 1);
      }
    }
    return map;
  }, [issues]);

  const sceneIndexMap = useMemo(() => {
    const map = new Map<string, number>();
    activeProject.scenes.forEach((sc, idx) => map.set(sc.id, idx + 1));
    return map;
  }, [activeProject.scenes]);

  const groupedScenes = useMemo(() => {
    const groups = new Map<string, Scene[]>();
    for (const scene of activeProject.scenes) {
      const actKey = scene.act.trim() || 'Без раздела';
      const arr = groups.get(actKey) ?? [];
      arr.push(scene);
      groups.set(actKey, arr);
    }
    return Array.from(groups.entries());
  }, [activeProject.scenes]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeProject.scenes;
    return activeProject.scenes.filter((scene) => {
      if (
        scene.title.toLowerCase().includes(q) ||
        scene.act.toLowerCase().includes(q) ||
        scene.location.toLowerCase().includes(q) ||
        scene.summary.toLowerCase().includes(q)
      ) {
        return true;
      }
      return scene.blocks.some((b) => b.text.toLowerCase().includes(q));
    });
  }, [activeProject.scenes, searchQuery]);

  const handleRailClick = (tab: LeftDrawerTab) => {
    if (isOpen && drawerTab === tab) {
      onToggleOpen(false);
    } else {
      setDrawerTab(tab);
      onToggleOpen(true);
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    onCreateProject(newTitle.trim(), newGenre);
    setNewTitle('');
    setShowNewProjectForm(false);
  };

  return (
    <div className="shrink-0 flex h-full overflow-hidden">
      {/* Slim ONLYOFFICE-Style Left Icon Rail */}
      <div className="w-10 shrink-0 bg-[#F3F4F6] dark:bg-[#11151C] border-r border-[#E2E5EA] dark:border-slate-800 flex flex-col items-center justify-between py-2.5 select-none">
        <div className="flex flex-col items-center gap-1">
          <button
            type="button"
            title="Заголовки и сцены"
            aria-label="Заголовки и сцены"
            onClick={() => handleRailClick('outline')}
            className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors ${
              isOpen && drawerTab === 'outline'
                ? 'bg-[#E5EEFF] dark:bg-[#1D2D4C] text-[#2563EB] dark:text-[#60A5FA]'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <ListTree className="w-4 h-4" />
          </button>

          <button
            type="button"
            title="Поиск по тексту сценария"
            aria-label="Поиск по тексту сценария"
            onClick={() => handleRailClick('search')}
            className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors ${
              isOpen && drawerTab === 'search'
                ? 'bg-[#E5EEFF] dark:bg-[#1D2D4C] text-[#2563EB] dark:text-[#60A5FA]'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <Search className="w-4 h-4" />
          </button>

          <button
            type="button"
            title="Проекты и свойства документа"
            aria-label="Проекты и свойства документа"
            onClick={() => handleRailClick('projects')}
            className={`w-8 h-8 rounded-md flex items-center justify-center transition-colors ${
              isOpen && drawerTab === 'projects'
                ? 'bg-[#E5EEFF] dark:bg-[#1D2D4C] text-[#2563EB] dark:text-[#60A5FA]'
                : 'text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800'
            }`}
          >
            <FolderOpen className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          title={darkMode ? 'Светлая тема' : 'Тёмная тема'}
          aria-label={darkMode ? 'Светлая тема' : 'Тёмная тема'}
          onClick={onToggleDarkMode}
          className="w-8 h-8 rounded-md flex items-center justify-center text-slate-600 dark:text-slate-400 hover:bg-slate-200/70 dark:hover:bg-slate-800 transition-colors"
        >
          {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>
      </div>

      {/* Collapsible ONLYOFFICE-Style Side Drawer */}
      {isOpen && (
        <aside className="w-64 shrink-0 flex flex-col bg-white dark:bg-[#141821] border-r border-[#E2E5EA] dark:border-slate-800 h-full overflow-hidden">
          {/* Drawer Header */}
          <div className="h-10 shrink-0 px-3.5 border-b border-[#EBEEF2] dark:border-slate-800 flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200 truncate">
              {drawerTab === 'outline'
                ? 'Заголовки сцен'
                : drawerTab === 'search'
                  ? 'Поиск по сценарию'
                  : 'Документы и проект'}
            </span>
            <div className="flex items-center gap-1">
              {drawerTab === 'outline' && (
                <button
                  type="button"
                  title="Добавить новую сцену"
                  aria-label="Добавить новую сцену"
                  onClick={onAddScene}
                  className="p-1 rounded text-[#2563EB] dark:text-[#60A5FA] hover:bg-[#EEF4FF] dark:hover:bg-blue-950/40"
                >
                  <FilePlus2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                aria-label="Скрыть панель"
                onClick={() => onToggleOpen(false)}
                className="p-1 rounded text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Drawer Content */}
          {drawerTab === 'outline' && (
            <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
              <div className="px-2 pb-2 border-b border-[#F0F2F5] dark:border-slate-800/80">
                <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {activeProject.title}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                  {activeProject.scenes.length} сцен · {wordCount} слов
                </div>
              </div>

              {groupedScenes.map(([actName, scenes]) => (
                <div key={actName} className="space-y-0.5">
                  <div className="px-2 py-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 truncate">
                    {actName}
                  </div>
                  {scenes.map((scene) => {
                    const isSelected = scene.id === selectedSceneId;
                    const num = sceneIndexMap.get(scene.id) ?? 1;
                    const warnCount = issueSceneSet.get(scene.id) ?? 0;
                    const roleText =
                      scene.role === 'start'
                        ? 'Старт'
                        : scene.role === 'ending'
                          ? 'Финал'
                          : null;

                    return (
                      <button
                        key={scene.id}
                        type="button"
                        onClick={() => onSelectScene(scene.id)}
                        className={`w-full text-left pl-3.5 pr-2.5 py-1.5 rounded-md transition-colors ${
                          isSelected
                            ? 'bg-[#EBF2FF] dark:bg-[#1D2D4C] text-[#1D4ED8] dark:text-white font-medium'
                            : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/50'
                        }`}
                      >
                        <div className="flex items-baseline justify-between gap-2">
                          <span className="text-xs truncate">
                            <span className="font-mono tabular-nums opacity-55 mr-1.5">
                              {num}.
                            </span>
                            {scene.title}
                          </span>
                          {warnCount > 0 && (
                            <span className="text-[10px] font-semibold text-amber-600 dark:text-amber-400 shrink-0">
                              !
                            </span>
                          )}
                        </div>
                        {(roleText || scene.location) && (
                          <div className="pl-4 mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {roleText ? `${roleText} · ` : ''}
                            {scene.location}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          )}

          {drawerTab === 'search' && (
            <div className="flex-1 flex flex-col overflow-hidden p-3 space-y-3">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Найти сцену или реплику..."
                  autoFocus
                  className="w-full pl-8 pr-2.5 py-1.5 text-xs rounded-md border border-[#D7DCE3] dark:border-slate-700 bg-[#F9FAFB] dark:bg-[#0F131A] text-slate-900 dark:text-slate-100 focus:outline-none focus:border-[#2563EB]"
                />
              </div>

              <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                Найдено сцен: {searchResults.length}
              </div>

              <div className="flex-1 overflow-y-auto space-y-1">
                {searchResults.length === 0 ? (
                  <p className="py-6 text-center text-xs text-slate-400">
                    Совпадений не найдено.
                  </p>
                ) : (
                  searchResults.map((scene) => {
                    const isSelected = scene.id === selectedSceneId;
                    return (
                      <button
                        key={scene.id}
                        type="button"
                        onClick={() => onSelectScene(scene.id)}
                        className={`w-full text-left px-2.5 py-2 rounded-md transition-colors ${
                          isSelected
                            ? 'bg-[#EBF2FF] dark:bg-[#1D2D4C] text-[#1D4ED8] dark:text-white'
                            : 'hover:bg-slate-100 dark:hover:bg-slate-800/50 text-slate-800 dark:text-slate-200'
                        }`}
                      >
                        <div className="text-xs font-medium truncate">{scene.title}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {scene.location || scene.act}
                        </div>
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}

          {drawerTab === 'projects' && (
            <div className="flex-1 overflow-y-auto p-3 space-y-4">
              <div className="space-y-1">
                <div className="flex items-center justify-between px-1">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                    Ваши сценарии
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowNewProjectForm((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB] dark:text-[#60A5FA] hover:underline"
                  >
                    <FolderPlus className="w-3 h-3" />
                    Новый
                  </button>
                </div>

                {projects.map((proj) => {
                  const active = proj.id === activeProject.id;
                  return (
                    <div
                      key={proj.id}
                      className={`flex items-center justify-between gap-1 rounded-md px-2.5 py-2 text-xs ${
                        active
                          ? 'bg-[#EBF2FF] dark:bg-[#1D2D4C] text-[#1D4ED8] dark:text-white font-semibold'
                          : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onSelectProject(proj.id);
                          setConfirmDeleteId(null);
                        }}
                        className="flex-1 text-left truncate"
                      >
                        {proj.title}
                      </button>
                      {projects.length > 1 && (
                        confirmDeleteId === proj.id ? (
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteProject(proj.id);
                              setConfirmDeleteId(null);
                            }}
                            className="text-[11px] text-red-600 dark:text-red-400 font-medium hover:underline whitespace-nowrap"
                          >
                            Удалить
                          </button>
                        ) : (
                          <button
                            type="button"
                            aria-label={`Удалить проект ${proj.title}`}
                            onClick={() => setConfirmDeleteId(proj.id)}
                            className="p-0.5 text-slate-400 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )
                      )}
                    </div>
                  );
                })}

                {showNewProjectForm && (
                  <form
                    onSubmit={handleCreateSubmit}
                    className="mt-2 p-2.5 rounded-md border border-[#E2E5EA] dark:border-slate-700 bg-[#F9FAFB] dark:bg-[#0F131A] space-y-2"
                  >
                    <input
                      type="text"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="Название игры..."
                      className="w-full px-2.5 py-1.5 text-xs rounded border border-[#D7DCE3] dark:border-slate-700 bg-white dark:bg-[#141821] focus:outline-none focus:border-[#2563EB]"
                      autoFocus
                    />
                    <select
                      value={newGenre}
                      onChange={(e) => setNewGenre(e.target.value)}
                      className="w-full px-2 py-1.5 text-xs rounded border border-[#D7DCE3] dark:border-slate-700 bg-white dark:bg-[#141821]"
                    >
                      {GENRE_OPTIONS.map((g) => (
                        <option key={g} value={g}>
                          {g}
                        </option>
                      ))}
                    </select>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowNewProjectForm(false)}
                        className="px-2 py-1 text-xs text-slate-500"
                      >
                        Отмена
                      </button>
                      <button
                        type="submit"
                        className="px-2.5 py-1 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded"
                      >
                        Создать
                      </button>
                    </div>
                  </form>
                )}
              </div>

              <div className="pt-3 border-t border-[#EBEEF2] dark:border-slate-800 space-y-2.5">
                <button
                  type="button"
                  onClick={() => setShowProjectSettings((v) => !v)}
                  className="w-full flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200"
                >
                  <span className="inline-flex items-center gap-1.5">
                    <Settings2 className="w-3.5 h-3.5 text-slate-400" />
                    Свойства текущего проекта
                  </span>
                  <span className="text-[11px] font-normal text-[#2563EB] dark:text-[#60A5FA]">
                    {showProjectSettings ? 'Скрыть' : 'Изменить'}
                  </span>
                </button>

                {showProjectSettings && (
                  <div className="space-y-2">
                    <input
                      type="text"
                      value={activeProject.title}
                      onChange={(e) => onUpdateProjectMeta({ title: e.target.value })}
                      placeholder="Название игры"
                      className="w-full px-2.5 py-1.5 text-xs rounded border border-[#D7DCE3] dark:border-slate-700 bg-[#F9FAFB] dark:bg-[#0F131A]"
                    />
                    <input
                      type="text"
                      value={activeProject.genre}
                      onChange={(e) => onUpdateProjectMeta({ genre: e.target.value })}
                      placeholder="Жанр"
                      className="w-full px-2.5 py-1.5 text-xs rounded border border-[#D7DCE3] dark:border-slate-700 bg-[#F9FAFB] dark:bg-[#0F131A]"
                    />
                    <textarea
                      rows={3}
                      value={activeProject.logline}
                      onChange={(e) => onUpdateProjectMeta({ logline: e.target.value })}
                      placeholder="Логлайн и описание мира..."
                      className="w-full px-2.5 py-1.5 text-xs rounded border border-[#D7DCE3] dark:border-slate-700 bg-[#F9FAFB] dark:bg-[#0F131A] resize-none"
                    />
                  </div>
                )}
              </div>
            </div>
          )}
        </aside>
      )}
    </div>
  );
}
