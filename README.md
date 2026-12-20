# ReplayGuard

**Check a website, replay a masked browser interaction and turn it into a Playwright test.** Built by team culprits for Winter Hacks 2026.

A customer sees a payment error during a winter sale. QA needs to recreate it without asking for a screen recording that might expose a card number. This demo follows the bug from four masked field events through an HTTP 500 to a passing check against a simulated fix.

## Review in two minutes

Run the following with Node.js 24 at the repository root. These commands use the bundled Cedar engine and local fixtures. They require no AWS keys.

```sh
node scripts/proof.mjs
npm test
npm start
```

The first command runs six policy decisions and inspects the included events page. The second runs the Node.js suite. Once the server starts, open [Privacy](http://127.0.0.1:4173/#privacy) and toggle **Allow exports and generated tests**. A valid session remains savable while exports are denied. Use [the checkout failure](http://127.0.0.1:4173/#session/1048) to reproduce the original error and check the simulated fix. Use [Websites](http://127.0.0.1:4173/#websites) for a different page.

## How the components fit together

- The JavaScript studio reconstructs sessions from typed event names and timing. It uses local browser storage. The opt-in Chrome extension exports a restricted JSON record for review.
- Application code validates allowed keys and value types. [AWS open-source Cedar](web/policy.js) evaluates authorization in WebAssembly using the validation flags and export setting. If initialization fails, protected actions stay blocked. The extension uses shape validation separately.
- The website checker inspects one public HTML document. The local server uses Node.js and SQLite. The hosted workspace uses a Cloudflare Worker and D1. The optional Amazon Bedrock adapter is outside the demonstrated AWS path.
- [Playwright generation](web/generator.js) produces TypeScript tests. An external site's interaction test requires selector review and a safe staging target.

## Development history and attribution

This repository preserves three dated source snapshots from the build workspace. The private hosting identifier has been removed from their history, so the exported Git hashes differ. The snapshots cover the checkout and Cedar workflow on December 18, the team workspace and recorder on December 19 UTC, and multi-site checks on December 20. The submission update adds reproducible demo commands and documentation. The history records tool-generated commits and does not establish individual team contributions.

**AI disclosure.** Team culprits used ChatGPT and OpenAI Codex extensively for implementation, test writing, debugging, documentation and demo preparation. The fictional store product image was generated with OpenAI image generation. See the [third-party notices](licenses/README.md) and the [submission write-up](docs/SUBMISSION.md).

## Run it

Use Node.js 24. Extract this project, open a terminal in the directory with package.json and run `npm start`. Visit [ReplayGuard](http://127.0.0.1:4173/). No cloud credentials or npm installation are required to run the demo or unit tests. The development server binds only to loopback and uses a single local Admin identity. Never expose it as a multi-user service.

## Test a website

1. Open [Websites](http://127.0.0.1:4173/#websites). Try **Try sample page** for a local events page. To check your own public site, enter a public HTTPS address, confirm permission and choose **Run page check**. Use a public path without credentials, sensitive identifiers, query strings or fragments.
2. Review the HTTP response, elapsed time, page structure and image alt attributes. The server makes an anonymous GET and reads up to 512 KiB of the first HTML document. It can follow three same-host redirects, allowing a change of www prefix. It never follows links or submits forms. A 12-second timeout, login requirement or network policy can prevent inspection. This is a basic structural check. It cannot establish accessibility compliance or verify every interaction.
3. For a local site, a page requiring sign-in or a JavaScript application, choose **Browser recording**. Extract the included Chrome extension ZIP and load the folder with manifest.json using Chrome's Manage extensions → Developer mode → Load unpacked. Open your authorized test page, confirm permission in ReplayGuard and choose **Check rendered page** or **Start recording**. Stop before leaving the page. Review and download the session JSON, then select **Import recording**. The rendered check has no HTTP status. Use a fresh capture for each page.
4. Select **Page test** or **Playwright test** and review the metadata before downloading the spec. Run it separately with Playwright. See [the integration guide](docs/INTEGRATION.md) for Windows commands and flow setup.
5. Return to **Website history** or **Sessions** to find results. Public URLs go to the checking server and target. They stay out of reports, saved sessions and generated tests. **Remember this address on this device** saves the address separately in browser storage for repeat checks. Otherwise it stays in tab memory until reload. A random number identifies the page in the session. Removing its last session also removes a remembered address. Browser recordings can be imported without giving ReplayGuard any address.

## Try the Forma sandbox

1. Open **Overview → Replay latest error** or search Sessions for RG-1048. Try **New capture → Forma demo** to record a checkout with dummy data.
2. In **Investigate**, choose **Compare outcomes** to compare a payment failure with the simulated fix. **Minimize steps** checks shorter paths by removing one event per trial. **Repair a selector** suggests a verified role-based fallback on a checkout variant with a changed button ID.
3. Choose **Generate test**, then Playwright, Cypress, Puppeteer or Selenium. **Reproduce result** expects the observed response. **Check the fix** expects a successful payment. **Run check** runs an equivalent check on the built-in form. Run the downloaded code separately with its named framework.
4. Open **Export** and inspect the exact event metadata before downloading JSON, Markdown or a PDF. **Privacy** shows live AWS open-source Cedar decisions.
5. In **Overview**, select a bug group, assign it and save a shared snapshot to **Team**. Use **Tools** for the extension, CI and cross-browser configuration.

## Scope and privacy

The Forma checkout supports four named fields and HTTP 200, 500 or 504. It never sends a real payment. A replay reconstructs the fixture with masks. Value-dependent bugs and live backend behavior require further investigation. General page recordings show event timelines. Their Playwright scaffolds require reviewed selectors.

The studio uses the bundled [AWS open-source Cedar engine](https://github.com/cedar-policy/cedar) via WebAssembly before saving, exporting and generating a test. The browser export switch applies to this studio. The extension uses its own fixed schema and review. Timing, page category and outcome are still sensitive metadata. Use authorized test environments and synthetic data.

Sessions and saved tests are stored in the current browser profile. Delete recordings from Sessions to remove them and associated tests. **My recordings** excludes the labeled demo samples. Dashboard groups match source category, page type, failure type, status and the local website identifier when present. Similar errors can have different causes. Average reproduction time counts completed in-browser reproduction runs.

The board stores a masked snapshot for all team members. Separate read-only links are scoped to one recipient for 1, 24 or 168 hours. Revocation blocks future opens. Previously viewed data and downloads cannot be recalled. A display name on a bug is an assignment label. Site access and matching Team roles are separate. Admins manage roles and alerts. Developers assign, resolve and share. Testers report and review. Ticket and email drafts require human review and submission. Keep private links out of public tickets.

## Tests and CI

```sh
npm test
npm ci
npx playwright install chromium
npm run test:e2e
```

For six profiles use a runner with Chrome and Edge installed, then run the following commands.

```sh
npx playwright install chromium firefox webkit
npm run test:matrix
npx playwright show-report
```

The matrix uses Chrome, Edge, Firefox, WebKit and emulated Pixel 7 and iPhone 13 profiles. Place reviewed Playwright files in `tests/`. A regression test deliberately fails on the broken fixture. Set `REPLAY_SCENARIO=success` to simulate the fix. The separate Cypress, Selenium and Puppeteer exports target the local checkout. Use their own test environments. For a fixed run change their fixture URL to `?scenario=success` or use a matching isolated checkout.

The GitHub Actions workflow in `.github/workflows/replayguard.yml` runs tests on pushes, pull requests and manual triggers when installed in a repository with Actions enabled. The Chrome ZIP is in `web/downloads/`. Rebuild with `node scripts/extension.mjs` on a machine with the zip command.

## Server and optional providers

The local database is `.rg-data/workspace.sqlite`. The private deployment runs a Worker with a D1 binding named `DB` and migrations under `drizzle/`. Its authentication layer must verify and supply `oai-authenticated-user-id` and `oai-authenticated-user-email`. Never trust client-supplied identity headers. Initialize the workspace while the site is owner-only. Set `RG_OWNER_EMAIL` to restrict first sign-in if needed. `npm run build` embeds web assets into `dist/server/index.js`. The included database schema uses drizzle-kit 0.31.4 and drizzle-orm 0.44.4 for migration development only.

Configure secrets only in a trusted server environment. Never commit them to the repository.

- For Amazon Bedrock Converse set `AWS_BEARER_TOKEN_BEDROCK`, `AWS_REGION` and `BEDROCK_MODEL_ID` for an accessible model. Enable Bedrock in chat. The studio sends the masked session and selected question category to its server. Bedrock receives selected facts and the question category. The original typed question stays in the browser. Responses are hypotheses for review.
- For automatic email alerts set `RESEND_API_KEY`, `ALERT_FROM` and `ALERT_TO` with an approved sender and destination. An Admin must enable delivery in Team. A first board save for a critical group, including demo groups, can then trigger an email. Leave delivery off while rehearsing.

Provider calls can incur usage costs. Without credentials the assistant uses local troubleshooting rules and email uses reviewed drafts. Adapter tests mock both providers. The AWS component for the hackathon is Cedar, which runs locally. No AWS cloud deployment is included.

[Integration guide](docs/INTEGRATION.md) · [Demo](docs/DEMO.md) · [Submission draft](docs/SUBMISSION.md) · [Third-party notices](licenses/README.md)
