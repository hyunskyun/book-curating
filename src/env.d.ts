/// <reference types="vite/client" />
declare module 'virtual:books' {
  const books: import('./core').Book[];
  export default books;
}
