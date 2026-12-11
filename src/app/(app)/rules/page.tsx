import type { Metadata } from "next";

// Static scoring rules with no participant data: publicly indexable,
// unlike the rest of the (app) shell which inherits noindex.
export const metadata: Metadata = { title: "Rules", robots: { index: true, follow: true } };

const RULES: { heading: string; body: string }[] = [
  {
    heading: "Choose a category and begin",
    body: "Pick the kind of work you’re doing. You don’t have to write an explanation. The league trusts your category choice and times the session on the server.",
  },
  {
    heading: "Exactly 30 minutes qualifies",
    body: "End before 30:00 and the session earns 0 points (29:59 = 0). End at 30:00 or later and it qualifies. If this is your first qualifying session today and you are below the daily cap, exactly 30:00 earns 40 points: 30 for the minutes plus the once-per-UTC-day 10-point bonus. After that bonus has been earned, another 30-minute session earns 30 points.",
  },
  {
    heading: "The day is capped",
    body: "Daily points are capped at 300. After the cap, a session is still logged but adds no league points: “This session is logged but adds no league points because you reached today's cap.” Working more hours does not buy a higher score.",
  },
  {
    heading: "Periods use UTC",
    body: "A session counts toward the UTC day it ends on. Daily and weekly boards compare the same UTC windows for everyone, and tied scores share a rank.",
  },
  {
    heading: "The board shows little, on purpose",
    body: "Public rows show only position, alias, and score. How many sessions you ran or which days you were active stays private.",
  },
];

export default function RulesPage() {
  return (
    <div>
      <h1 className="type-h1">Rules</h1>
      <p className="text-muted reading mt-3">
        The short version of how focus becomes league points. Full competition rules arrive with the first
        scored season.
      </p>

      <div className="mt-8 divide-y divide-rule border-y border-rule">
        {RULES.map((rule) => (
          <section key={rule.heading} aria-labelledby={`rule-${rule.heading}`} className="py-6">
            <h2 id={`rule-${rule.heading}`} className="type-h3">
              {rule.heading}
            </h2>
            <p className="text-muted reading mt-2">{rule.body}</p>
          </section>
        ))}
      </div>
    </div>
  );
}
