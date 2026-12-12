const STEPS = [
  {
    title: "Create the event",
    body: "Click “New voting event” and fill in the wizard: title, description, category, cover image and logo. Choose free or paid voting, then set rules like votes per voter, verification (email/phone), schedule, and who can vote.",
  },
  {
    title: "Add candidates & categories",
    body: "Open the saved draft and go to the Candidates tab. Add each candidate with a name, photo, tagline and bio — optionally grouped into categories (e.g. per department or constituency).",
  },
  {
    title: "Publish the event",
    body: "From the event page, publish when everything looks right. Drafts and paused events can still be edited; published events are locked for voting.",
  },
  {
    title: "Invite or share",
    body: "For public events, share the /vote/ link. For private elections, use the Voters tab to send invitations by email or phone so only invited people can vote.",
  },
  {
    title: "Monitor & export results",
    body: "Watch votes roll in on the Results tab (respecting the visibility you chose) and export CSV or PDF reports. For paid events, track revenue and payouts in Wallet & payouts.",
  },
];

export function VotingGuide() {
  return (
    <details className="group rounded-xl border bg-card">
      <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 text-sm font-medium [&::-webkit-details-marker]:hidden">
        How to create a vote — step by step guide
        <span className="text-muted-foreground transition-transform group-open:rotate-180">▾</span>
      </summary>
      <ol className="space-y-4 border-t px-5 py-5">
        {STEPS.map((s, i) => (
          <li key={s.title} className="flex gap-4">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-brand/10 text-xs font-semibold text-brand">{i + 1}</span>
            <div>
              <div className="text-sm font-medium">{s.title}</div>
              <p className="mt-0.5 text-sm text-muted-foreground">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </details>
  );
}
