import { FileText } from "lucide-react";

function Cite({ n }: { n: number }) {
  return (
    <span className="mx-0.5 inline-flex size-[18px] items-center justify-center rounded-md bg-brand-soft align-[1px] text-[11px] font-semibold text-brand-ink">
      {n}
    </span>
  );
}

/** A static example of a Studi answer: what you get after uploading your own material. */
export function AnswerPreview() {
  return (
    <figure aria-label="Example: a question answered from an uploaded handout, with its sources" className="relative">
      {/* The uploaded document the answer came from, overlapping the chat's corner */}
      <div className="absolute -bottom-7 -left-10 z-10 hidden w-64 -rotate-2 rounded-2xl border bg-card p-3.5 shadow-lg shadow-foreground/10 lg:block">
        <div className="flex items-center gap-3">
          <span className="flex size-9 items-center justify-center rounded-lg bg-muted">
            <FileText className="size-4 text-muted-foreground" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">Software Testing Handout</p>
            <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
              <span className="size-1.5 rounded-full bg-success" /> Ready · 42 pages
            </p>
          </div>
        </div>
      </div>

      <div className="relative rounded-3xl border bg-card p-5 shadow-xl shadow-foreground/5 sm:p-6 lg:pb-9">
        <div className="flex justify-end">
          <p className="max-w-[80%] rounded-2xl rounded-br-md bg-foreground px-4 py-2.5 text-sm text-background">
            What is a mutation score, and what&apos;s a good one?
          </p>
        </div>

        <div className="mt-5 space-y-3 text-sm leading-relaxed">
          <p>
            The <strong>mutation score</strong> measures how good your tests are at catching faults. It is the share of
            generated mutants that the test suite kills
            <Cite n={1} />.
          </p>
          <p className="rounded-xl bg-muted px-3 py-2 font-mono text-[13px]">score = killed ÷ total × 100%</p>
          <p>
            A score close to <strong>100%</strong> is the goal; surviving mutants point to code your tests don&apos;t
            really check
            <Cite n={2} />.
          </p>
        </div>

        <div className="mt-5 border-t pt-4">
          <p className="text-xs font-medium text-muted-foreground">Sources</p>
          <ul className="mt-2 space-y-2 text-xs">
            {[
              [1, "Mutation testing measures test-suite effectiveness by the percentage of mutants killed…"],
              [2, "Surviving mutants indicate weaknesses in the test data…"],
            ].map(([n, text]) => (
              <li key={n} className="flex gap-2">
                <Cite n={n as number} />
                <span className="text-muted-foreground">
                  <span className="font-medium text-foreground">Software Testing Handout</span> — {text}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </figure>
  );
}
