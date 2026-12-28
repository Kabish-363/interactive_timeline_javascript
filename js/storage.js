/**
 * CHRONICA — Storage Helpers (localStorage & sessionStorage)
 * Persists bookmarks, reading progress, personal notes, custom events, and UI preferences.
 */

const KEYS = {
  bookmarks: "chronica_bookmarks_v1",
  readIds: "chronica_read_v1",
  notes: "chronica_notes_v1",
  customEvents: "chronica_custom_events_v1",
  prefs: "chronica_prefs_v1",
};

const DEFAULT_PREFS = {
  soundEnabled: false,
  view: "spine",
  sort: "asc",
};

function safeRead(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function safeWrite(key, value) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export class ChronicaStorage {
  getBookmarks() {
    const list = safeRead(KEYS.bookmarks, []);
    return new Set(Array.isArray(list) ? list : []);
  }

  toggleBookmark(id) {
    const set = this.getBookmarks();
    const added = !set.has(id);
    if (added) set.add(id);
    else set.delete(id);
    safeWrite(KEYS.bookmarks, [...set]);
    return { added, count: set.size, set };
  }

  getReadIds() {
    const list = safeRead(KEYS.readIds, []);
    return new Set(Array.isArray(list) ? list : []);
  }

  setRead(id, isRead) {
    const set = this.getReadIds();
    if (isRead) set.add(id);
    else set.delete(id);
    safeWrite(KEYS.readIds, [...set]);
    return { isRead, count: set.size, set };
  }

  getNotes() {
    const map = safeRead(KEYS.notes, {});
    return map && typeof map === "object" ? map : {};
  }

  getNote(id) {
    return this.getNotes()[id] || "";
  }

  saveNote(id, text) {
    const notes = this.getNotes();
    const trimmed = String(text || "").trim();
    if (trimmed) notes[id] = trimmed;
    else delete notes[id];
    safeWrite(KEYS.notes, notes);
    return notes;
  }

  getCustomEvents() {
    const list = safeRead(KEYS.customEvents, []);
    return Array.isArray(list) ? list : [];
  }

  addCustomEvent(eventObj) {
    const list = this.getCustomEvents();
    list.push(eventObj);
    safeWrite(KEYS.customEvents, list);
    return list;
  }

  addCustomEventsBulk(eventArray) {
    const list = this.getCustomEvents();
    const existingIds = new Set(list.map((e) => e.id));
    let added = 0;
    for (const ev of eventArray) {
      if (!existingIds.has(ev.id)) {
        list.push(ev);
        existingIds.add(ev.id);
        added++;
      }
    }
    safeWrite(KEYS.customEvents, list);
    return { added, total: list.length };
  }

  deleteCustomEvent(id) {
    const list = this.getCustomEvents().filter((e) => e.id !== id);
    safeWrite(KEYS.customEvents, list);
    // Clean up orphaned bookmark/read/note
    const bm = this.getBookmarks();
    bm.delete(id);
    safeWrite(KEYS.bookmarks, [...bm]);
    const rd = this.getReadIds();
    rd.delete(id);
    safeWrite(KEYS.readIds, [...rd]);
    const notes = this.getNotes();
    delete notes[id];
    safeWrite(KEYS.notes, notes);
    return list;
  }

  getPrefs() {
    return { ...DEFAULT_PREFS, ...safeRead(KEYS.prefs, {}) };
  }

  updatePrefs(partial) {
    const next = { ...this.getPrefs(), ...partial };
    safeWrite(KEYS.prefs, next);
    return next;
  }

  exportSnapshot() {
    return {
      app: "Chronica — Interactive Atlas of World History",
      exportedAt: new Date().toISOString(),
      bookmarks: [...this.getBookmarks()],
      readIds: [...this.getReadIds()],
      notes: this.getNotes(),
      customEvents: this.getCustomEvents(),
      prefs: this.getPrefs(),
    };
  }

  importSnapshot(snapshot) {
    if (!snapshot || typeof snapshot !== "object") {
      throw new Error("Invalid backup file format.");
    }
    if (Array.isArray(snapshot.bookmarks)) {
      safeWrite(KEYS.bookmarks, snapshot.bookmarks);
    }
    if (Array.isArray(snapshot.readIds)) {
      safeWrite(KEYS.readIds, snapshot.readIds);
    }
    if (snapshot.notes && typeof snapshot.notes === "object") {
      safeWrite(KEYS.notes, snapshot.notes);
    }
    if (Array.isArray(snapshot.customEvents)) {
      safeWrite(KEYS.customEvents, snapshot.customEvents);
    }
    if (snapshot.prefs && typeof snapshot.prefs === "object") {
      safeWrite(KEYS.prefs, { ...DEFAULT_PREFS, ...snapshot.prefs });
    }
  }

  resetAll() {
    Object.values(KEYS).forEach((k) => {
      try {
        window.localStorage.removeItem(k);
      } catch {
        // ignore
      }
    });
  }
}

export const storage = new ChronicaStorage();
