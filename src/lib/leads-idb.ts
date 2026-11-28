import type { LeadValues } from "./lead-schema";

const DB_NAME = "orbyts-leads";
const STORE_NAME = "leads";
const DB_VERSION = 1;

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Falha ao abrir IndexedDB"));
  });
}

export async function saveLeadToIndexedDb(
  lead: LeadValues & { id?: string; createdAt?: string },
): Promise<void> {
  if (typeof indexedDB === "undefined") return;

  const record = {
    ...lead,
    id: lead.id ?? crypto.randomUUID(),
    createdAt: lead.createdAt ?? new Date().toISOString(),
    source: "black-friday-lp",
  };

  const db = await openDb();

  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(record);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Falha ao salvar no IndexedDB"));
  });

  db.close();
}
