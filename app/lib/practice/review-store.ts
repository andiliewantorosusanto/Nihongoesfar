import { wordKey, type Card } from './review';

// Keep imports atomic and preserve existing schedules when a backup overlaps the deck.
export type Change = { add: Card[] } | { update: Card } | { remove: string };
export async function accessDeck(change?: Change) {
  const db = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('nihongo-review', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('cards');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<Card[]>((resolve, reject) => {
      const tx = db.transaction('cards', change ? 'readwrite' : 'readonly');
      const store = tx.objectStore('cards');
      tx.onabort = () => reject(tx.error);
      if (change && 'add' in change) {
        const keys = store.getAllKeys();
        keys.onsuccess = () => {
          const seen = new Set(keys.result);
          for (const card of change.add) {
            const key = wordKey(card);
            if (!seen.has(key)) store.add(card, key);
            seen.add(key);
          }
          read();
        };
      } else {
        if (change && 'remove' in change) store.delete(change.remove);
        if (change && 'update' in change) store.put(change.update, wordKey(change.update));
        read();
      }
      function read() {
        const all = store.getAll();
        tx.oncomplete = () => resolve(all.result);
      }
    });
  } finally {
    db.close();
  }
}
