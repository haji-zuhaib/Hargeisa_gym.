/**
 * IndexedDB wrapper for Hargeisa Gym.
 *
 * Stores
 *   exercises    reference copy of the program (re-seeded when the app version changes)
 *   completions  { id: "<weekKey>|<dayKey>", weekKey, day, items: [exerciseId], updatedAt }
 *   sessions     { id: "<weekKey>|<dayKey>", weekKey, day, name, date }
 *   weights      { id (auto), kg, date }
 *   settings     { key, value }
 */
import { APP, DAYS } from './data.js';

const DB_NAME = 'HargeisaGymDB';
const DB_VERSION = 2;

const STORES = {
  exercises: { keyPath: 'id' },
  completions: { keyPath: 'id' },
  sessions: { keyPath: 'id' },
  weights: { keyPath: 'id', autoIncrement: true },
  settings: { keyPath: 'key' },
};

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

export class Database {
  constructor() {
    /** @type {IDBDatabase|null} */
    this._db = null;
  }

  async open() {
    this._db = await new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = request.result;
        for (const [name, options] of Object.entries(STORES)) {
          if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, options);
        }
        // v1 stored completions as { id: "Mon", items: [index] } with no week scope.
        // That shape cannot be migrated meaningfully, so start the new weekly log clean.
        if (event.oldVersion > 0 && event.oldVersion < 2) {
          request.transaction.objectStore('completions').clear();
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      request.onblocked = () => reject(new Error('Database upgrade blocked by another tab.'));
    });

    // If another tab upgrades the schema, close so it is not blocked.
    this._db.onversionchange = () => this._db.close();
    await this._seedExercises();
    return this;
  }

  /**
   * Run `work` inside one transaction and resolve with its result once committed.
   * @param {string|string[]} stores
   * @param {'readonly'|'readwrite'} mode
   * @param {(stores: Record<string, IDBObjectStore>) => IDBRequest|Promise<any>|void} work
   */
  _run(stores, mode, work) {
    return new Promise((resolve, reject) => {
      const names = Array.isArray(stores) ? stores : [stores];
      const tx = this._db.transaction(names, mode);
      const map = Object.fromEntries(names.map((n) => [n, tx.objectStore(n)]));
      let result;
      try {
        result = work(map);
      } catch (error) {
        tx.abort();
        reject(error);
        return;
      }
      tx.oncomplete = () => resolve(result instanceof IDBRequest ? result.result : result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error || new Error('Transaction aborted.'));
    });
  }

  getAll(store) { return this._run(store, 'readonly', (s) => s[store].getAll()); }
  get(store, key) { return this._run(store, 'readonly', (s) => s[store].get(key)); }
  put(store, value) { return this._run(store, 'readwrite', (s) => s[store].put(value)); }
  add(store, value) { return this._run(store, 'readwrite', (s) => s[store].add(value)); }
  delete(store, key) { return this._run(store, 'readwrite', (s) => s[store].delete(key)); }

  async getSetting(key, fallback = null) {
    const row = await this.get('settings', key);
    return row ? row.value : fallback;
  }

  setSetting(key, value) { return this.put('settings', { key, value }); }

  async _seedExercises() {
    if ((await this.getSetting('seededVersion')) === APP.version) return;
    await this._run(['exercises', 'settings'], 'readwrite', (s) => {
      s.exercises.clear();
      for (const day of DAYS) {
        day.exercises.forEach((e, order) => s.exercises.put({
          id: e.id, day: day.key, dayName: day.name, order, name: e.name, muscle: e.muscle,
          setsReps: e.sets, image: e.image, instructions: e.how, tip: e.cue,
        }));
      }
      s.settings.put({ key: 'seededVersion', value: APP.version });
    });
  }

  // ── Backup / restore ─────────────────────────────────────────────────────
  async exportAll() {
    const [completions, sessions, weights, settings] = await Promise.all(
      ['completions', 'sessions', 'weights', 'settings'].map((s) => this.getAll(s)),
    );
    return {
      app: APP.name,
      version: APP.backupSchema,
      exportedAt: new Date().toISOString(),
      completions,
      sessions,
      weights,
      settings: settings.filter((row) => row.key !== 'seededVersion'),
    };
  }

  /**
   * Merge a backup into the database. Returns how many records were added.
   * Throws a user-readable Error when the file is not a valid backup.
   */
  async importAll(payload) {
    if (!isObject(payload) || payload.app !== APP.name) {
      throw new Error('This is not a Hargeisa Gym backup file.');
    }

    const valid = {
      completions: (payload.completions ?? []).filter((c) => isObject(c)
        && typeof c.id === 'string' && typeof c.weekKey === 'string' && Array.isArray(c.items)),
      sessions: (payload.sessions ?? []).filter((s) => isObject(s)
        && typeof s.id === 'string' && !Number.isNaN(Date.parse(s.date))),
      weights: (payload.weights ?? []).filter((w) => isObject(w)
        && Number.isFinite(w.kg) && !Number.isNaN(Date.parse(w.date))),
      settings: (payload.settings ?? []).filter((s) => isObject(s)
        && typeof s.key === 'string' && s.key !== 'seededVersion'),
    };

    const existing = await this.getAll('weights');
    const seen = new Set(existing.map((w) => `${w.date}|${w.kg}`));
    const newWeights = valid.weights.filter((w) => !seen.has(`${w.date}|${w.kg}`));

    await this._run(['completions', 'sessions', 'weights', 'settings'], 'readwrite', (s) => {
      valid.completions.forEach((c) => s.completions.put(c));
      valid.sessions.forEach((x) => s.sessions.put(x));
      // Drop the old auto-increment key so entries from another device never overwrite local ones.
      newWeights.forEach(({ kg, date }) => s.weights.add({ kg, date }));
      valid.settings.forEach((x) => s.settings.put(x));
    });

    return {
      completions: valid.completions.length,
      sessions: valid.sessions.length,
      weights: newWeights.length,
    };
  }
}
