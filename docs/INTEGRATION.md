# Connect an instrumented test checkout

The integration module supports four fields and three outcomes. The application owner explicitly reports each step, with user consent. It attaches no listeners and makes no requests to a recording service.

Copy `integration.js`, `trace.js`, `core.js`, `policy.js` and the `vendor` directory from `web` to the same directory in your own test application. Preserve the included licenses. Serve them over HTTP or HTTPS. Call the adapter from the corresponding existing application callbacks.

```js
import {createCheckoutCapture} from './replayguard/integration.js'

// Call only after consent. In a real integration, each method belongs
// in the matching event handler and receives no typed data.
const session = createCheckoutCapture({consent: true})
session.field('email')
session.field('card')
session.field('expiry')
session.field('cvv')
session.pay()
session.request()
const sanitizedJson = await session.finish(500)
```

Use the observed test response code of 200, 500 or 504 at completion. Call `session.cancel()` if consent is withdrawn. The adapter returns a JSON string in memory. Save it locally from the test app with explicit user action. The supplied `examples/instrumented-checkout.json` illustrates the format.

Open **Sessions → Import JSON** in ReplayGuard to reconstruct the recording. An imported record gets a new local ID. Extra data, unexpected keys, missing fields, invalid times and unknown responses fail validation. Only one completed checkout per file is supported. The application accepts files up to 16 KB and event times within an hour.

The adapter has a separate lifecycle from the studio. It uses Cedar within the integrating app. The export switch applies only inside the ReplayGuard workspace. Apply your own consent and export controls in the integrating app.

## Run a generated test on your staging application

The default target is the bundled checkout stub. To use your own isolated test environment, provide stable test IDs for email, card, expiry, cvv, pay and result. The result element must expose a data-status attribute and the confirmation or error message from your app. Adjust the generated assertion to match your wording.

Set `REPLAY_BASE_URL` to the staging origin and `REPLAY_CHECKOUT_PATH` to a path beginning with a slash. Use only a non-charging sandbox and synthetic data. Review selectors and assertions before running. The generator does not reproduce authentication, unrelated APIs or arbitrary page structure.

## General event monitor

Copy `web/monitor.js` and `web/trace.js` together. Start only after explicit agreement on an authorized test page.

```js
import {monitorPage} from './replayguard/monitor.js'

function startAfterConsent(consent, showReview) {
  return monitorPage({
    consent, page: 'login',
    onReport(snapshot) { showReview(JSON.stringify(snapshot, null, 2)) }
  })
}
```

Choose login, checkout, profile or other. Call `monitor.assert(false)` on the returned monitor when an application-specific assertion fails. Call `monitor.stop()` to finish or `monitor.cancel()` to discard. The first terminal signal ends recording and restores fetch. Page timing may be missing if monitoring starts after load.

The monitor observes the first input event per control, button clicks, submit and validation events, JavaScript errors, unhandled promise rejections and fetch calls through the instrumented window. A button with no detected response for 2.4 seconds can be flagged even if working. Fetch responses from 400 through 599 are errors. XHR, cached fetch references, other frames, workers and full renderer crashes are outside this monitor. The Playwright scaffold listens for crash events from outside the page. The crash example on the dashboard is sample data.

## Chrome recorder

1. Download the Chrome ZIP in Tools and extract it. Use Chrome's Manage Extensions screen, developer mode and Load unpacked. Select the directory containing manifest.json.
2. Open an authorized test page. Choose a page category, confirm permission and start. Keep that tab open and stop before navigation.
3. Open the extension again and stop. The first error can end a recording automatically. Inspect the JSON, download the report or scaffold and discard the recording when done.
4. Import the JSON in Sessions. The timeline shows event types and time. Review the suggested test IDs, map them to staging selectors and set `REPLAY_TEST_URL` before running the scaffold.

