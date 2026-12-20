# ReplayGuard

**Reproduce checkout failures without recording what a customer typed.**

Team culprits · Winter Hacks 2026 · John Joby C, Daniel J and Kavin M

ReplayGuard turns a short checkout recording into an interactive timeline, a redacted bug report and a Playwright test. Its AWS component is the open-source Cedar authorization engine, compiled to WebAssembly and executed in the browser. The local demo needs no AWS credentials or cloud resources.

## Launch locally

Use Node.js 20 or newer. Extract the project folder and run the following command from that folder.

```sh
npm start
```

Open [ReplayGuard on this computer](http://127.0.0.1:4173). The front end, font, images, icons and Cedar module are included in the archive. No package installation is needed to view the app. Opening the HTML directly from disk will prevent the browser from loading the modules.

## Try it in one minute

1. Press Play in the opening recording or select a timeline event. Watch the masked fields and the payment response.
2. Choose **New capture**, select a simulated 500, 504 or 200 response, then **Fill test data** and **Pay**. Only use synthetic inputs.
3. Open **Privacy log** and download **Export → Session JSON**. The data contains field identities and times. There are no field values, headers or request bodies.
4. Open **Privacy**. Cedar allows a masked record and denies the example containing a raw value. Switch exports off, check the two changed decisions, then switch exports back on.
5. In a failed session, select **Generate test → Run check**. The result should pass because the recorded failure is reproducible.
6. Select **View code → Check the fix → Run check**. The same failure now fails the success assertion. Select **Try fixed response** to rerun with a simulated 200.
7. Download the TypeScript test. **Test suite** keeps the selected modes for later use in this browser.

The built-in check drives a second instance of the local checkout. The downloaded test runs separately under Playwright. The payment response comes from a local stub. There is no payment processor or live charge.

## Run the tests

The unit tests use Node and the same Cedar binary shipped with the browser app.

```sh
npm test
npm run check:cedar
```

For the Playwright suite, install the development dependency and Chromium first. The configuration starts the local server automatically. Three generated specifications cover the bundled scenarios. Two more tests cover the application flow and phone layout.

```sh
npm ci
npx playwright install chromium
npm run test:e2e
```

To try a downloaded regression test, put it under `tests/`. A regression specification for a failed recording is expected to fail until the response is fixed. In Windows PowerShell, this example changes only the fixture for that run.

```powershell
$env:REPLAY_SCENARIO = "success"
npx playwright test tests/rg-1048-regression.spec.ts
Remove-Item Env:REPLAY_SCENARIO
```

On macOS or Linux, use `REPLAY_SCENARIO=success npx playwright test tests/rg-1048-regression.spec.ts`. Run reproduction specs without that override.

## What runs where

| Component | Purpose |
| --- | --- |
| [Recorder and compiler](dist/core.js) | Accept eight approved event names, validate the sequence and generate TypeScript and Markdown |
| [Cedar gateway](dist/policy.js) | Ask Cedar to authorize saves, exports and test generation |
| [WebAssembly](dist/vendor) | Execute the bundled, unmodified Cedar 4.16.0 web package locally |
| [Checkout](dist/checkout.js) | Provide a deterministic local checkout and reconstruct the masked states |
| [Studio](dist/app.js) | Drive the session player, timeline, report exports, test suite and policy controls |
| [Integration module](dist/integration.js) | Let an opt-in test checkout emit the supported milestones |
| [Playwright fixture](dist/checkout.html) | Give downloaded tests a repeatable target |

## Privacy and limits

- The recorder accepts the first occurrence of each approved field, the payment action and its outcome. It never stores DOM snapshots, typed values, authentication data, HTTP bodies, request headers or screenshots.
- Time, event order and outcome are metadata. A session can still be sensitive. The demo uses local storage and no account login. Anyone with access to the browser profile could access saved recordings. Delete a local recording from **Sessions** to remove it and its linked tests.
- The player shows a reconstruction of the Forma checkout. It does not watch arbitrary tabs. An imported checkout is mapped to the same visual template. Value-specific bugs, layout differences and unmodeled actions will not be reproduced.
- Cedar evaluates metadata supplied by the local application. The client policy can reduce accidental disclosure. Production authorization requires independent enforcement on a trusted service. Missing or broken policy initialization blocks new saves, test generation and exports.
- Error hints are deterministic suggestions tied to simulated status codes. They do not establish a server-side root cause.
- [Integration guide](docs/INTEGRATION.md) · [Hackathon write-up](docs/SUBMISSION.md) · [Demo guide](docs/DEMO.md) · [Third-party notices](licenses/README.md)

## AWS open-source reference

[AWS announcement of Cedar](https://aws.amazon.com/about-aws/whats-new/2023/05/cedar-open-source-language-access-control/) · [Cedar source](https://github.com/cedar-policy/cedar) · [Cedar WebAssembly bindings](https://www.npmjs.com/package/@cedar-policy/cedar-wasm)

For static hosting, serve the contents of `dist/` from one origin. Serve JavaScript modules as JavaScript and the Cedar binary as `application/wasm`. The project uses the hackathon’s local AWS open-source path. No AWS cloud deployment is required for this configuration.
