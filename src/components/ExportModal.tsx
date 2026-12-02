import { useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileText,
  Image as ImageIcon,
  Loader2,
  Upload,
  X,
} from 'lucide-react';
import { countProjectWords } from '../data/sampleProject';
import { Project } from '../types/scenario';
import { exportProjectToDocx, exportProjectToPdf } from '../utils/documentExporters';
import {
  exportGameEngineJSON,
  exportMarkdownManuscript,
  exportProjectBackupJSON,
  exportRenPyScript,
} from '../utils/exporters';

interface ExportModalProps {
  project: Project;
  onClose: () => void;
  onImportProject: (jsonText: string) => { ok: boolean; error?: string };
}

type ExportFormat = 'docx' | 'pdf' | 'markdown' | 'renpy' | 'engine_json' | 'backup_json';

const FORMAT_TABS: Array<{
  id: ExportFormat;
  label: string;
  ext: string;
  mime: string;
  binary?: boolean;
  hint: string;
}> = [
  {
    id: 'docx',
    label: 'Word (.docx)',
    ext: 'docx',
    mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    binary: true,
    hint: 'Полноценный документ Microsoft Word и ONLYOFFICE с заголовками, персонажами, диалогами, ветвлениями и встроенными картинками.',
  },
  {
    id: 'pdf',
    label: 'PDF (.pdf)',
    ext: 'pdf',
    mime: 'application/pdf',
    binary: true,
    hint: 'Готовый к печати и отправке команде документ формата A4 с нумерацией страниц, поддержкой кириллицы и иллюстрациями.',
  },
  {
    id: 'markdown',
    label: 'Markdown (.md)',
    ext: 'md',
    mime: 'text/markdown;charset=utf-8',
    hint: 'Читаемый текстовый сценарий с описаниями персонажей, сцен, реплик и ветвлений.',
  },
  {
    id: 'renpy',
    label: "Ren'Py (.rpy)",
    ext: 'rpy',
    mime: 'text/plain;charset=utf-8',
    hint: "Готовый черновик скрипта для визуальных новелл на движке Ren'Py с label, menu и переменными.",
  },
  {
    id: 'engine_json',
    label: 'Игровой JSON',
    ext: 'json',
    mime: 'application/json;charset=utf-8',
    hint: 'Структурированный граф диалогов, условий и эффектов для загрузки в Godot, Unity или Unreal.',
  },
  {
    id: 'backup_json',
    label: 'Резервная копия',
    ext: 'json',
    mime: 'application/json;charset=utf-8',
    hint: 'Полный файл проекта Сценариум (включая картинки) — сохраните на диск и откройте на другом устройстве.',
  },
];

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function ExportModal({ project, onClose, onImportProject }: ExportModalProps) {
  const [format, setFormat] = useState<ExportFormat>('docx');
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [importStatus, setImportStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeMeta = FORMAT_TABS.find((t) => t.id === format)!;

  const projectStats = useMemo(() => {
    let sceneImages = 0;
    let totalChoices = 0;
    for (const sc of project.scenes) {
      totalChoices += sc.choices.length;
      for (const b of sc.blocks) {
        if (b.type === 'image' && b.imageDataUrl) sceneImages += 1;
      }
    }
    const portraits = project.characters.filter((c) => Boolean(c.avatarDataUrl)).length;
    return {
      words: countProjectWords(project),
      scenes: project.scenes.length,
      characters: project.characters.length,
      variables: project.variables.length,
      choices: totalChoices,
      images: sceneImages + portraits,
      sceneImages,
      portraits,
    };
  }, [project]);

  const textContent = useMemo(() => {
    switch (format) {
      case 'markdown':
        return exportMarkdownManuscript(project);
      case 'renpy':
        return exportRenPyScript(project);
      case 'engine_json':
        return exportGameEngineJSON(project);
      case 'backup_json':
        return exportProjectBackupJSON(project);
      default:
        return '';
    }
  }, [format, project]);

  const handleCopy = async () => {
    if (activeMeta.binary || !textContent) return;
    try {
      await navigator.clipboard.writeText(textContent);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard restriction
    }
  };

  const handleDownload = async () => {
    const safeName =
      project.title
        .toLowerCase()
        .replace(/[^a-zа-яё0-9]+/gi, '_')
        .replace(/^_+|_+$/g, '') || 'scenario';

    setExportError(null);

    if (format === 'docx') {
      setExporting(true);
      try {
        const blob = await exportProjectToDocx(project);
        triggerBlobDownload(blob, `${safeName}.docx`);
      } catch (err) {
        setExportError(
          err instanceof Error
            ? `Ошибка создания Word-файла: ${err.message}`
            : 'Не удалось сформировать файл .docx.'
        );
      } finally {
        setExporting(false);
      }
      return;
    }

    if (format === 'pdf') {
      setExporting(true);
      try {
        const blob = await exportProjectToPdf(project);
        triggerBlobDownload(blob, `${safeName}.pdf`);
      } catch (err) {
        setExportError(
          err instanceof Error
            ? `Ошибка создания PDF: ${err.message}`
            : 'Не удалось сформировать файл .pdf.'
        );
      } finally {
        setExporting(false);
      }
      return;
    }

    const blob = new Blob([textContent], { type: activeMeta.mime });
    triggerBlobDownload(blob, `${safeName}.${activeMeta.ext}`);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const res = onImportProject(text);
      if (res.ok) {
        setImportStatus({ type: 'ok', text: 'Проект успешно импортирован и открыт.' });
      } else {
        setImportStatus({
          type: 'err',
          text: res.error ?? 'Ошибка импорта файла.',
        });
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Экспорт и резервное копирование сценария"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-[2px]"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl max-h-[88vh] flex flex-col rounded-xl bg-white dark:bg-[#131720] border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-xl font-semibold text-slate-950 dark:text-white">
              Экспорт и перенос проекта
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              {project.title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Закрыть окно экспорта"
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Format Tabs */}
        <div className="px-6 pt-4 pb-3 border-b border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-[#0D1016]">
            {FORMAT_TABS.map((tab) => {
              const active = tab.id === format;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setFormat(tab.id);
                    setExportError(null);
                  }}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-white dark:bg-[#1B2230] text-[#1D4ED8] dark:text-[#60A5FA] shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">{activeMeta.hint}</p>
        </div>

        {/* Preview Area */}
        <div className="flex-1 overflow-auto p-6 bg-[#F8F9FB] dark:bg-[#0D1016]">
          {activeMeta.binary ? (
            <div className="max-w-xl mx-auto bg-white dark:bg-[#161B24] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 rounded-lg bg-[#EEF4FF] dark:bg-[#1A2742] text-[#2563EB] dark:text-[#60A5FA] flex items-center justify-center shrink-0">
                  <FileText className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="font-serif text-lg font-semibold text-slate-950 dark:text-white">
                    {project.title}
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {format === 'docx'
                      ? 'Документ Microsoft Word / ONLYOFFICE (.docx)'
                      : 'Печатный документ формата A4 (.pdf)'}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                <div className="p-3 rounded-lg bg-[#F8F9FB] dark:bg-[#11151D] border border-slate-200/80 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Сцен</div>
                  <div className="mt-0.5 text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                    {projectStats.scenes}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#F8F9FB] dark:bg-[#11151D] border border-slate-200/80 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Персонажей</div>
                  <div className="mt-0.5 text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                    {projectStats.characters}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#F8F9FB] dark:bg-[#11151D] border border-slate-200/80 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Картинок</div>
                  <div className="mt-0.5 text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                    {projectStats.images}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-[#F8F9FB] dark:bg-[#11151D] border border-slate-200/80 dark:border-slate-800">
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">Слов</div>
                  <div className="mt-0.5 text-lg font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
                    {projectStats.words}
                  </div>
                </div>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-2 text-xs text-slate-600 dark:text-slate-300">
                <div className="font-medium text-slate-800 dark:text-slate-100">
                  В документ войдут следующие разделы:
                </div>
                <ul className="space-y-1.5 list-disc pl-5 text-slate-600 dark:text-slate-400">
                  <li>Титульная шапка: название игры, жанр и синопсис</li>
                  <li>
                    База персонажей ({projectStats.characters}) с мотивацией, тайнами
                    {projectStats.portraits > 0
                      ? ` и загруженными портретами (${projectStats.portraits})`
                      : ''}
                  </li>
                  {projectStats.variables > 0 && (
                    <li>Переменные мира и их стартовые значения ({projectStats.variables})</li>
                  )}
                  <li>
                    Все сцены ({projectStats.scenes}), реплики, примечания, события и выборы игрока (
                    {projectStats.choices})
                  </li>
                  <li className="flex items-center gap-1.5 list-none -ml-5 pt-1 text-slate-700 dark:text-slate-300">
                    <ImageIcon className="w-3.5 h-3.5 text-[#2563EB] dark:text-[#60A5FA] shrink-0" />
                    <span>
                      {projectStats.sceneImages > 0
                        ? `Встроенные иллюстрации в сценах (${projectStats.sceneImages}) с подписями`
                        : 'Импортированные иллюстрации сцен автоматически встраиваются при добавлении'}
                    </span>
                  </li>
                </ul>
              </div>

              {exportError && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 text-xs text-red-700 dark:text-red-300">
                  {exportError}
                </div>
              )}
            </div>
          ) : (
            <pre className="text-xs font-mono leading-relaxed text-slate-800 dark:text-slate-200 whitespace-pre-wrap break-words">
              {textContent}
            </pre>
          )}
        </div>

        {/* Footer Actions + Import */}
        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-[#131720]">
          <div className="flex items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Импорт JSON
            </button>
            {importStatus && (
              <span
                className={`text-xs ${
                  importStatus.type === 'ok'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {importStatus.text}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {!activeMeta.binary && (
              <button
                type="button"
                onClick={handleCopy}
                className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copied ? 'Скопировано' : 'Копировать'}
              </button>
            )}
            <button
              type="button"
              disabled={exporting}
              onClick={handleDownload}
              className="flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
            >
              {exporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              {exporting ? 'Формируем файл...' : `Скачать .${activeMeta.ext}`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
