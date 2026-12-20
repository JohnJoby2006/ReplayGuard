# Optional live walkthrough · 2 minutes 35 seconds

Use synthetic inputs and keep alerts disabled. Keep email addresses and link tokens off screen.

| Time | Show | Say |
| --- | --- | --- |
| 0:00–0:15 | Websites → Try sample page | A QA engineer wants to check a community events site. This report shows the initial HTML and response time. |
| 0:15–0:40 | Page test, View Playwright test, then close the dialog and open RG-1048 in Sessions | The generated page test checks the rendered site. For a failed payment, this second example shows how we reconstruct a known interaction. |
| 0:40–1:00 | Select a timeline event, Export, Session JSON | Here is the exact metadata we can export. Typed values, page text, request bodies and cookies are excluded. |
| 1:00–1:25 | Privacy, Run checks, View Cedar policy | The AWS open-source Cedar engine runs in this browser. This test recording containing a raw value is denied. |
| 1:25–1:47 | Overview, Replay latest error, Investigate, Minimize steps | ReplayGuard reruns the sandbox while removing events. Nine trials show that four fields and submit are required for this fixture. |
| 1:47–2:12 | Investigate, Compare outcomes | The same inputs fail against the original response. With a simulated fix, both status and confirmation pass. |
| 2:12–2:35 | Generate test, Check the fix, choose a framework | The team can keep the expected result as a regression test in CI without copying a customer's form values. |

Open the local app or the private site as its owner. Share the repository and recording through the event form.
