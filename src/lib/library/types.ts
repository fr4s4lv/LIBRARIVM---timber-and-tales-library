import type { DiaryData } from "./diary";
import type { Engine } from "./formats";

export interface Bookmark {
  id: string;
  createdAt: number;
  label: string;
  excerpt?: string | undefined;
  fraction: number;
  cfi?: string | undefined;
  page?: number | undefined;
}

export interface ReadingProgress {
  fraction: number;
  cfi?: string | undefined;
  page?: number | undefined;
  label?: string | undefined;
}

export interface BookMeta {
  id: string;
  title: string;
  author: string;
  formatLabel: string;
  engine: Exclude<Engine, "convert"> | "diary";
  /** file name handed to the reading engine (extension matters) */
  fileName: string;
  originalName: string;
  size: number;
  addedAt: number;
  lastOpenedAt?: number | undefined;
  favorite: boolean;
  hasCover: boolean;
  coverRatio?: number | undefined; // height / width
  /** bumped when the cover was (re)generated with a newer method (PDF first page) */
  coverVersion?: number | undefined;
  /** the file was incomplete: what the app could not recover (shown with a yellow warning) */
  damage?: { missing: number; cut: boolean; unreadable: number } | undefined;
  /** the person chose this cover: it is never replaced by the automatic one */
  customCover?: boolean | undefined;
  /** bumped at every manual change, to refresh the cached image */
  coverRev?: number | undefined;
  /** ratio of the automatic cover, kept to restore it */
  origCoverRatio?: number | undefined;
  /** covers chosen for one view only (the library or one collection): view id → ratio (height / width) */
  coverOverrides?: Record<string, number> | undefined;
  progress?: ReadingProgress | undefined;
  bookmarks: Bookmark[];
  /** place in the order chosen by hand (smaller first; none = just added, shown first) */
  order?: number | undefined;
  /** in the hidden section (kept encrypted, see vault.ts): set only in memory while it is open */
  hidden?: boolean | undefined;
  /** a diary written in the app (engine "diary"): its pages and its look */
  diary?: DiaryData | undefined;
}

export interface Collection {
  id: string;
  name: string;
  createdAt: number;
  /** ids of the books in this collection (a book can be in several collections) */
  bookIds: string[];
  /** the person gave this collection a cover (a preset or an image) */
  hasCover?: boolean | undefined;
  /** bumped at every cover change, to refresh the cached image */
  coverRev?: number | undefined;
}
