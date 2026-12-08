import type { Look, LookChange } from './look';

export type History = {
  past: Look[];
  present: Look;
  future: Look[];
  last?: { key: keyof Look; at: number };
};

export const MERGE_WINDOW_MS = 700;

export const MAX_UNDO_STEPS = 100;

export const reset = (look: Look): History => ({
  past: [],
  present: look,
  future: []
});

export const change = (
  history: History,
  ...[key, value, now]: [...LookChange, now: number]
): History => {
  if (history.present[key] === value) return history;

  const merges =
    history.last?.key === key && now - history.last.at < MERGE_WINDOW_MS;

  return {
    past: merges
      ? history.past
      : [...history.past, history.present].slice(-MAX_UNDO_STEPS),
    present: { ...history.present, [key]: value },
    future: [],
    last: { key, at: now }
  };
};

export const undo = (history: History): History => {
  const previous = history.past.at(-1);
  if (!previous) return history;

  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future]
  };
};

export const redo = (history: History): History => {
  const [next, ...future] = history.future;
  if (!next) return history;

  return {
    past: [...history.past, history.present],
    present: next,
    future
  };
};
