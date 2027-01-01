# Contributing to ESP Atlas

Use Node 22.12+ and a current Chrome build. Run `node serve.mjs` and open http://127.0.0.1:8787. The auditor runs on port 8788. Run `node --test tests/*.test.mjs` and the Chrome tests documented in README. Do not post API keys or private limits in issues.

For new quote adapters, provide a sample with documented units, region, effective date, SKU and publisher. Reject duplicate, stale, incompatible or malformed data. Keep partner contact opt-in. Include tests covering refusal, outage, invalid data and a real browser result. Do not add purchases, automatic billing, or credentials to the application.

Network changes need explicit schema review and matching release pins in site/live.mjs. Submit focused changes with reproduction steps, browser version, provenance and license details.
