import { expect, it } from 'vitest';
import { TYPE_DETAILS } from '../src/content/type-details';
import { READER_TYPES } from '../src/core';

it('모든 유형에 자세한 설명이 있다', () => {
  expect(Object.keys(TYPE_DETAILS).sort()).toEqual(READER_TYPES.map((t) => t.name).sort());
  for (const d of Object.values(TYPE_DETAILS)) for (const text of Object.values(d)) expect(text.length).toBeGreaterThan(20);
});
