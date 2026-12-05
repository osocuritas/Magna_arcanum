import type { TextRun } from "../model/types.ts";

export function mergeRuns(runs: TextRun[]): TextRun[] {
  const merged: TextRun[] = [];
  for (const run of runs) {
    const previous = merged.at(-1);
    if (previous && previous.bold === run.bold && previous.italic === run.italic) previous.text += run.text;
    else merged.push({ ...run });
  }
  return merged.length > 0 ? merged : [{ text: "", bold: false, italic: false }];
}

function escapeHtml(text: string): string {
  return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export function runsToHtml(runs: TextRun[]): string {
  return runs
    .map((run) => {
      let html = escapeHtml(run.text).replace(/\n/g, "<br>");
      if (run.italic) html = `<i>${html}</i>`;
      if (run.bold) html = `<b>${html}</b>`;
      return html;
    })
    .join("");
}

export function domToRuns(root: HTMLElement): TextRun[] {
  const runs: TextRun[] = [];
  const walk = (node: Node, bold: boolean, italic: boolean) => {
    if (node.nodeType === Node.TEXT_NODE) {
      runs.push({ text: node.textContent ?? "", bold, italic });
      return;
    }
    if (!(node instanceof HTMLElement)) return;
    if (node.tagName === "BR") {
      runs.push({ text: "\n", bold, italic });
      return;
    }
    const nextBold = bold || node.tagName === "B" || node.tagName === "STRONG";
    const nextItalic = italic || node.tagName === "I" || node.tagName === "EM";
    node.childNodes.forEach((child) => walk(child, nextBold, nextItalic));
  };
  walk(root, false, false);
  return mergeRuns(runs);
}

export function runsToPlain(runs: TextRun[]): string {
  return runs.map((run) => run.text).join("");
}
