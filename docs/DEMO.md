# ReplayGuard demo · 2 minutes 35 seconds

Use synthetic inputs and keep alerts disabled. Keep email addresses and link tokens off screen.

| Time | Show | Say |
| --- | --- | --- |
| 0:00–0:15 | Overview and checkout failure group | A customer reports a failed payment. QA needs the sequence that triggered it. A screen recording could expose personal details. |
| 0:15–0:40 | New capture, simulated HTTP 500, synthetic inputs, Pay | The sandbox keeps named events, timing and the response. The failed checkout opens a replay. |
| 0:40–1:00 | Select a timeline event, Export, Session JSON | Here is the exact metadata we can export. Typed values, page text, request bodies and cookies are excluded. |
| 1:00–1:25 | Privacy, Run checks, View Cedar policy | The AWS open-source Cedar engine runs in this browser. This test recording containing a raw value is denied. |
| 1:25–1:47 | Overview, Replay latest error, Investigate, Minimize steps | ReplayGuard reruns the sandbox while removing events. Nine trials show that four fields and submit are required for this fixture. |
| 1:47–2:12 | Investigate, Compare outcomes | The same inputs fail against the original response. With a simulated fix, both status and confirmation pass. |
| 2:12–2:35 | Generate test, Check the fix, choose a framework | The team can keep the expected result as a regression test in CI without copying a customer's form values. |

Open the local app or the private site as its owner. Share the repository and recording through the event form.
