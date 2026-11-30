import type { Snapshot, StatePatch, Store } from "./index.js";
import { stateEntries } from "./state.js";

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
  const { key, version, parse, migrate, onError } = options;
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

  let migrated = false;
  if (raw !== null) {
    try {
      const saved = readEnvelope(raw);
      if (saved.version > version) {
        onError?.(new Error("Persisted state was written by a newer version"), "restore");
        return stop;
      }
      let data = saved.state;
      if (saved.version < version) {
        if (!migrate) throw new Error("No migration exists for the persisted state version");
        data = migrate(data, saved.version);
      }
      const fields = stateEntries(parse(data)).filter(([field]) => keys.has(field));
      store.commit(Object.fromEntries(fields) as StatePatch<State>);
      migrated = saved.version < version;
    } catch (error) {
      onError?.(error, "restore");
    }
  }

  function serialize(snapshot: Snapshot<State>): string {
    const values = snapshot as Record<string, unknown>;
    const fields = [...keys].filter((field) => Object.hasOwn(values, field));
    const state = Object.fromEntries(fields.map((field) => [field, values[field]]));
    return JSON.stringify({ version, state });
  }

  let lastSaved = migrated ? raw : serialize(store.getConfirmedSnapshot());
  function save(snapshot: Snapshot<State>): void {
    try {
      const encoded = serialize(snapshot);
      if (encoded === lastSaved) return;
      storage.setItem(key, encoded);
      lastSaved = encoded;
    } catch (error) {
      onError?.(error, "write");
    }
  }

  const unsubscribe = store.subscribeConfirmed(save);
  if (migrated) save(store.getConfirmedSnapshot());
  return unsubscribe;
}
