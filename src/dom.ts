export const app = document.querySelector<HTMLElement>('#app')!;

export function say(message: string): void {
  const el = document.querySelector('#message');
  if (el) el.textContent = message;
}
