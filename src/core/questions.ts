import type { Axis } from './axes';

export interface Option {
  label: string;
  /** 이 선택이 반영되는 축과 점수. 없으면 점수에 영향이 없다. */
  effect?: { axis: Axis; score: number };
}
export interface Question {
  id: string;
  text: string;
  weight: number;
  options: Option[];
}

const forAxis = (axis: Axis, rows: [string, number][]): Option[] =>
  rows.map(([label, score]) => ({ label, effect: { axis, score } }));

export const FIELD_QUESTION = {
  id: 'field',
  text: '요즘 끌리는 분야를 골라 주세요.',
  max: 3,
  unsureLabel: '잘 모르겠어요',
} as const;

export const PURPOSE_QUESTION: Question = {
  id: 'purpose',
  text: '책을 펼칠 때 가장 바라는 것은?',
  weight: 1,
  options: forAxis('목적', [
    ['아무 생각 없이 푹 쉬기', 10],
    ['이야기에 빠져들기', 25],
    ['생각이 깊어지기', 65],
    ['새로운 지식 얻기', 85],
    ['바로 써먹을 방법 찾기', 95],
  ]),
};

export const DIFFICULTY_QUESTION: Question = {
  id: 'difficulty',
  text: '지금 어느 정도의 책까지 괜찮나요?',
  weight: 1,
  options: forAxis('난도', [
    ['술술 읽히는 책', 10],
    ['조금 집중하면 되는 책', 40],
    ['어려워도 파고들 만한 책', 65],
    ['며칠씩 붙잡아도 좋은 책', 90],
  ]),
};

export const DISLIKE_QUESTION: Question = {
  id: 'dislike',
  text: '책을 읽다 덮게 만드는 것은?',
  weight: 0.5,
  options: [
    { label: '느리고 지루한 전개', effect: { axis: '전개', score: 75 } },
    { label: '감정이 지나친 글', effect: { axis: '몰입', score: 75 } },
    { label: '딱딱한 설명만 이어지는 글', effect: { axis: '몰입', score: 25 } },
    { label: '뻔하고 익숙한 내용', effect: { axis: '탐색', score: 80 } },
    { label: '너무 낯설고 난해한 내용', effect: { axis: '탐색', score: 20 } },
    { label: '딱히 없어요' },
  ],
};

/** AI를 쓰지 않거나 실패했을 때 묻는 질문. 목적과 난도에는 준비된 질문이 없다. */
export const PREPARED_QUESTIONS = {
  몰입: {
    id: 'prepared-immersion',
    text: '책을 덮고 나서 가장 오래 남는 것은?',
    weight: 1,
    options: forAxis('몰입', [
      ['인물의 마음', 10],
      ['인상적인 장면이나 문장', 30],
      ['글쓴이의 생각', 60],
      ['치밀한 구조나 논리', 90],
    ]),
  },
  전개: {
    id: 'prepared-pace',
    text: '가장 마음에 드는 독서 속도는?',
    weight: 1,
    options: forAxis('전개', [
      ['한 쪽씩 곱씹으며', 15],
      ['흐름을 따라 천천히', 35],
      ['지루하지 않게 적당히', 60],
      ['멈출 수 없을 만큼 빠르게', 90],
    ]),
  },
  탐색: {
    id: 'prepared-explore',
    text: '서점에서 먼저 손이 가는 책은?',
    weight: 1,
    options: forAxis('탐색', [
      ['이미 좋아하는 작가나 주제의 책', 15],
      ['많은 사람이 추천하는 책', 30],
      ['들어 본 적 없지만 궁금한 책', 65],
      ['처음 보는 소재나 형식의 책', 90],
    ]),
  },
} satisfies Partial<Record<Axis, Question>>;
