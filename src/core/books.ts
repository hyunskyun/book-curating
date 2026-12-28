import { AXES, FIELDS, type Field, type Scores } from './axes';
import type { RecommendableBook } from './recommend';

/** 화면에 필요한 항목만 담는다. */
export interface Book extends RecommendableBook {
  title: string;
  /** 확인되지 않았으면 빈 문자열이다. 화면에서는 뺀다. */
  publisher: string;
  intro: string;
  reason: string;
  /** 없으면 빈 문자열 */
  caution: string;
  /** 제작자가 직접 고른 책 */
  handPicked: boolean;
  /** 강추 */
  topPick: boolean;
}

const COLUMNS = [
  'id', '분야', '제목', '저자', '출판사', '출간연도', '첫출간연도', 'ISBN13', '목적', '몰입', '난도', '전개', '탐색',
  '키워드', '소개', '추천이유', '주의소재', '점수확신도', '표지주소', '후보출처', '확인주소', '선정자', '특별표시',
] as const;
type Column = (typeof COLUMNS)[number];
/** 비어 있어도 되는 항목. 나머지는 모르면 '미확인'이라고 적어야 한다. */
const OPTIONAL: readonly Column[] = ['주의소재', '표지주소', '특별표시'];
const UNKNOWN = '미확인';
/** 화면에 꼭 나오는 항목이라 '미확인'도 받지 않는다. */
const MUST_KNOW: readonly Column[] = ['id', '제목', '저자', '소개', '추천이유'];

/** 따옴표로 감싼 칸, 칸 안의 쉼표와 줄바꿈, 겹따옴표를 처리한다. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const src = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  for (let i = 0; i < src.length; i++) {
    const ch = src[i]!;
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (src[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { rows.push([...row, cell]); row = []; cell = ''; }
    else cell += ch;
  }
  if (quoted) throw new Error('books.csv: 닫히지 않은 따옴표가 있습니다');
  if (cell !== '' || row.length > 0) rows.push([...row, cell]);
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

function validIsbn13(isbn: string): boolean {
  if (!/^\d{13}$/.test(isbn)) return false;
  return [...isbn].reduce((sum, d, i) => sum + Number(d) * (i % 2 ? 3 : 1), 0) % 10 === 0;
}

/** 문제가 하나라도 있으면 전부 모아 알려 주고 멈춘다. */
export function loadBooks(csv: string): Book[] {
  const [header = [], ...rows] = parseCsv(csv);
  const errors: string[] = [];
  if (header.join() !== COLUMNS.join()) {
    throw new Error(`books.csv: 첫 줄의 항목 이름이나 순서가 다릅니다\n기대: ${COLUMNS.join()}\n실제: ${header.join()}`);
  }
  const seenIds = new Set<string>();
  const seenIsbns = new Map<string, string>();

  const books = rows.map((cells, n): Book => {
    const get = (column: Column) => (cells[COLUMNS.indexOf(column)] ?? '').trim();
    const id = get('id');
    const fail = (message: string) => errors.push(`${id || `${n + 1}번째 책`}: ${message}`);

    if (cells.length !== COLUMNS.length) fail(`항목이 ${COLUMNS.length}개가 아니라 ${cells.length}개입니다`);
    for (const column of COLUMNS) {
      if (!OPTIONAL.includes(column) && get(column) === '') fail(`${column}이(가) 비어 있습니다`);
      if (MUST_KNOW.includes(column) && get(column) === UNKNOWN) fail(`${column}은(는) 미확인일 수 없습니다`);
    }
    if (seenIds.has(id)) fail('id가 겹칩니다');
    seenIds.add(id);

    if (!(FIELDS as readonly string[]).includes(get('분야'))) fail(`분야 이름이 잘못됐습니다: ${get('분야')}`);
    const isbn = get('ISBN13');
    if (isbn !== UNKNOWN) {
      if (!validIsbn13(isbn)) fail(`ISBN13이 잘못됐습니다: ${isbn}`);
      const other = seenIsbns.get(isbn);
      if (other) fail(`ISBN13이 ${other}와 겹칩니다`);
      seenIsbns.set(isbn, id);
    }
    const scores = {} as Scores;
    for (const axis of AXES) {
      const value = get(axis);
      if (!/^\d{1,3}$/.test(value) || Number(value) > 100) fail(`${axis} 점수가 0~100 정수가 아닙니다: ${value}`);
      scores[axis] = Number(value);
    }
    if (!['직접', '에이전트'].includes(get('선정자'))) fail(`선정자를 알 수 없습니다: ${get('선정자')}`);
    if (!['', '강추', '인생책'].includes(get('특별표시'))) fail(`특별표시를 알 수 없습니다: ${get('특별표시')}`);

    return {
      id,
      field: get('분야') as Field,
      title: get('제목'),
      author: get('저자'),
      publisher: get('출판사') === UNKNOWN ? '' : get('출판사'),
      scores,
      intro: get('소개'),
      reason: get('추천이유'),
      caution: get('주의소재'),
      handPicked: get('선정자') === '직접',
      topPick: get('특별표시') === '강추',
      isLifeBook: get('특별표시') === '인생책',
    };
  });

  if (errors.length > 0) throw new Error(`books.csv에 문제가 ${errors.length}개 있습니다\n${errors.join('\n')}`);
  return books;
}
