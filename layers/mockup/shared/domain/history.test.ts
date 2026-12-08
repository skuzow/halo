import { describe, expect, it } from 'vitest';
import { defaultLook } from './look';
import { change, redo, reset, undo } from './history';

const look = defaultLook(2);

describe('Look history', () => {
  it('makes a change the present and keeps the old Look to undo', () => {
    const history = change(reset(look), 'padding', 16, 0);

    expect(history.present).toEqual({ ...look, padding: 16 });
    expect(history.past).toEqual([look]);
    expect(history.future).toEqual([]);
  });

  it('ignores a change to the value the Look already has', () => {
    const history = reset(look);

    expect(change(history, 'frame', 'dark', 0)).toBe(history);
  });

  it('merges changes to the same part of the Look within 700 ms into one step', () => {
    let history = reset(look);
    history = change(history, 'padding', 13, 1000);
    history = change(history, 'padding', 14, 1400);
    history = change(history, 'padding', 15, 2099);

    expect(history.present.padding).toBe(15);
    expect(history.past).toEqual([look]);
  });

  it('starts a new step 700 ms after the last change', () => {
    let history = reset(look);
    history = change(history, 'padding', 13, 1000);
    history = change(history, 'padding', 14, 1700);

    expect(history.past.map((step) => step.padding)).toEqual([12, 13]);
  });

  it('starts a new step when another part of the Look changes', () => {
    let history = reset(look);
    history = change(history, 'padding', 13, 1000);
    history = change(history, 'radius', 8, 1100);

    expect(history.past).toEqual([look, { ...look, padding: 13 }]);
  });

  it('keeps the last 100 steps to undo', () => {
    let history = reset(look);
    for (let step = 1; step <= 101; step += 1) {
      history = change(history, 'address', `${step}.dev`, step * 1000);
    }

    expect(history.past).toHaveLength(100);
    expect(history.past[0]?.address).toBe('1.dev');
    expect(history.past.at(-1)?.address).toBe('100.dev');
  });

  it('undoes and redoes one Look at a time', () => {
    let history = reset(look);
    history = change(history, 'padding', 16, 0);
    history = change(history, 'frame', 'light', 0);

    const undone = undo(history);
    const undoneTwice = undo(undone);
    const redone = redo(undoneTwice);

    expect(undone.present).toEqual({ ...look, padding: 16 });
    expect(undone.future).toEqual([{ ...look, padding: 16, frame: 'light' }]);
    expect(undoneTwice.present).toEqual(look);
    expect(undoneTwice.past).toEqual([]);
    expect(redone.present).toEqual({ ...look, padding: 16 });
    expect(redone.future).toEqual([{ ...look, padding: 16, frame: 'light' }]);
  });

  it('leaves the history as it is with nothing to undo or redo', () => {
    const history = reset(look);

    expect(undo(history)).toBe(history);
    expect(redo(history)).toBe(history);
  });

  it('starts a new step after an undo, even within 700 ms', () => {
    let history = reset(look);
    history = change(history, 'padding', 13, 1000);
    history = change(history, 'radius', 8, 1100);
    history = undo(history);
    history = change(history, 'padding', 14, 1200);

    expect(history.past.map((step) => step.padding)).toEqual([12, 13]);
  });

  it('clears the steps to redo when the Look changes after an undo', () => {
    let history = reset(look);
    history = change(history, 'padding', 16, 0);
    history = undo(history);
    history = change(history, 'radius', 4, 5000);

    expect(history.future).toEqual([]);
    expect(redo(history)).toBe(history);
  });

  it('resets to a Look with nothing to undo or redo', () => {
    let history = reset(look);
    history = change(history, 'padding', 16, 0);
    history = change(history, 'radius', 4, 5000);
    history = undo(history);
    const replaced = { ...history.present, accent: 1 };

    expect(reset(replaced)).toEqual({
      past: [],
      present: replaced,
      future: []
    });
  });
});
