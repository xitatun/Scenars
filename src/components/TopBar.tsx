import { ChevronDown } from 'lucide-react';
import { WorkspaceTab } from '../types/scenario';

interface TopBarProps {
  activeTab: WorkspaceTab;
  hubOpen: boolean;
  onTabChange: (tab: WorkspaceTab) => void;
  onOpenHub: () => void;
  onOpenExport: () => void;
}

const NAV_ITEMS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: 'script', label: 'Сценарий' },
  { id: 'graph', label: 'Схема' },
  { id: 'characters', label: 'Персонажи' },
  { id: 'variables', label: 'Переменные' },
  { id: 'playtest', label: 'Плейтест' },
];

export function TopBar({
  activeTab,
  hubOpen,
  onTabChange,
  onOpenHub,
  onOpenExport,
}: TopBarProps) {
  return (
    <header className="h-11 shrink-0 flex items-center justify-between gap-8 px-3.5 bg-[#F3F4F6] dark:bg-[#11151C] text-slate-900 dark:text-slate-100 border-b border-[#E2E5EA] dark:border-slate-800">
      <button
        type="button"
        onClick={onOpenHub}
        aria-haspopup="dialog"
        aria-expanded={hubOpen}
        title="Открыть проекты и настройки"
        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-sm font-bold tracking-tight border transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
          hubOpen
            ? 'bg-[#2563EB] border-[#2563EB] text-white'
            : 'bg-white dark:bg-[#171D29] border-[#D7DCE3] dark:border-slate-700 text-[#1E40AF] dark:text-[#60A5FA] hover:border-[#2563EB] dark:hover:border-[#60A5FA] hover:bg-[#F5F8FF] dark:hover:bg-[#1B2436]'
        }`}
      >
        <span>Сценариум</span>
        <ChevronDown className="w-3.5 h-3.5 opacity-75 shrink-0" />
      </button>

      <nav
        aria-label="Основные разделы"
        className="flex items-center gap-6 overflow-x-auto h-full"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`relative h-full flex items-center text-[13px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB] ${
                isActive
                  ? 'text-[#1D4ED8] dark:text-[#60A5FA]'
                  : 'text-slate-600 hover:text-slate-950 dark:text-slate-400 dark:hover:text-slate-100'
              }`}
            >
              {item.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#2563EB] dark:bg-[#60A5FA]"
                />
              )}
            </button>
          );
        })}
      </nav>

      <div className="shrink-0">
        <button
          type="button"
          onClick={onOpenExport}
          className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#2563EB] hover:bg-[#1D4ED8] dark:bg-[#2563EB] dark:hover:bg-[#3B82F6] rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
        >
          Экспорт
        </button>
      </div>
    </header>
  );
}
