import { useCallback, useEffect, useRef, useState } from 'react';
import { Project } from '../types/scenario';
import {
  deleteRestoreSnapshot,
  downloadProjectFile,
  FSDirectoryHandle,
  FolderProjectFile,
  listProjectsInDirectory,
  listRestoreSnapshots,
  loadPersistedFolderHandle,
  persistFolderHandle,
  pickWorkingDirectory,
  queryFolderPermission,
  readFileTextFromDirectory,
  readProjectsFromFileList,
  requestFolderPermission,
  RestoreSnapshot,
  saveRestoreSnapshot,
  supportsNativeDirectoryPicker,
  WorkspaceBackupPayload,
  writeFullWorkspaceToDirectory,
  writeProjectToDirectory,
} from '../utils/workspaceFolder';

export type FolderConnectionStatus =
  | 'disconnected'
  | 'needs_permission'
  | 'connected'
  | 'syncing'
  | 'error';

const AUTO_SYNC_PREF_KEY = 'scenarium_folder_autosync_v1';

export function useWorkspaceFolder(options: {
  workspace: WorkspaceBackupPayload;
  activeProject: Project;
  onOpenProjectJson: (jsonText: string, mode: 'upsert' | 'copy') => { ok: boolean; error?: string };
  onRestoreWorkspace: (payload: WorkspaceBackupPayload) => void;
}) {
  const { workspace, activeProject, onOpenProjectJson, onRestoreWorkspace } = options;

  const [dirHandle, setDirHandle] = useState<FSDirectoryHandle | null>(null);
  const [folderName, setFolderName] = useState<string | null>(null);
  const [status, setStatus] = useState<FolderConnectionStatus>('disconnected');
  const [lastSyncedAt, setLastSyncedAt] = useState<number | null>(null);
  const [folderNotice, setFolderNotice] = useState<string | null>(null);
  const [folderError, setFolderError] = useState<string | null>(null);
  const [folderFiles, setFolderFiles] = useState<FolderProjectFile[]>([]);
  const [isFallbackFolder, setIsFallbackFolder] = useState(false);
  const [snapshots, setSnapshots] = useState<RestoreSnapshot[]>([]);
  const [autoSync, setAutoSyncState] = useState<boolean>(() => {
    try {
      return localStorage.getItem(AUTO_SYNC_PREF_KEY) !== 'false';
    } catch {
      return true;
    }
  });

  const latestWorkspaceRef = useRef(workspace);
  latestWorkspaceRef.current = workspace;
  const latestActiveRef = useRef(activeProject);
  latestActiveRef.current = activeProject;
  const lastAutoSnapshotRef = useRef<number>(Date.now());
  const isFirstWorkspaceRunRef = useRef(true);

  const setAutoSync = useCallback((enabled: boolean) => {
    setAutoSyncState(enabled);
    try {
      localStorage.setItem(AUTO_SYNC_PREF_KEY, enabled ? 'true' : 'false');
    } catch {
      // ignore
    }
  }, []);

  const refreshSnapshots = useCallback(async () => {
    const list = await listRestoreSnapshots();
    setSnapshots(list);
  }, []);

  const refreshFolderFiles = useCallback(async (handle: FSDirectoryHandle) => {
    try {
      const files = await listProjectsInDirectory(handle);
      setFolderFiles(files);
    } catch {
      // ignore scan error
    }
  }, []);

  // On mount: load persisted folder handle + IndexedDB restore snapshots
  useEffect(() => {
    let active = true;
    (async () => {
      await refreshSnapshots();
      const savedHandle = await loadPersistedFolderHandle();
      if (!active || !savedHandle) return;
      setDirHandle(savedHandle);
      setFolderName(savedHandle.name);
      const perm = await queryFolderPermission(savedHandle);
      if (!active) return;
      if (perm === 'granted') {
        setStatus('connected');
        await refreshFolderFiles(savedHandle);
      } else {
        setStatus('needs_permission');
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshFolderFiles, refreshSnapshots]);

  const syncFolderNow = useCallback(
    async (explicitHandle?: FSDirectoryHandle) => {
      const handle = explicitHandle ?? dirHandle;
      if (!handle) return false;
      setStatus('syncing');
      setFolderError(null);
      try {
        await writeFullWorkspaceToDirectory(handle, latestWorkspaceRef.current);
        setLastSyncedAt(Date.now());
        setStatus('connected');
        await refreshFolderFiles(handle);
        return true;
      } catch (err) {
        setStatus('error');
        setFolderError(
          err instanceof Error
            ? `Не удалось записать в папку: ${err.message}`
            : 'Не удалось синхронизировать файлы с рабочей папкой.'
        );
        return false;
      }
    },
    [dirHandle, refreshFolderFiles]
  );

  // Auto-sync active project into the connected folder whenever workspace changes (debounced)
  useEffect(() => {
    if (isFirstWorkspaceRunRef.current) {
      isFirstWorkspaceRunRef.current = false;
      return;
    }

    // Periodic IndexedDB restore point every 5 minutes during active editing
    const now = Date.now();
    if (now - lastAutoSnapshotRef.current > 5 * 60 * 1000) {
      lastAutoSnapshotRef.current = now;
      void saveRestoreSnapshot(workspace, 'Автоснимок при работе').then(() => refreshSnapshots());
    }

    if (!dirHandle || !autoSync || (status !== 'connected' && status !== 'syncing')) {
      return;
    }

    const timer = window.setTimeout(async () => {
      try {
        setStatus('syncing');
        await writeProjectToDirectory(dirHandle, latestActiveRef.current);
        setLastSyncedAt(Date.now());
        setStatus('connected');
        setFolderError(null);
        await refreshFolderFiles(dirHandle);
      } catch {
        setStatus('error');
        setFolderError('Не удалось выполнить автозапись в рабочую папку. Проверьте права доступа.');
      }
    }, 900);

    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [workspace, dirHandle, autoSync]);

  const chooseWorkingFolder = useCallback(async () => {
    setFolderError(null);
    setFolderNotice(null);
    const result = await pickWorkingDirectory();
    if (result.status === 'cancelled') return { ok: false as const, cancelled: true };

    if (result.status === 'unsupported') {
      setFolderNotice(result.reason);
      return { ok: false as const, unsupported: true, reason: result.reason };
    }

    const handle = result.handle;
    setDirHandle(handle);
    setFolderName(handle.name);
    setIsFallbackFolder(false);
    await persistFolderHandle(handle);
    await syncFolderNow(handle);
    setFolderNotice(
      `Рабочая папка «${handle.name}» подключена. Проекты сохраняются туда автоматически.`
    );
    return { ok: true as const };
  }, [syncFolderNow]);

  const reconnectFolderPermission = useCallback(async () => {
    if (!dirHandle) return;
    setFolderError(null);
    const perm = await requestFolderPermission(dirHandle);
    if (perm === 'granted') {
      setStatus('connected');
      await syncFolderNow(dirHandle);
      setFolderNotice(`Доступ к рабочей папке «${dirHandle.name}» восстановлен.`);
    } else {
      setFolderError('Браузер не получил разрешение на запись в папку.');
    }
  }, [dirHandle, syncFolderNow]);

  const disconnectWorkingFolder = useCallback(async () => {
    setDirHandle(null);
    setFolderName(null);
    setFolderFiles([]);
    setIsFallbackFolder(false);
    setStatus('disconnected');
    setLastSyncedAt(null);
    setFolderError(null);
    setFolderNotice(null);
    await persistFolderHandle(null);
  }, []);

  const openFileFromWorkingFolder = useCallback(
    async (file: FolderProjectFile) => {
      setFolderError(null);
      setFolderNotice(null);
      try {
        // Save a quick safety snapshot before opening an external project file
        await saveRestoreSnapshot(
          latestWorkspaceRef.current,
          `Перед открытием «${file.title}»`
        );
        await refreshSnapshots();

        let text = file.rawText;
        if (!text && dirHandle) {
          text = await readFileTextFromDirectory(dirHandle, file.fileName);
        }
        if (!text) {
          setFolderError('Не удалось прочитать содержимое файла.');
          return { ok: false as const };
        }
        const res = onOpenProjectJson(text, 'upsert');
        if (res.ok) {
          setFolderNotice(`Открыт файл «${file.fileName}» из рабочей папки.`);
          return { ok: true as const };
        }
        setFolderError(res.error ?? 'Ошибка чтения файла проекта.');
        return { ok: false as const };
      } catch (err) {
        setFolderError(
          err instanceof Error
            ? `Ошибка открытия файла: ${err.message}`
            : 'Не удалось открыть файл из папки.'
        );
        return { ok: false as const };
      }
    },
    [dirHandle, onOpenProjectJson, refreshSnapshots]
  );

  const loadFilesFromFallbackFolder = useCallback(async (fileList: FileList) => {
    setFolderError(null);
    const items = await readProjectsFromFileList(fileList);
    if (items.length === 0) {
      setFolderError(
        'В выбранной папке не найдено файлов проектов Сценариум (.scenarium.json или .json).'
      );
      return;
    }
    const firstPath = (fileList[0] as File & { webkitRelativePath?: string })?.webkitRelativePath;
    const inferredName = firstPath ? firstPath.split('/')[0] : 'Выбранные файлы';
    setFolderName(inferredName);
    setIsFallbackFolder(true);
    setFolderFiles(items);
    setFolderNotice(
      `Найдено проектов в «${inferredName}»: ${items.length}. Нажмите «Открыть», чтобы работать с любым файлом.`
    );
  }, []);

  const createManualSnapshot = useCallback(async () => {
    await saveRestoreSnapshot(latestWorkspaceRef.current, 'Ручная точка восстановления');
    await refreshSnapshots();
    setFolderNotice('Точка восстановления сохранена в локальном хранилище.');
  }, [refreshSnapshots]);

  const restoreFromSnapshot = useCallback(
    async (snapshot: RestoreSnapshot) => {
      await saveRestoreSnapshot(
        latestWorkspaceRef.current,
        'Автосохранение перед откатом'
      );
      onRestoreWorkspace(snapshot.payload);
      await refreshSnapshots();
      setFolderNotice(`Восстановлено состояние «${snapshot.activeProjectTitle}».`);
    },
    [onRestoreWorkspace, refreshSnapshots]
  );

  const removeSnapshot = useCallback(
    async (id: string) => {
      await deleteRestoreSnapshot(id);
      await refreshSnapshots();
    },
    [refreshSnapshots]
  );

  const saveActiveProjectToDisk = useCallback(() => {
    downloadProjectFile(latestActiveRef.current);
  }, []);

  return {
    supportsNativePicker: supportsNativeDirectoryPicker(),
    folderName,
    status,
    autoSync,
    setAutoSync,
    lastSyncedAt,
    folderFiles,
    isFallbackFolder,
    folderNotice,
    folderError,
    snapshots,
    chooseWorkingFolder,
    reconnectFolderPermission,
    disconnectWorkingFolder,
    syncFolderNow,
    openFileFromWorkingFolder,
    loadFilesFromFallbackFolder,
    createManualSnapshot,
    restoreFromSnapshot,
    removeSnapshot,
    saveActiveProjectToDisk,
  };
}
