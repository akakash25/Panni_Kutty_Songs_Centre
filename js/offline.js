/* ============================================================
   Offline Audio Storage (IndexedDB) & Network Monitor
   Works on both Web Browsers (HTTPS) and Android APK WebView.
   ============================================================ */

(function () {
  const DB_NAME = 'panni_kutty_offline_audio_v1';
  const STORE_NAME = 'songs';
  const DB_VERSION = 1;

  let dbPromise = null;

  function openDB() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    return dbPromise;
  }

  async function saveSongBlob(song, blob) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put({
        id: song.id,
        title: song.title,
        artist: song.artist,
        size: blob.size,
        savedAt: Date.now(),
        blob
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function getSongBlob(songId) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(songId);
      req.onsuccess = () => resolve(req.result ? req.result.blob : null);
      req.onerror = () => reject(req.error);
    });
  }

  async function deleteSongBlob(songId) {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(songId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function clearAllOffline() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function listSavedMeta() {
    const db = await openDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => {
        const rows = (req.result || []).map((r) => ({
          id: r.id,
          size: r.size || (r.blob ? r.blob.size : 0),
          savedAt: r.savedAt || 0
        }));
        resolve(rows);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async function downloadSongForOffline(song) {
    const res = await fetch(song.src);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const blob = await res.blob();
    await saveSongBlob(song, blob);
    return blob.size;
  }

  function isNetworkPoorOrOffline() {
    if (!navigator.onLine) return { offline: true, reason: 'No internet connection' };
    const conn = navigator.connection || navigator.mozConnection || navigator.webkitConnection;
    if (conn) {
      if (conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g') {
        return { offline: true, reason: `Very slow network (${conn.effectiveType})` };
      }
      if (typeof conn.downlink === 'number' && conn.downlink > 0 && conn.downlink < 0.35) {
        return { offline: true, reason: `Poor network (${conn.downlink} Mbps)` };
      }
    }
    return { offline: false, reason: '' };
  }

  window.OfflineStore = {
    saveSongBlob,
    getSongBlob,
    deleteSongBlob,
    clearAllOffline,
    listSavedMeta,
    downloadSongForOffline,
    isNetworkPoorOrOffline
  };
})();
