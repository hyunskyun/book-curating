import type { Book } from '../core';

const ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = (text: string): string => text.replace(/[&<>"']/g, (c) => ENTITIES[c]!);

export const ICON_CHECK = '<svg class="check" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12.5 9.5 18 20 6.5" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
export const ICON_BACK = '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5 8 12l6.5 7" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>';

/** 표지 모양 카드. 제목과 색만 쓰고 실제 표지는 흉내 내지 않는다. */
export const cover = (book: Pick<Book, 'title' | 'author'>, style: number): string => `
  <div class="cover cover-${style}" aria-hidden="true"><span class="cover-title${book.title.length > 14 ? ' long' : ''}">${esc(book.title)}</span>
    <span class="cover-author">${esc(book.author)}</span></div>`;
