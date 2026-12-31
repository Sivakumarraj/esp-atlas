# ESP Atlas

## Try the personal agent

Open [the live map](https://esp-atlas.victoriousopal16.chatgpt.site/). Keep the 600-hour example and $350 ceiling. Choose **Plan & run**, allow the auditor and approve the local model download. The browser loads the second site's graph, runs its questions locally and checks both bills. Orbit costs $348. Choose **Check December rates** and approve a new tariff read. Orbit now costs $372 and Aurora costs $360. Neither meets the original limit. These are fictional catalogs with a deliberate change in monthly fees.

- Free arithmetic validates prices without inference. It checks the partner schema if selected. Free AI uses FLAN-T5 Small. BYOK can consume provider credits and requires explicit action. Ollama summaries require a running local server, a local text model and browser permission for this origin. Summaries never control the decision.
- The task parser accepts constrained English. Select a map location to see an example. Events and resources follow the organizer's published MCP chain. Weather requests send a supported city's coordinates to Open-Meteo. Use public HTTPS for the organizer's site. Network access from loopback can be denied.
- **Build an agent** creates a local template for one of four reviewed tasks. Test it, save it, or copy the JSON into another browser. Templates cannot load arbitrary code, URLs or tools. Agent names and task parameters persist locally. Budgets and keys are excluded.
- Live GPU routing compares eligible local and peer paths using audit coverage and extra graph loads. Peer support is limited to 600 hours. NSGA-II remains in the simulated route lab and experimental policy training. An unavailable graph can be replaced by the local path with permission. A failed model check stops the run.
- Replay recomputes GPU totals without reusing private limits. Source excerpts and activity histories are archival and unauthenticated. No purchase occurs.

### Additional Chrome checks

Run node tests/mission-browser.mjs and node tests/journey-browser.mjs after starting serve.mjs. Set BASE to the public origin without a trailing slash, and READS=1 for live weather, publisher and on-device tests. Default journey tests intercept Otari and Ollama. Set CHROME to your Chrome binary outside Windows. The [official public report](docs/stage-1-public.txt) includes a real Otari P2 request. The checker used the local agent path. Separate Chrome tests exercised the second site.


**[Try the evidence map](https://esp-atlas.victoriousopal16.chatgpt.site/evidence.html)** · [Reproduce the experiments](EVIDENCE.md) · [Open the network definition](site/atlas.network.json)

Three readers calculate GPU bills from hourly, daily and block prices. Their source records can point to one expired tariff. Ask the issuer for new terms, remove the issuer, or make two prices conflict. Train a reversible lookup policy in the outage exercise. Model extraction runs on-device after consent. The evidence case is separate from the original 288-task route lab below.

**Would you spend 27 more calls for two more correct answers?** ESP Atlas lets you compare the choices of an evolutionary routing policy with simpler strategies, then inspect how each answer was checked.

[Open the interactive atlas](https://esp-atlas.victoriousopal16.chatgpt.site/) · [Research protocol and results](RESEARCH.md) · [Partner manifest](https://esp-atlas-peer.victoriousopal16.chatgpt.site/agent-manifest.json)

![Route Map showing the two-step GPU price comparison](docs/route-map.png)

## What changed during the challenge

The pre-existing private research atlas contributed the terrain renderer and navigation concept. The submission adds the agent graph and manifest, consent and key isolation, local inference, the publisher and consumer roles, price checks, evidence lineage, failure handling, decision receipts, reproducible policy comparisons and browser tests. No private research data ships with this site.

**Try three checks**

1. In **Free AI** enter 600 hours and a private cap of $347.99. The catalog quote is over budget. Set the cap to $348 and run again to approve a local receipt. The cap stays in this tab. Approval creates no order. This scenario uses the original catalog. The evidence map separately checks a later price.
2. Choose **Inspect an external network**. Review the exact origin, allow discovery and approve the read. The restricted interpreter follows a single chain of declared agent tools to the [independent publisher](https://worldwideagenticweb.org/agent-manifest.json). It requests one public homepage through MCP with empty arguments. It extracts matching lines locally. It never runs remote code, forwards a key, follows arbitrary links or lets an outside publisher select a router. This is a tool-chain demonstration, not a general interpreter for arbitrary agent instructions. Use the public HTTPS deployment for this step. The publisher may deny localhost.
3. Choose **API key · BYOK**. Mozilla Otari is selected by default. EU keys use the EU endpoint. Confirm a grant balance with no personal billing before running. Select Mozilla Otari, Gemini, Anthropic, OpenAI, OpenRouter or Custom. Model selection is automatic. Use a dedicated key only on a trusted deployment. Custom requires a browser-accessible HTTPS OpenAI-compatible gateway configured with a default alias, non-streaming chat completions and tool calling. Confirm its destination first. Switching providers clears the key. No paid fallback. The partner accepts the original 600-hour fixture. Local-only comparisons support whole hours from 1 to 744.

Run `node tests/byok-browser.mjs` for intercepted provider tests and `node tests/interop-browser.mjs` with BASE set to the HTTPS site for real network discovery, read-only MCP and the local budget controls.

## Judges · run a real model for free

Open **Free AI** in a recent WebAssembly-capable Chrome browser. No login, API key, paid subscription or hosted inference is needed. Keep 600 hours and opt into the project’s separate auditor. Choose **Allow download & run free AI**. The first run loads roughly 120 MB of model and runtime files from Hugging Face and jsDelivr. These providers see ordinary download requests, including your IP. Use a reliable connection. The three-minute timeout includes download time. If blocked, you can still use the separate simulation.

Open **Inspect model outputs** to see the generated values. Then choose **200 h** and run again. The partner serves the published 600-hour fixture. Other whole-hour inputs from 1 to 744 use the caller's local calculator.

| Hours | Aurora | Orbit | Expected savings |
|---:|---:|---:|---|
| 600 | $360 | $348 | Orbit $12 |
| 200 | $120 | $180 | Aurora $60 |
| 720 | $432 | $398.40 | Orbit $33.60 |

The [browser worker](site/model-worker.mjs) runs [FLAN-T5 Small](https://huggingface.co/google/flan-t5-small) with [pinned quantized weights](https://huggingface.co/Xenova/flan-t5-small/tree/311454e83bc784267fd7eef5940ee854144abbec) and [Transformers.js 3.8.1](https://www.npmjs.com/package/@huggingface/transformers/v/3.8.1). It generates usage, Orbit's hourly rate and its monthly fee from fictional text. The validated peer graph supplies the rate and fee questions when selected. The [adapter](site/device.mjs) rejects missing, ambiguous or mismatched fields. Code calculates the two bills using those values and the structured Aurora rate. At 600 hours the registered site action independently verifies both totals, winner and gap. Each run permits three generations of up to eight output tokens each. There is no paid fallback. The free run tests this bounded language extraction workflow. It does not evaluate ESP accuracy on live agents.

![Verified 600-hour quote from the public browser run](docs/free-ai.png)

## Try the simulated experiment

1. Start with the fictional GPU offers. Open **View task inputs** and check the hourly rates and fees.
2. In **Tradeoff Lab**, compare calls against predicted pass rates. Change the preference to Economical. Select a different eligible route and follow its steps in **Decision Trail**.
3. Run the simulation. Orbit costs $348 and Aurora costs $360. The answer check uses integer cents.
4. Start a new attempt and select Limited evidence. Probe one reserved case and watch the remaining calls. For a failed probe, try Archive research with Limited evidence and a budget of two.
5. Open **Study** to compare five strategies. Toggle probes and download the complete study JSON. The study uses locked experimental budgets independently of the preview controls.

The benchmark uses synthetic fixtures. Across 288 held-out requests, Balanced ESP verified 247 answers using 457 simulated calls. Direct scoring verified 249 using 484. The paired interval includes zero. No live performance advantage is established. Read [the study](RESEARCH.md) for changed decisions, split design and limitations.

## Reproduce locally

Use Node.js 22 or newer. No npm packages are required for the app, study or unit tests.

```sh
node research.mjs
node --test tests/engine.test.mjs tests/live.test.mjs tests/device.test.mjs
node serve.mjs
```

Visit [the local site](http://127.0.0.1:8787/) and [the partner](http://127.0.0.1:8788/). Keep both servers running. Ctrl+C stops them. Loopback URLs and ports are intentional. For browser QA install playwright-core in the local environment, point CHROME at a Google Chrome executable if outside the Windows default, then run `node browser.mjs`. BASE and SHOTS can override the origin and screenshot directory. The API test in browser.mjs intercepts model traffic using scripted event streams. Run `node judge-browser.mjs` for actual on-device generation in fresh Chrome with public model downloads, and `node tests/browser-failures.mjs` for intentional connection failures. No suite requires an API key.

## What runs where

- [research.mjs](research.mjs) fits training-only estimates and evolves policy nominations with NSGA-II. [engine.mjs](site/engine.mjs) checks support, affordable probes and typed compositions, scores the previews and makes the final selection. Manual-only options can be stronger than the nominated routes.
- [API model](site/live.mjs) uses an independent, deliberately narrow workflow for one unranked calculation. Select **Load partner network** and approve its named origin to inspect the data-only [offer auditor](https://esp-atlas-peer.victoriousopal16.chatgpt.site/). The caller loads the manifest and pinned graph. Discovery alone does not exercise inference.
- BYOK allows up to three requests to one selected provider. Mozilla Otari is the default and consumes account credits. OpenRouter uses its free pool. Other providers can incur charges. The caller checks a read-only site action, delegates and compares the returned totals. The partner never receives the key. No creator key, proxy, tracking or persistent key storage is used. Clear key or close to cancel. Dispatched requests can still be charged. Only enter credentials in a deployment you trust.
- The two static origins need correct JSON MIME types, HTTPS, CORS for public artifacts and the policies in each _headers file. For model-worker.mjs only, serve the dedicated script and download policy in serve.mjs. This policy allows WebAssembly and the two download services. Keep the page itself isolated from downloaded scripts. The deployed Cloudflare-backed Sites versions serve these assets through a read-only Worker. A different origin requires updating peer bindings in the manifest, links, runtime, security policy and partner landing page. Graph changes require reviewing and updating the pins.

## Verification and provenance

The [organizer checker](https://github.com/cognizant-ai-labs/agentic-web/tree/7d00d2bb923befe3646601a513a8fcd0c816bb74/conformance) can be run from its own checkout with the app serving locally.

```sh
node conformance/check_site.mjs http://127.0.0.1:8787/ --local-site
```

The checker uses simulated model replies when a matching provider key is unavailable. Judge the key-free browser model separately. The browser suites check the data-only partner independently of the checker. Provider acceptance, official judging and future availability require separate verification.

The design draws on [Evolutionary Surrogate-assisted Prescription](https://github.com/Sivakumarraj/neuro-san-esp) and the [Open Agentic Web profile](https://github.com/cognizant-ai-labs/agentic-web/blob/main/docs/worldwide_agentic_web_mvp_spec.md). The earlier personal research atlas supplied the terrain concept and procedural renderer. This project adds a route map, benchmark, comparison and trace views, a new evolutionary search, a standalone browser runtime and partner network. All rate cards, research cases and services in the benchmark are synthetic. This is an independent project by Sivakumarraj.
