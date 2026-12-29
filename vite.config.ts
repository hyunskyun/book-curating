import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { defineConfig, type Plugin } from 'vite';
import { loadBooks } from './src/core/books';

const CSV = fileURLToPath(new URL('./data/books.csv', import.meta.url));
/** 서버 함수는 Vite를 거치지 않아 파일로도 남긴다. 저장소에는 올리지 않는다. */
const GENERATED = fileURLToPath(new URL('./src/generated/', import.meta.url));
const ID = 'virtual:books';

/** books.csv를 검사해 JSON으로 바꾼다. 문제가 있으면 loadBooks가 오류를 내고 빌드가 멈춘다. */
function booksPlugin(): Plugin {
  return {
    name: 'books-csv',
    buildStart() {
      mkdirSync(GENERATED, { recursive: true });
      writeFileSync(`${GENERATED}books.json`, JSON.stringify(loadBooks(readFileSync(CSV, 'utf8'))));
    },
    resolveId: (id) => (id === ID ? `\0${ID}` : undefined),
    load(id) {
      if (id !== `\0${ID}`) return undefined;
      this.addWatchFile(CSV);
      return `export default ${JSON.stringify(loadBooks(readFileSync(CSV, 'utf8')))}`;
    },
  };
}

export default defineConfig({
  plugins: [booksPlugin()],
  // 작은 글꼴 조각을 data: 주소로 바꾸면 보안 정책(_headers)이 막는다
  build: { assetsInlineLimit: 0, assetsDir: 'static', rolldownOptions: { input: ['index.html', 'experiment.html', 'data.html'] } },
});
