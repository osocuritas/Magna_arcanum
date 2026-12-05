export function withShortcut(label: string | undefined, shortcut?: string): string | undefined {
  if (!shortcut) return label;
  return label ? `${label} (${shortcut})` : shortcut;
}
