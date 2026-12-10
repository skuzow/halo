import { useEventListener } from '@vueuse/core';

const isTyping = (target: EventTarget | null) =>
  target instanceof Element && Boolean(target.closest('input, textarea'));

export const useHistoryShortcuts = ({
  undo,
  redo
}: {
  undo: () => void;
  redo: () => void;
}) => {
  useEventListener(window, 'keydown', (event: KeyboardEvent) => {
    if (event.key.toLowerCase() !== 'z') return;
    if (!event.metaKey && !event.ctrlKey) return;
    if (event.altKey || isTyping(event.target)) return;

    event.preventDefault();
    if (event.shiftKey) redo();
    else undo();
  });
};
