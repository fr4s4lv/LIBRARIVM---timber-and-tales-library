// Browser-only IndexedDB persistence. Books never leave the device.
import { createStore, del, get, set, values, type UseStore } from "idb-keyval";
import type { BookMeta, Collection } from "./types";

let stores: { meta: UseStore; files: UseStore; covers: UseStore; collections: UseStore } | null =
  null;

function s() {
  if (!stores) {
    stores = {
      meta: createStore("librarium-meta", "books"),
      files: createStore("librarium-files", "files"),
      covers: createStore("librarium-covers", "covers"),
      collections: createStore("librarium-collections", "collections"),
    };
  }
  return stores;
}

export async function listBookMetas(): Promise<BookMeta[]> {
  return (await values<BookMeta>(s().meta)) ?? [];
}

export async function listCollections(): Promise<Collection[]> {
  return (await values<Collection>(s().collections)) ?? [];
}

export function putCollection(collection: Collection) {
  return set(collection.id, collection, s().collections);
}

export function deleteCollectionData(id: string) {
  return del(id, s().collections);
}

export function putBookMeta(meta: BookMeta) {
  return set(meta.id, meta, s().meta);
}

export function putBookFile(id: string, blob: Blob) {
  return set(id, blob, s().files);
}

export function putCover(id: string, blob: Blob) {
  return set(id, blob, s().covers);
}

export function deleteCover(key: string) {
  return del(key, s().covers);
}

/** removes the file of a book from this device (books on request: it stays in the shared folder) */
export async function deleteBookFile(id: string) {
  await Promise.all([del(id, s().files), del(id + ORIGINAL, s().files)]);
}

export function getBookFile(id: string) {
  return get<Blob>(id, s().files);
}

export function getCover(id: string) {
  return get<Blob>(id, s().covers);
}

/** the file as it was before its first change in the app (a PDF before its annotations) */
const ORIGINAL = "#originale";
export function getOriginalFile(id: string) {
  return get<Blob>(id + ORIGINAL, s().files);
}
export function putOriginalFile(id: string, blob: Blob) {
  return set(id + ORIGINAL, blob, s().files);
}
export function deleteOriginalFile(id: string) {
  return del(id + ORIGINAL, s().files);
}

export async function deleteBookData(id: string, extraCoverKeys: string[] = []) {
  await Promise.all([
    del(id, s().meta),
    del(id, s().files),
    del(id + ORIGINAL, s().files),
    del(id, s().covers),
    ...extraCoverKeys.map((k) => del(k, s().covers)),
  ]);
}

export async function requestPersistentStorage() {
  try {
    if (navigator.storage?.persist && !(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  } catch {
    /* not available */
  }
}
