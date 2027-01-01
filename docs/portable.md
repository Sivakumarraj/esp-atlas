# Run a portable Atlas agent

1. Open **Build an agent**. Enter “I need 500 GPU hours. Can you keep it below $297.33?” and choose **Generate**.
2. Choose **Test locally**. Aurora costs $300 and Orbit costs $306. Both exceed the limit. The preview makes one local calculation with fictional prices and no model calls.
3. Expand **Import or export network JSON**. Choose **Export JSON** to copy the definition or **Download .network.json** to save it as `atlas_gpu.network.json`.
4. Paste the file contents in another Atlas builder and choose **Import JSON**, then **Test locally**. With no private cap, Aurora wins by $6. **Save agent** adds the task to the map in that browser.

The name, task and normalized request are public fields in the file. Keep sensitive information out of the name. A generated price limit applies only to the current builder preview. Add the limit again in the map request before running a saved agent. Imports also accept the original three-field Atlas configuration.

## What the file can do

Each file contains one front agent, a single site action, typed input and output schemas and explicit denials for private context in every direction. The local preview validates the graph and arguments against a fresh definition before dispatch. It executes a fixed handler without evaluating imported instructions. Altered permissions, routes, actions, schemas, extra fields and unknown inputs fail validation. Imports are limited to 8,192 characters.

| Task | Required host action | Preview output |
| --- | --- | --- |
| GPU | `verify_offers` | Two totals in USD cents, winner and difference for the specified 1–744 hours |
| Weather | `plan_read` | Supported city request and the Open-Meteo destination |
| Events or resources | `plan_read` | Requested task and the organizer homepage host |

Service previews only plan the read. To get current results, run the saved task on the map and review each consent request. A saved task uses the map’s reviewed workflow.

## Reproduce the preview

From the repository root, run `node --test tests/builder.test.mjs tests/decision.test.mjs`. To inspect an actual export, put the downloaded file in the root and run this in a Node.js module or REPL.

```js
const { readFile } = await import('node:fs/promises')
const { previewNetwork } = await import('./site/builder.mjs')
const graph = JSON.parse(await readFile('atlas_gpu.network.json', 'utf8'))
console.log(previewNetwork(graph, { fixture: 'gpu500' }))
```

The argument must match the file’s single allowed input. For a London weather agent, use `{ request: 'Check weather in London' }`.

## Host requirements

The JSON follows the [portable data profile](https://github.com/cognizant-ai-labs/agentic-web/blob/7d00d2bb923befe3646601a513a8fcd0c816bb74/docs/worldwide_agentic_web_mvp_spec.md#22-portable-data-profile). A separate host must register the matching read-only action in `actions.agentTools`, bind its `website_` toolbox name and enforce input and output schemas. An unavailable action must stop the run. Publication also requires the host’s own manifest, policies and browser runtime. Exporting a graph leaves the public site and its manifest unchanged.

The four example graphs passed the [reference kernel](https://github.com/cognizant-ai-labs/agentic-web/blob/7d00d2bb923befe3646601a513a8fcd0c816bb74/skills/agentify-website/runtime/kernel.js) and local [network rules](https://github.com/cognizant-ai-labs/agentic-web/blob/7d00d2bb923befe3646601a513a8fcd0c816bb74/conformance/network_rules.mjs) with matching host action declarations. The rules reported informational notes for a single agent and named actions. These checks cover the graph only. A new host needs its own end-to-end verification.
