import type { Book } from '../core';
import generated from '../generated/books.json';

/** vite.config.ts가 빌드할 때 books.csv를 검사해 만든 목록 */
export const books = generated as unknown as Book[];
