# ReplayGuard · Team culprits

**Privacy-preserving bug reproduction and automated testing**  
Winter Hacks 2026 · Bharat Builds Tour

During a winter sale, a shopper reports that checkout failed after pressing Pay. Developers need the sequence of actions and the observed result. A recording that includes form contents or authentication data can expose the customer.

ReplayGuard checks a public page’s HTTP response, timing, title, language, viewport, main heading and image alt attributes. The Chrome extension can inspect a rendered page or record a flow on a local or authenticated test site. Reports exclude URLs and typed values.

ReplayGuard records an approved vocabulary of events and their timing. A tester can reproduce a failure using synthetic values, reduce it to the required actions, compare a simulated fix and export a regression test. The privacy inspector shows exactly what a session contains.

The dashboard groups related errors and measures timings. A team can assign a bug, prepare a reviewed ticket and share a time-limited snapshot with a selected workspace member. The Chrome recorder captures opt-in event timelines on authorized pages. External pages need reviewed selectors to turn a scaffold into a working Playwright test.

## AWS

The bundled AWS open-source Cedar engine runs through WebAssembly. It decides whether the studio can save, export or generate a test based on the validated event shape and export setting. Privacy shows live permit and deny examples. The core demo runs locally with Node.js 24. Hosted team records use a Worker and D1. Amazon Bedrock is an optional adapter.

## AI tools and credits

ChatGPT and OpenAI Codex assisted extensively with implementation, testing, debugging, documentation and the demo. The sample product image was generated with OpenAI image generation. Third-party components and licenses are listed in [the notices](../licenses/README.md).

## Reproduce the result

Run `node scripts/proof.mjs` to repeat the local Cedar decisions and inspect the Cove events HTML fixture. Run `npm test` to execute the 32 Node.js tests. External responses are simulated in those tests. The extension and six-profile browser matrix need separate verification.

Run `npm start` and open [the dashboard](http://127.0.0.1:4173/). Choose Websites → Try sample page to inspect the events page and generate a Playwright test. Open RG-1048 or use New capture → Forma demo to capture a simulated HTTP 500. Under Investigate, run Minimize steps and Compare outcomes. The checkout fixture should reach HTTP 500 after five required actions. The corrected simulation should return 200 with a success message.

The checkout is a controlled fixture. Value-specific bugs and backend dependencies need separate investigation. The reducer tries one omission at a time. It cannot guarantee a global minimum. All diagnostic suggestions require verification.
