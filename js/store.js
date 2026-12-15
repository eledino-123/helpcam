// Galerie: Fotos liegen nur auf dem Gerät (IndexedDB), kein Server.
// Eintrag: { id, date, final: Blob, orig: Blob, scene: Blob|null, box, label, tip, edit, w, h }
const DB = 'helpcam', STORE = 'photos';
let dbp = null;
function db() {
  if (!dbp) dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: 'id' });
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
function tx(mode, fn) {
  return db().then((d) => new Promise((res, rej) => {
    const t = d.transaction(STORE, mode);
    const out = fn(t.objectStore(STORE));
    t.oncomplete = () => res(out?.result ?? out);
    t.onerror = () => rej(t.error);
  }));
}
export const putPhoto = (p) => tx('readwrite', (s) => s.put(p));
export const getPhoto = (id) => tx('readonly', (s) => s.get(id));
export const delPhoto = (id) => tx('readwrite', (s) => s.delete(id));
export const clearPhotos = () => tx('readwrite', (s) => s.clear());
export async function listPhotos() {
  const all = await tx('readonly', (s) => s.getAll());
  return all.sort((a, b) => b.date - a.date);
}
