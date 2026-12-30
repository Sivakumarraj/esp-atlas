# ESP Atlas

**Would you spend 27 more calls for two more correct answers?** ESP Atlas lets you compare the choices of an evolutionary routing policy with simpler strategies, then inspect how each answer was checked.

[Open the interactive atlas](https://esp-atlas.leftmarshmallow2048.chatgpt.site/) · [Research protocol and results](RESEARCH.md) · [Partner manifest](https://esp-atlas-peer.leftmarshmallow2048.chatgpt.site/agent-manifest.json)

![Route Map showing the two-step GPU price comparison](docs/route-map.png)

## Try the experiment

1. Start with the fictional GPU offers. Open **View task inputs** and check the hourly rates and fees.
2. In **Tradeoff Lab**, compare calls against predicted pass rates. Change the preference to Economical. Select a different eligible route and follow its steps in **Decision Trail**.
3. Run the simulation. Orbit costs $348 and Aurora costs $360. The answer check uses integer cents.
4. Start a new attempt and select Limited evidence. Probe one reserved case and watch the remaining calls. For a failed probe, try Archive research with Limited evidence and a budget of two.
5. Open **Study** to compare five strategies. Toggle probes and download the complete study JSON. The study uses locked experimental budgets independently of the preview controls.

The key-free browser mode uses synthetic fixtures. Across 288 held-out requests, Balanced ESP verified 247 answers using 457 simulated calls. Direct scoring verified 249 using 484. The paired interval includes zero. No live performance advantage is established. Read [the study](RESEARCH.md) for changed decisions, split design and limitations.

## Reproduce locally

Use Node.js 22 or newer. No npm packages are required for the app, study or unit tests.

```sh
node research.mjs
node --test tests/engine.test.mjs tests/live.test.mjs
node serve.mjs
```

Visit [the local site](http://127.0.0.1:8787/) and [the partner](http://127.0.0.1:8788/). Keep both servers running. Ctrl+C stops them. Loopback URLs and ports are intentional. For browser QA install playwright-core in the local environment, point CHROME at a Google Chrome executable if outside the Windows default, then run `node browser.mjs`. BASE and SHOTS can override the origin and screenshot directory. Browser tests intercept model traffic using scripted event streams. They require no real key.

## What runs where

- [research.mjs](research.mjs) fits training-only estimates and evolves policy nominations with NSGA-II. [engine.mjs](site/engine.mjs) checks support, affordable probes and typed compositions, scores the previews and makes the final selection. Manual-only options can be stronger than the nominated routes.
- [Live model](site/live.mjs) uses an independent, deliberately narrow workflow for one unranked calculation. Select **Load partner network** and approve its named origin to inspect the data-only [offer auditor](https://esp-atlas-peer.leftmarshmallow2048.chatgpt.site/). The caller loads the manifest and pinned graph. Discovery alone does not exercise inference.
- An optional visitor key permits up to three requests to the selected OpenAI endpoint and may incur provider charges. The caller checks a read-only site action, delegates and compares the returned totals. The partner never receives the key. No creator key, proxy, tracking or persistent key storage is used. Clear key or close to cancel. Dispatched requests can still be charged. Only enter credentials in a deployment you trust.
- The two static origins need correct JSON MIME types, HTTPS, CORS for public artifacts and the policies in each _headers file. The deployed Cloudflare-backed Sites versions serve these assets through a read-only Worker. A different origin requires updating peer bindings in the manifest, links, runtime, security policy and partner landing page. Graph changes require reviewing and updating the pins.

## Verification and provenance

The [organizer checker](https://github.com/cognizant-ai-labs/agentic-web/tree/7d00d2bb923befe3646601a513a8fcd0c816bb74/conformance) can be run from its own checkout with the app serving locally.

```sh
node conformance/check_site.mjs http://127.0.0.1:8787/ --local-site --scripted-only
```

The local and public scripted checks passed, including reference-runtime loading. The checker supplied a second delegation argument outside the fixed fixture schema. The browser rejects that extra argument. Only the separate scripted Chrome test exercises the full three-response workflow with a valid fixture. The organizer’s local run exercised a site action and key routing. The partner was tested separately in Chrome. No real model acceptance or official judging is claimed. The live integration supports the pinned graphs and fixed task only. It is not a general network interpreter.

The design draws on [Evolutionary Surrogate-assisted Prescription](https://github.com/Sivakumarraj/neuro-san-esp) and the [Open Agentic Web profile](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md). The earlier personal research atlas supplied the terrain concept and procedural renderer. This project adds a route map, benchmark, comparison and trace views, a new evolutionary search, a standalone browser runtime and partner network. All rate cards, research cases and services in the benchmark are synthetic. This is an independent project by Sivakumarraj.
