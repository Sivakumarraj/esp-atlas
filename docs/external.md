# Independent GPU quote check

[Helios Core Facility](https://labcommons-facility.rajathgadagkar.workers.dev/) publishes demo prices for an eight-GPU H100 SXM5 node. Atlas compares the academic and external tiers for the same node, duration and example slot. One node-hour covers all eight GPUs. The publisher accepts 1–12 whole hours. Keep this comparison separate from the fictional Aurora and Orbit monthly bills.

## Observed example

An isolated Chrome 159 session on a loopback test page contacted the public publisher on 1 January 2027 at 07:34 UTC. The first example slot was 10 December 2026 at 00:00, already in the past. The publisher gave no time zone. The browser reported the following terms for three hours.

| Tier | USD per node-hour | Setup | Total |
| --- | ---: | ---: | ---: |
| Academic | $32 | $0 | $96 |
| External | $88 | $0 | $264 |

The rates and quotes come from a single independent publisher. The check establishes that its arithmetic agrees with its catalog. Academic eligibility, inventory and real-world availability remain unverified. This integration cannot reserve a slot or take payment.

## How to reproduce

Give the Helios check a duration of three hours and approve the listed origin. A site hosting [the adapter](../site/external.mjs) must permit the Helios origin in both `connect-src` and `frame-src`. Use HTTPS or loopback. Run `node --test tests/external.test.mjs` for offline protocol, pricing and cancellation tests.

1. After consent, Atlas reads the [public manifest](https://labcommons-facility.rajathgadagkar.workers.dev/agent-manifest.json). It checks the network, coordinator, action names and fixed bridge path.
2. The publisher's [Action Bridge](https://labcommons-facility.rajathgadagkar.workers.dev/bridge/action-bridge.html) runs in a sandboxed cross-origin frame. Atlas checks both the sender window and origin before opening a dedicated message channel. It requires both [actions](https://labcommons-facility.rajathgadagkar.workers.dev/bridge/bridge-actions.js) to declare read-only access.
3. Atlas reads `get_facility_catalog` once, then calls `check_slot_quote` twice. These are browser messages. Network tools show the requests to load the bridge and its static files. The publisher sees the usual network metadata and caller origin. Atlas sends random request identifiers, the instrument ID, duration, example slot and rate tiers. The private limit, prompt and API keys stay out of these messages.
4. Atlas checks the returned terms against the catalog and recomputes each total in cents. A mismatch stops the check. The full read has a 20-second time limit. Atlas closes the channel and removes the frame on success, failure or cancellation. The evidence timestamp records when the browser checked the quotes.
