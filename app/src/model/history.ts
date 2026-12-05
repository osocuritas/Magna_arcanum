export interface HistoryState<T> {
  past: T[];
  present: T;
  future: T[];
  key: string | null;
  at: number;
}

const LIMIT = 200;
const COALESCE_MS = 700;

export function createHistory<T>(present: T): HistoryState<T> {
  return { past: [], present, future: [], key: null, at: 0 };
}

export function pushHistory<T>(
  state: HistoryState<T>,
  next: T,
  key: string,
  now: number,
  same: (a: T, b: T) => boolean = Object.is,
): HistoryState<T> {
  if (same(state.present, next)) return state;
  const coalesce = state.key === key && now - state.at < COALESCE_MS;
  const past = coalesce ? state.past : [...state.past, state.present].slice(-LIMIT);
  return { past, present: next, future: [], key, at: now };
}

export function undoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  const previous = state.past.at(-1);
  if (previous === undefined) return state;
  return {
    past: state.past.slice(0, -1),
    present: previous,
    future: [state.present, ...state.future],
    key: null,
    at: 0,
  };
}

export function redoHistory<T>(state: HistoryState<T>): HistoryState<T> {
  const next = state.future[0];
  if (next === undefined) return state;
  return {
    past: [...state.past, state.present].slice(-LIMIT),
    present: next,
    future: state.future.slice(1),
    key: null,
    at: 0,
  };
}
