# What changed when we let ESP compose two steps?

In this simulation, Balanced ESP verified **247 of 288** held-out requests. Allowing composition changed 26 final choices and produced **one more verified answer** than a separate search restricted to single routes. That took 24 extra simulated calls. Scoring all eligible routes directly verified **two more** than ESP at a cost of 27 additional calls. Both paired intervals touch zero. These data provide little evidence of a success-rate advantage from evolution or composition.

## Reproduce the study

Use Node.js 22 or newer in this directory. No dependencies, downloads, accounts or inference calls are needed.

```sh
node research.mjs
node --test tests/engine.test.mjs
```

The generator replaces [site/study.json](site/study.json). This small browser artifact contains the protocol, split IDs, previews, reserve examples, fitted tables, validation summaries, policy frontiers, generation histories, exhaustive check and all 30 result rows. [research.mjs](research.mjs) generates the inputs and performs the experiment. [site/engine.mjs](site/engine.mjs) implements the same decisions and scoring for the study and the browser. The version is `atlas-sim-1`. All catalogs, prices, sources and services are original synthetic fixtures.

A local reproduction on Windows with Node.js 26.15 took 0.32 seconds to build and serialize the study. Peak process memory was about 70 MiB. The resulting 33,845 bytes matched the saved artifact exactly. Timing and memory depend on the machine.

## Primary results

Balanced preference with one affordable, potentially decisive probe allowed. Every row uses the same 288 requests, including abstentions and errors. Differences and their 95% intervals are in percentage points, calculated as ESP minus the indicated method.

| Method | Verified | Runs | Calls including probes | Probe calls | Changed choices vs ESP | Difference [interval] |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| ESP | 247 | 269 | 457 | 62 | 0 | reference |
| ESP with singles only | 246 | 269 | 433 | 62 | 26 | +0.35 [0, 1.04] |
| Direct scoring | 249 | 269 | 484 | 62 | 27 | −0.69 [−1.74, 0] |
| Fixed per family | 196 | 230 | 278 | 48 | 110 | +17.71 [13.89, 21.53] |
| Seeded random | 237 | 266 | 474 | 64 | 117 | +3.47 [1.74, 5.56] |

Balanced ESP achieved 85.8% verified success, 93.4% coverage and 91.8% accuracy among attempted answers. It abstained 19 times, returned no qualifying data 14 times and encountered 8 malformed inputs. With probes disabled, it verified 207 using 337 calls. With probes enabled, Economical ESP verified 225 using 343 calls, tied both direct scoring and singles, and trailed random selection by 12 verified answers. Quality first ESP matched Balanced in this sample.

Each bootstrap draw resamples 144 held-out source groups with replacement, retaining both requests per group and comparing methods on identical requests. The interval uses ordered draws 26 and 975 out of 1,000. Intervals describe variation across these synthetic groups conditional on the fitted policies, calibration cases and seeds. They exclude uncertainty from rerunning the generator, training or search with other seeds. Multiple comparisons are exploratory. No adjustment for multiplicity was applied.

## Inputs and checks

A seeded shuffle splits catalog IDs within each family before fitting. Each group contains a simple and a more complex request. Per family there are 48 training groups, 40 validation groups, one reserve group and 48 held-out groups. Splits share generation rules. The held-out cases are constructed only after fitting and validation. They are reproducible in public code, so future revisions need a fresh evaluation split. Browser previews are separate from all four partitions.

- **Calculation** uses cents, hours, monthly fees and two offers. A checked answer must match both integer totals, their difference and the winning offer or tie.
- **Research** requires a permitted record supporting the exact retention claim and its evidence ID.
- **Discovery** requires the endpoint ID identified by locked capability, region and access constraints.

Keys come from latent facts before representation changes. Routes receive inputs only. The quick route reads canonical fields in one pass. The careful route uses two passes and handles daily rates or case variants. Composition first converts legacy ten-hour price blocks or topic aliases and validates the typed records before the specialist finishes. Broken records and missing data can end a route early. Ties, restricted decoys and incomplete records are intentional. These deterministic strategies share code and capability tiers, which limits how broadly this comparison generalizes.

## Predictor, search and gates

The predictor uses a lookup table indexed by family, complexity and route. Complexity encodes the required capability, either read or normalize. Budget masks unaffordable paths. Each feasible cell estimates success by (training passes + 1) / (training cases + 2) and cost by observed mean calls. A fit on singles alone excludes pair observations. Across 18 equal-sized validation cells the full model's Brier score was 0.0956 and the mean absolute difference between predictions and observed pass rates was 6.08 percentage points. The preview prediction and the Wilson interval refer to different samples.

A six-digit policy selects one primary route per family and complexity. A second gene sets the minimum observed rate for probing, with 1.1 disabling probes. The search approximates sparse contexts with four successful observations. When one probe is affordable it models two independent successes and charges expected probe plus conditional execution cost. Other contexts use the fitted success and calls. An unaffordable digit is repaired down to a route fitting the cap. Actual validation gates apply at decision time.

NSGA-II starts with constant-route and seeded random policies. It applies nondominated sorting, crowding distance, binary tournaments, one-point crossover, mutation, duplicate removal and elitist survival for 32 generations with up to 48 policies. The objectives maximize mean predicted verified success and minimize mean expected calls across training contexts. Histories store generation number, frontier size, highest predicted success and lowest expected calls. The search recovered the five distinct nondominated objective pairs in a separate nine-policy enumeration. This tiny check provides no global optimality guarantee.

At decision time, surviving policies nominate routes under the remaining cap. The browser deduplicates nominations and can show eligible comparisons for a manual override. The gate requires five or more observations and a 95% Wilson lower bound of at least 0.50. For a pair the handoff, downstream completion and verified outcome need support. Its matched pass rate must improve by at least five percentage points over the best qualifying single when singles are available. This heuristic has no significance interpretation.

Economical minimizes expected calls. Quality first maximizes predicted success. Balanced minimizes expected calls within five percentage points of the highest prediction. Ties favor more validation cases, then route ID. Direct scoring applies these rules to all feasible paths. The fixed baseline freezes a route per family by highest average budget-masked training estimate. Random selection samples eligible or potentially recoverable routes with a fixed seed.

## Limits and interpretation

Each request starts with one to six simulated calls. Every fifth group in split order uses just the first four matched validation observations. Only one probe can be issued, and it must leave enough room for the chosen execution. It uses the reserved case for that family and complexity. Comparisons reuse this same calibration case across separate attempts, never accumulating repeated observations as new evidence. The pair stays blocked under sparse evidence because one trial cannot establish all component histories. No test answer is used for probing.

Calls count actual local strategy passes, including attempts that stop early. There are no retries or real model requests in this study. The latency field is a scenario estimate of 100 ms per simulated call. It supplies no evidence about provider latency, billing, browser performance or live-agent accuracy. The live workflow has its own permissions, checks and budget, and receives no confidence from this study.
