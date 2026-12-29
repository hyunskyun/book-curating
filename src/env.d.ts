/// <reference types="vite/client" />
declare module 'virtual:books' {
  const books: import('./core').Book[];
  export default books;
}

/** 빌드할 때 vite.config.ts가 만든다 */
declare module '*/generated/books.json' {
  const books: import('./core').Book[];
  export default books;
}
