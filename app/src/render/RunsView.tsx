import type { TextRun } from "../model/types.ts";

export function RunsView({ runs }: { runs: TextRun[] }) {
  return (
    <>
      {runs.map((run, index) => (
        <span key={index} style={{ fontWeight: run.bold ? 700 : 400, fontStyle: run.italic ? "italic" : "normal", whiteSpace: "pre-wrap" }}>
          {run.text}
        </span>
      ))}
    </>
  );
}
