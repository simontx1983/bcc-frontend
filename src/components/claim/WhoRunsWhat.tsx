/**
 * The drawing under "How claiming works": which member account runs which
 * validator pages. Everything it says stands in `PICTURE`. When the rule
 * changes, change that and nothing else here.
 */

const PICTURE = {
  accounts: ["@mara"],
  pages: [
    { name: "Iron Forge", chain: "Cosmos Hub" },
    { name: "Iron Forge", chain: "Osmosis" },
  ],
  /** [account, page], by their place in the two lists above. */
  runs: [
    [0, 0],
    [0, 1],
  ],
  /** What a screen reader hears instead of the boxes and lines. */
  spoken: "Member account @mara runs two validator pages: Iron Forge on Cosmos Hub and Iron Forge on Osmosis.",
  rule: "One account can run several pages. Each page is run by one account.",
} as const;

const ROW_CLASS = "flex justify-around gap-3";
const BOX_CLASS = "w-[44%] max-w-[215px] border bg-bcc-surface px-2 py-3 text-center";
const LABEL_CLASS = "bcc-mono block text-[11px] uppercase tracking-[0.06em] text-bcc-text-secondary";
const NAME_CLASS = "bcc-stencil mt-1 block text-lg normal-case leading-tight text-bcc-text";

/** The middle of box `index` in a row of `count`, in percent of the width. */
const middle = (index: number, count: number) => ((index + 0.5) * 100) / count;

export function WhoRunsWhat() {
  const { accounts, pages, runs, spoken, rule } = PICTURE;
  return (
    <figure className="mt-6 max-w-xl">
      <div role="img" aria-label={spoken}>
        <div className={ROW_CLASS}>
          {accounts.map((account) => (
            <div key={account} className={`${BOX_CLASS} rounded-[26px] border-bcc-accent`}>
              <span className={LABEL_CLASS}>Member account</span>
              <span className={NAME_CLASS}>{account}</span>
            </div>
          ))}
        </div>
        <svg viewBox="0 0 100 54" preserveAspectRatio="none" className="block h-[54px] w-full text-bcc-accent">
          {runs.map(([account, page]) => (
            <line
              key={`${account}-${page}`}
              x1={middle(account, accounts.length)}
              y1={2}
              x2={middle(page, pages.length)}
              y2={52}
              stroke="currentColor"
              strokeWidth={2}
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>
        <div className={ROW_CLASS}>
          {pages.map((page) => (
            <div key={page.chain} className={`${BOX_CLASS} rounded-bcc-lg border-bcc-border`}>
              <span className={LABEL_CLASS}>Validator page</span>
              <span className={NAME_CLASS}>{page.name}</span>
              <span className={`${LABEL_CLASS} mt-1`}>{page.chain}</span>
            </div>
          ))}
        </div>
      </div>
      <figcaption className="mt-4 text-base font-semibold leading-relaxed text-bcc-text">{rule}</figcaption>
    </figure>
  );
}
