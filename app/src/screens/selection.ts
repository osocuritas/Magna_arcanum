export interface SelectionState {
  ids: string[];
  anchor: string | null;
}

export function selectionClick(
  state: SelectionState,
  visibleIds: string[],
  id: string,
  mod: { toggle: boolean; range: boolean },
): SelectionState {
  if (mod.range && state.anchor && visibleIds.includes(state.anchor) && visibleIds.includes(id)) {
    const start = visibleIds.indexOf(state.anchor);
    const end = visibleIds.indexOf(id);
    const [from, to] = start < end ? [start, end] : [end, start];
    const range = visibleIds.slice(from, to + 1);
    const ids = mod.toggle ? [...new Set([...state.ids, ...range])] : range;
    return { ids, anchor: state.anchor };
  }
  if (mod.toggle) {
    const ids = state.ids.includes(id) ? state.ids.filter((item) => item !== id) : [...state.ids, id];
    return { ids, anchor: id };
  }
  return { ids: [id], anchor: id };
}

export function selectAll(visibleIds: string[]): SelectionState {
  return { ids: [...visibleIds], anchor: visibleIds[0] ?? null };
}

export function surfaceClick(
  selecting: boolean,
  mod: { toggle: boolean; range: boolean },
): "open" | { toggle: boolean; range: boolean } {
  if (mod.range || mod.toggle || selecting) {
    return { toggle: mod.toggle || (selecting && !mod.range), range: mod.range };
  }
  return "open";
}
