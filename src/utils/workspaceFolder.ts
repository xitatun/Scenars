import { Project } from '../types/scenario';

export interface WorkspaceBackupPayload {
  projects: Project[];
  activeProjectId: string;
  selectedSceneByProject?: Record<string, string>;
}

export interface RestoreSnapshot {
  id: string;
  createdAt: number;
  reason: string;
  activeProjectTitle: string;
  projectCount: number;
  sceneCount: number;
  payload: WorkspaceBackupPayload;
}

export interface FolderProjectFile {
  fileName: string;
  projectId: string | null;
  title: string;
  genre: string;
  sceneCount: number;
  updatedAt: number;
  sizeBytes: number;
  rawText?: string;
}

// Browser File System Access API minimal typings (not always included in TS DOM lib)
export interface FSPermissionDescriptor {
  mode?: 'read' | 'readwrite';
}

export interface FSFileHandle {
  kind: 'file';
  name: string;
  getFile(): Promise<File>;
  createWritable(): Promise<{
    write(data: string | Blob | BufferSource): Promise<void>;
    close(): Promise<void>;
  }>;
}

export interface FSDirectoryHandle {
  kind: 'directory';
  name: string;
  values(): AsyncIterableIterator<FSFileHandle | FSDirectoryHandle>;
  getFileHandle(name: string, options?: { create?: boolean }): Promise<FSFileHandle>;
  queryPermission?(descriptor?: FSPermissionDescriptor): Promise<'granted' | 'denied' | 'prompt'>;
  requestPermission?(descriptor?: FSPermissionDescriptor): Promise<'granted' | 'denied' | 'prompt'>;
}

type WindowWithFS = Window & {
  showDirectoryPicker?: (options?: {
    id?: string;
    mode?: 'read' | 'readwrite';
    startIn?: string;
  }) => Promise<FSDirectoryHandle>;
};

const DB_NAME = 'scenarium_local_vault_v1';
const DB_VERSION = 1;
const STORE_KV = 'kv';
const STORE_SNAPSHOTS = 'snapshots';
const KEY_WORKSPACE = 'latest_workspace';
const KEY_FOLDER_HANDLE = 'working_folder_handle';
const MAX_SNAPSHOTS = 12;

function openVaultDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_KV)) {
          db.createObjectStore(STORE_KV);
        }
        if (!db.objectStoreNames.contains(STORE_SNAPSHOTS)) {
          db.createObjectStore(STORE_SNAPSHOTS, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveWorkspaceToVault(payload: WorkspaceBackupPayload): Promise<boolean> {
  const db = await openVaultDB();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_KV, 'readwrite');
      tx.objectStore(STORE_KV).put(
        { savedAt: Date.now(), payload },
        KEY_WORKSPACE
      );
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

export async function loadWorkspaceFromVault(): Promise<{
  savedAt: number;
  payload: WorkspaceBackupPayload;
} | null> {
  const db = await openVaultDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_KV, 'readonly');
      const req = tx.objectStore(STORE_KV).get(KEY_WORKSPACE);
      req.onsuccess = () => {
        const res = req.result as { savedAt: number; payload: WorkspaceBackupPayload } | undefined;
        if (res && res.payload && Array.isArray(res.payload.projects) && res.payload.projects.length > 0) {
          resolve(res);
        } else {
          resolve(null);
        }
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveRestoreSnapshot(
  payload: WorkspaceBackupPayload,
  reason: string
): Promise<RestoreSnapshot | null> {
  const db = await openVaultDB();
  if (!db) return null;

  const active =
    payload.projects.find((p) => p.id === payload.activeProjectId) ?? payload.projects[0];
  const snapshot: RestoreSnapshot = {
    id: `snap_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    createdAt: Date.now(),
    reason,
    activeProjectTitle: active?.title || 'Без названия',
    projectCount: payload.projects.length,
    sceneCount: payload.projects.reduce((acc, p) => acc + p.scenes.length, 0),
    payload: JSON.parse(JSON.stringify(payload)),
  };

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SNAPSHOTS, 'readwrite');
      const store = tx.objectStore(STORE_SNAPSHOTS);
      store.put(snapshot);

      const getAllReq = store.getAll();
      getAllReq.onsuccess = () => {
        const all = (getAllReq.result as RestoreSnapshot[]).sort(
          (a, b) => b.createdAt - a.createdAt
        );
        for (const extra of all.slice(MAX_SNAPSHOTS)) {
          store.delete(extra.id);
        }
      };

      tx.oncomplete = () => resolve(snapshot);
      tx.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function listRestoreSnapshots(): Promise<RestoreSnapshot[]> {
  const db = await openVaultDB();
  if (!db) return [];
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SNAPSHOTS, 'readonly');
      const req = tx.objectStore(STORE_SNAPSHOTS).getAll();
      req.onsuccess = () => {
        const list = (req.result as RestoreSnapshot[]) ?? [];
        resolve(list.sort((a, b) => b.createdAt - a.createdAt));
      };
      req.onerror = () => resolve([]);
    } catch {
      resolve([]);
    }
  });
}

export async function deleteRestoreSnapshot(id: string): Promise<void> {
  const db = await openVaultDB();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_SNAPSHOTS, 'readwrite');
      tx.objectStore(STORE_SNAPSHOTS).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

// --- Working Folder Handle Persistence ---

export function supportsNativeDirectoryPicker(): boolean {
  return typeof window !== 'undefined' && typeof (window as WindowWithFS).showDirectoryPicker === 'function';
}

export async function persistFolderHandle(handle: FSDirectoryHandle | null): Promise<void> {
  const db = await openVaultDB();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_KV, 'readwrite');
      const store = tx.objectStore(STORE_KV);
      if (handle) store.put(handle, KEY_FOLDER_HANDLE);
      else store.delete(KEY_FOLDER_HANDLE);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

export async function loadPersistedFolderHandle(): Promise<FSDirectoryHandle | null> {
  const db = await openVaultDB();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_KV, 'readonly');
      const req = tx.objectStore(STORE_KV).get(KEY_FOLDER_HANDLE);
      req.onsuccess = () => {
        const val = req.result as FSDirectoryHandle | undefined;
        resolve(val && val.kind === 'directory' ? val : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function queryFolderPermission(
  handle: FSDirectoryHandle
): Promise<'granted' | 'denied' | 'prompt'> {
  try {
    if (typeof handle.queryPermission === 'function') {
      return await handle.queryPermission({ mode: 'readwrite' });
    }
    return 'granted';
  } catch {
    return 'prompt';
  }
}

export async function requestFolderPermission(
  handle: FSDirectoryHandle
): Promise<'granted' | 'denied' | 'prompt'> {
  try {
    if (typeof handle.requestPermission === 'function') {
      return await handle.requestPermission({ mode: 'readwrite' });
    }
    return 'granted';
  } catch {
    return 'denied';
  }
}

export async function pickWorkingDirectory(): Promise<
  | { status: 'ok'; handle: FSDirectoryHandle }
  | { status: 'cancelled' }
  | { status: 'unsupported'; reason: string }
> {
  const picker = (window as WindowWithFS).showDirectoryPicker;
  if (typeof picker !== 'function') {
    return {
      status: 'unsupported',
      reason:
        'Ваш браузер не поддерживает прямую запись в локальную папку. Вы можете открывать файлы из папки и сохранять проекты на диск кнопками ниже.',
    };
  }

  try {
    const handle = await picker({
      id: 'scenarium-workspace',
      mode: 'readwrite',
    });
    return { status: 'ok', handle };
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      return { status: 'cancelled' };
    }
    if (err instanceof DOMException && err.name === 'SecurityError') {
      return {
        status: 'unsupported',
        reason:
          'Прямой доступ к папке заблокирован песочницей встроенного окна. Используйте загрузку файлов из папки и сохранение резервного файла ниже — локальное хранилище IndexedDB также активно.',
      };
    }
    return {
      status: 'unsupported',
      reason:
        err instanceof Error
          ? err.message
          : 'Не удалось подключить папку напрямую.',
    };
  }
}

export function buildProjectFileName(project: Project): string {
  const safeBase =
    project.title
      .toLowerCase()
      .replace(/[^a-zа-яё0-9]+/gi, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48) || 'scenario';
  const suffix = project.id.slice(-6).replace(/[^a-z0-9]/gi, '') || 'proj';
  return `${safeBase}_${suffix}.scenarium.json`;
}

export function parseProjectFromJsonText(
  jsonText: string
): { ok: true; project: Project } | { ok: false; error: string } {
  try {
    const parsed = JSON.parse(jsonText);
    const candidate: Project | undefined = parsed?.project ?? parsed;
    if (
      !candidate ||
      typeof candidate.title !== 'string' ||
      !Array.isArray(candidate.scenes) ||
      !Array.isArray(candidate.characters) ||
      !Array.isArray(candidate.variables)
    ) {
      return { ok: false, error: 'Файл не соответствует формату проекта Сценариум.' };
    }
    return { ok: true, project: candidate };
  } catch {
    return { ok: false, error: 'Не удалось прочитать JSON-файл.' };
  }
}

export async function writeProjectToDirectory(
  dirHandle: FSDirectoryHandle,
  project: Project
): Promise<string> {
  const fileName = buildProjectFileName(project);
  const fileHandle = await dirHandle.getFileHandle(fileName, { create: true });
  const writable = await fileHandle.createWritable();
  const payload = JSON.stringify(
    {
      format: 'scenarium-project-v1',
      exportedAt: new Date().toISOString(),
      project,
    },
    null,
    2
  );
  await writable.write(payload);
  await writable.close();
  return fileName;
}

export async function writeFullWorkspaceToDirectory(
  dirHandle: FSDirectoryHandle,
  workspace: WorkspaceBackupPayload
): Promise<string[]> {
  const written: string[] = [];
  for (const proj of workspace.projects) {
    const name = await writeProjectToDirectory(dirHandle, proj);
    written.push(name);
  }
  const backupHandle = await dirHandle.getFileHandle('_scenarium_all_projects.json', {
    create: true,
  });
  const writable = await backupHandle.createWritable();
  await writable.write(
    JSON.stringify(
      {
        format: 'scenarium-workspace-v1',
        exportedAt: new Date().toISOString(),
        workspace,
      },
      null,
      2
    )
  );
  await writable.close();
  return written;
}

export async function listProjectsInDirectory(
  dirHandle: FSDirectoryHandle
): Promise<FolderProjectFile[]> {
  const results: FolderProjectFile[] = [];
  for await (const entry of dirHandle.values()) {
    if (entry.kind !== 'file') continue;
    if (!entry.name.toLowerCase().endsWith('.json')) continue;
    if (entry.name === '_scenarium_all_projects.json') continue;
    try {
      const file = await entry.getFile();
      const text = await file.text();
      const parsed = parseProjectFromJsonText(text);
      if (parsed.ok) {
        results.push({
          fileName: entry.name,
          projectId: parsed.project.id ?? null,
          title: parsed.project.title || entry.name,
          genre: parsed.project.genre || '',
          sceneCount: parsed.project.scenes.length,
          updatedAt: parsed.project.updatedAt || file.lastModified,
          sizeBytes: file.size,
        });
      }
    } catch {
      // Skip unreadable JSON files
    }
  }
  return results.sort((a, b) => b.updatedAt - a.updatedAt);
}

export async function readFileTextFromDirectory(
  dirHandle: FSDirectoryHandle,
  fileName: string
): Promise<string> {
  const fileHandle = await dirHandle.getFileHandle(fileName);
  const file = await fileHandle.getFile();
  return file.text();
}

export async function readProjectsFromFileList(
  files: FileList
): Promise<FolderProjectFile[]> {
  const results: FolderProjectFile[] = [];
  for (const file of Array.from(files)) {
    if (!file.name.toLowerCase().endsWith('.json')) continue;
    if (file.name === '_scenarium_all_projects.json') continue;
    try {
      const text = await file.text();
      const parsed = parseProjectFromJsonText(text);
      if (parsed.ok) {
        results.push({
          fileName: file.name,
          projectId: parsed.project.id ?? null,
          title: parsed.project.title || file.name,
          genre: parsed.project.genre || '',
          sceneCount: parsed.project.scenes.length,
          updatedAt: parsed.project.updatedAt || file.lastModified,
          sizeBytes: file.size,
          rawText: text,
        });
      }
    } catch {
      // ignore non-project files
    }
  }
  return results.sort((a, b) => b.updatedAt - a.updatedAt);
}

export function downloadProjectFile(project: Project): void {
  const fileName = buildProjectFileName(project);
  const payload = JSON.stringify(
    {
      format: 'scenarium-project-v1',
      exportedAt: new Date().toISOString(),
      project,
    },
    null,
    2
  );
  const blob = new Blob([payload], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
