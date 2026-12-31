# ESP Atlas · Evidence map protocol

[Judge website](https://esp-atlas.leftmarshmallow2048.chatgpt.site/) · [Evidence map](https://esp-atlas.leftmarshmallow2048.chatgpt.site/evidence.html) · [Manifest](https://esp-atlas.leftmarshmallow2048.chatgpt.site/agent-manifest.json) · [Browser runtime](https://esp-atlas.leftmarshmallow2048.chatgpt.site/live.mjs) · [Peer network](https://esp-atlas-peer.victoriousopal16.chatgpt.site/offer_audit.network.json)

## What a judge can reproduce

Pick the expired quote. Three deterministic readers calculate the price from separate documents for [600 hours](site/evidence-scout.json), [25 days](site/evidence-broker.json) and [six 100-hour blocks](site/evidence-planner.json). Their November records cite the same catalog. The read-only website action checks the original price. After consent, the project's second origin supplies its reviewed December tariff and the auditor's questions. The browser runs FLAN-T5 Small locally for hours, rate and fee, validates those fields and recomputes both bills in cents. A fee change from $96 to $120 changes Orbit's monthly bill from $348 to $372. Aurora stays at $360.

Switch between the two strict cases. Hours, rates, fees, month, reader logic and decision rule stay fixed. The first case holds because all three records cite one catalog. The second can proceed because the contract, catalog and invoice have distinct IDs and agree on price. The strict rule requires three current roots. Other cases use the original single-source policy. These are controlled fictional documents maintained by one project. Three IDs cannot establish independent authorship or truth. The model reads the tariff and the three document readers do arithmetic.

Remove the issuer to see a hold. Make both prices current to see a conflict. Renew the catalog instead to see Orbit win. Save a JSON receipt and reload it. Replay checks the values, lineage, route and totals against the supported fixtures. It cannot establish who ran the model. The experimental case is deliberately bounded. Arbitrary sites, prompts, credentials and code cannot be loaded from a receipt.

## Controlled policy update

Select **Reserve available** and block the peer's `tariff.json` in browser network tools. The first failed request now triggers a separate read of the [reserve document](site/evidence-reserve.json). This is a copy with the same upstream identity. HTTP 5xx errors and transport failures permit recovery. Invalid documents, explicit HTTP denials, cancellation and budget failures stop the run. The browser may mask CORS failures as transport failures. An unavailable model still stops the run. The separate **Issuer outage** exercise skips the issuer deliberately. Receipts distinguish an observed failed attempt from that simulation. Neither proves what happened on another machine.

After either issuer recovery, train the alternative, review both comparisons and optionally apply it to this tab. Rerun to see the reserve chosen first. Roll back or reload to restore the baseline. The exercise selects a simulated outage distribution for policy training. No neural weights or user data are changed.

The same seeded NSGA-II implementation as the original route lab optimizes correct current terms and source lookup count. There are 30 population slots, 16 generations and five context genes. Hard constraints disallow expired and missing evidence. Conflicts require an issuer check and a hold. The threshold field used by the original experiment has no effect here. A policy is selected by correctness then lookups from the nondominated set. Normal training uses 250 synthetic cases with seed 712. The alternative uses 250 with seed 930, raising simulated issuer failure from 5.5% to 80% for redundant channels. Search seed is 735.

On 500 separate outage-heavy cases (seed 6317) the candidate uses 421 lookups versus 487 with 286 correct each. On 500 normal cases (seed 7363), it uses 427 versus 407 with 305 correct each. Both have zero unsafe decisions in these fixtures. Adoption requires no additional unsafe or lost correct answers, unchanged routes outside redundancy, a strict outage saving and at most 10% more normal lookups. These are designed acceptance checks. The candidate has a cost under normal conditions.

## Paired simulation

The benchmark uses seed 1907 for 1,000 new draws from the normal generator. All policies see the same latent availability, rates, fees and hours. Each lookup counts one response or attempted channel. A held case earns no credit. A wrong winner or an answer when no decision is supported counts as unsafe. Wrong prices that still yield the right winner can score correct on decidable cases. The simulator scores the choice of provider. It does not measure inference speed, source authenticity or statistical independence.

| Policy | Correct | Unsafe or wrong | Held | Lookups |
|---|---:|---:|---:|---:|
| Random | 539 | 442 | 19 | 1000 |
| Cheapest | 487 | 513 | 0 | 1000 |
| Majority | 487 | 513 | 0 | 3000 |
| Direct checks | 613 | 0 | 387 | 828 |
| ESP | 613 | 0 | 387 | 828 |

The voting agents deliberately share a catalog. Only direct checks and ESP enforce the same freshness and conflict rules. The tie gives no evidence for an evolutionary advantage. The separate [288-case route study](RESEARCH.md) uses different budgets and tasks.

## Changing availability

The second simulation isolates the value of changing the order of two equivalent channels. Seed 8603 generates four blocks of 250 requests, alternating between 5.5% and 80% issuer failure. The reserve independently fails 22% of the time. Each policy sees the same latent outcomes, uses at most two channel attempts, and holds when both fail. The switch rule starts with the issuer and uses only previous observed results. A successful fallback becomes the next first choice.

| Ordering | Normal | Outages | Normal | Outages | Total lookups |
|---|---:|---:|---:|---:|---:|
| Issuer first | 264 | 447 | 258 | 461 | 1430 |
| Reserve first | 311 | 309 | 304 | 301 | 1225 |
| Switch after recovery | 273 | 321 | 265 | 307 | 1166 |

All three answer 907 cases correctly and hold 93. Switching saves 59 attempts over the better fixed order for this sequence, but loses to issuer-first in both normal blocks. The advantage comes from the changing environment and a simple recency rule. It establishes neither a benefit from evolutionary optimization nor a real-world latency reduction. An attempt here represents one source lookup, which in a real browser may involve multiple HTTP requests. This automatic switch experiment is separate from the user-approved policy update on the live map.

For a sensitivity check, `tests/evidence.test.mjs` reruns this process with seeds 1 through 100. Savings relative to the better fixed ordering range from 17 to 79 lookups per 1,000 requests, averaging 48.26. All runs share the same designed availability pattern. Repeating seeds does not measure performance under different traffic distributions.

Run `node --test tests/*.test.mjs` and, with the local server active, `node evidence-browser.mjs`. Browser dependencies are listed in the [README](README.md). The downloadable benchmark contains policy and totals. The complete seeded generator and browser-side replay functions are in [evidence.mjs](site/evidence.mjs).
