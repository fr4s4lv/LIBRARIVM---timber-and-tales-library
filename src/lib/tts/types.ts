/** One piece of text to read aloud (a sentence). */
export interface SpeechChunk {
  text: string;
  /** BCP-47 language of the piece, when the book says so */
  lang?: string | undefined;
  /** first piece of a new chapter (used by the "end of chapter" sleep timer) */
  startsSection?: boolean | undefined;
  /** private data of the reading engine (sentence mark, page…) */
  ref?: unknown;
}

/** What a reading engine (EPUB/MOBI/…, PDF) offers to the read-aloud player. */
export interface SpeechSource {
  /** true when the book has chapters: enables the "end of chapter" sleep timer */
  hasChapters: boolean;
  language(): string | undefined;
  /** first piece to read, starting from what is on screen; null when there is nothing to read */
  start(): Promise<SpeechChunk | null>;
  /** following piece; null at the end of the book */
  next(): Promise<SpeechChunk | null>;
  /** previous piece; null at the start */
  prev(): Promise<SpeechChunk | null>;
  /** a piece starts being spoken: highlight it and show its page */
  focus(chunk: SpeechChunk): void;
  /** reading ended or was stopped: remove the highlight */
  clear(): void;
}
