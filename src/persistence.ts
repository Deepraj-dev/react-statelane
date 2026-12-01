import type { Snapshot, StatePatch, Store } from "./index.js";
import { createStateCopier, readOwnField, stateEntries } from "./state.js";

export interface StateStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export type PersistPhase = "read" | "restore" | "write";

export interface PersistOptions<State extends object, Key extends Extract<keyof State, string>> {
  key: string;
  keys: readonly Key[];
  version: number;
  storage: () => StateStorage;
  parse: (data: unknown) => StatePatch<Pick<State, NoInfer<Key>>>;
  migrate?: (data: unknown, fromVersion: number) => unknown;
  /** Listen for matching storage events from other tabs when using browser storage. */
  syncTabs?: boolean;
  onError?: (error: unknown, phase: PersistPhase) => void;
}

function isVersion(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function readEnvelope(raw: string): { version: number; state: unknown } {
  const fields = new Map(stateEntries(JSON.parse(raw)));
  const version = fields.get("version");
  if (!isVersion(version) || !fields.has("state")) throw new Error("Invalid persisted state envelope");
  return { version, state: fields.get("state") };
}

/** Restore and track selected confirmed fields. The returned function stops tracking. */
export function persistStore<State extends object, Key extends Extract<keyof State, string>>(
  store: Store<State>,
  options: PersistOptions<State, Key>,
): () => void {
  const { key, version, parse, migrate, onError, syncTabs } = options;
  if (!isVersion(version)) throw new TypeError("Persistence version must be a nonnegative safe integer");
  const keys = new Set<string>(options.keys);
  const stop = () => {};

  let storage: StateStorage;
  let raw: string | null;
  try {
    storage = options.storage();
    raw = storage.getItem(key);
  } catch (error) {
    onError?.(error, "read");
    return stop;
  }

  function parseFields(saved: ReturnType<typeof readEnvelope>) {
    if (saved.version < version && !migrate) throw new Error("No migration exists for the persisted state version");
    const data = saved.version < version ? migrate!(saved.state, saved.version) : saved.state;
    return stateEntries(parse(data)).filter(([field]) => keys.has(field));
  }

  const newerVersion = () => new Error("Persisted state was written by a newer version");
  let migrated = false;
  if (raw !== null) {
    try {
      const saved = readEnvelope(raw);
      if (saved.version > version) {
        onError?.(newerVersion(), "restore");
        return stop;
      }
      const fields = parseFields(saved);
      store.commit(Object.fromEntries(fields) as StatePatch<State>);
      migrated = saved.version < version;
    } catch (error) {
      onError?.(error, "restore");
    }
  }

  function serialize(values: object): string {
    const fields = [...keys].filter((field) => Object.hasOwn(values, field));
    const state = Object.fromEntries(fields.map((field) => [field, (values as Record<string, unknown>)[field]]));
    return JSON.stringify({ version, state });
  }

  let lastSaved = migrated ? raw : serialize(store.getConfirmedSnapshot());
  let observedRaw = raw;
  const browser = syncTabs && typeof window !== "undefined" ? window : undefined;
  const validateFields = browser ? createStateCopier() : undefined;

  function isUnwritable(raw: string | null): boolean {
    if (raw === null) return false;
    try {
      return readEnvelope(raw).version > version;
    } catch {
      // A later valid local update can replace a malformed envelope.
      return false;
    }
  }

  function save(snapshot: Snapshot<State>): void {
    try {
      const encoded = serialize(snapshot);
      if (encoded === lastSaved) return;
      if (browser && isUnwritable(storage.getItem(key))) return;
      storage.setItem(key, encoded);
      lastSaved = encoded;
      observedRaw = encoded;
    } catch (error) {
      onError?.(error, "write");
    }
  }

  function restoreFromTab(event: StorageEvent): void {
    if (event.storageArea !== storage || (event.key !== key && event.key !== null)) return;
    let currentRaw: string | null;
    try {
      // The queued event may describe a value another tab already replaced.
      currentRaw = storage.getItem(key);
    } catch (error) {
      onError?.(error, "read");
      return;
    }
    if (currentRaw === observedRaw) return;
    observedRaw = currentRaw;
    const current = store.getConfirmedSnapshot() as Record<string, unknown>;
    if (currentRaw === null) {
      lastSaved = serialize(current);
      return;
    }
    const previousSaved = lastSaved;
    try {
      const saved = readEnvelope(currentRaw);
      if (saved.version > version) throw newerVersion();
      const fields = validateFields!(Object.fromEntries(parseFields(saved))).filter(([field, value]) =>
        JSON.stringify(value) !== JSON.stringify(readOwnField(current, field)));
      const patch = Object.fromEntries(fields);
      // Set the expected baseline before subscribers run, so an echo is skipped and a
      // reentrant local update still gets persisted.
      lastSaved = serialize({ ...current, ...patch });
      if (fields.length > 0) store.commit(patch as StatePatch<State>);
    } catch (error) {
      lastSaved = previousSaved;
      onError?.(error, "restore");
    }
  }

  const unsubscribe = store.subscribeConfirmed(save);
  browser?.addEventListener("storage", restoreFromTab);
  if (migrated) save(store.getConfirmedSnapshot());
  return () => {
    unsubscribe();
    browser?.removeEventListener("storage", restoreFromTab);
  };
}
