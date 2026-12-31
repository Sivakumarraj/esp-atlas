# ESP Atlas · Evidence map protocol

[Judge website](https://esp-atlas.victoriousopal16.chatgpt.site/) · [Evidence map](https://esp-atlas.victoriousopal16.chatgpt.site/evidence.html) · [Manifest](https://esp-atlas.victoriousopal16.chatgpt.site/agent-manifest.json) · [Browser runtime](https://esp-atlas.victoriousopal16.chatgpt.site/live.mjs) · [Peer network](https://esp-atlas-peer.victoriousopal16.chatgpt.site/offer_audit.network.json)

## What a judge can reproduce

Pick the expired quote. Three scripted roles cite one November source for 600 hours. The read-only website action computes the original quote. The issuer on the project's second origin supplies the December tariff and the offer auditor's questions. After consent, the caller checks the allowlisted network and tariff, runs FLAN-T5 Small locally for the hours, rate and fee, validates those fields and recomputes both bills in cents. A fee change from $96 to $120 changes Orbit's monthly bill from $348 to $372. Aurora stays at $360. These are fictional scenarios. The reserve is a local copy, never an extra independent vote.

Remove the issuer to see a hold. Make both prices current to see a conflict. Renew the catalog instead to see Orbit win. Save a JSON receipt and reload it. Replay checks the values, lineage, route and totals against the supported fixtures. It cannot establish who ran the model. The experimental case is deliberately bounded. Arbitrary sites, prompts, credentials and code cannot be loaded from a receipt.

## Controlled policy update

Set up an issuer outage, run the model, train the alternative, review both comparisons and optionally apply it to this tab. Rerun to see the reserve chosen first. Roll back or reload to restore the baseline. The outage is a declared exercise. A real failed download stops the run. The exercise selects a simulated outage distribution for policy training. No neural weights or user data are changed.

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

Run `node --test tests/*.test.mjs` and, with the local server active, `node evidence-browser.mjs`. Browser dependencies are listed in the [README](README.md). The downloadable benchmark contains policy and totals. The complete seeded generator and browser-side replay functions are in [evidence.mjs](site/evidence.mjs).
