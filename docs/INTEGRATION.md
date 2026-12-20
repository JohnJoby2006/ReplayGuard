# Connect an instrumented test checkout

The integration module supports four fields and three outcomes. The application owner explicitly reports each step, with user consent. It attaches no listeners and makes no requests to a recording service.

Copy `integration.js`, `core.js`, `policy.js` and the `vendor` directory from `dist` to the same directory in your own test application. Preserve the included licenses. Serve them over HTTP or HTTPS. Call the adapter from the corresponding existing application callbacks.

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
