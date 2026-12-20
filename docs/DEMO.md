# Demo guide

The accompanying walkthrough is about 77 seconds long. It uses recorded browser footage, on-screen captions and an original instrumental soundtrack. This script is optional if the team wants to record a spoken version.

## John · Problem and capture

A customer tells us their payment failed. We need to see what happened, but asking for a screen recording could expose their card details. In ReplayGuard I’ll select an internal server error, fill synthetic inputs and press Pay. We can see exactly where the checkout stopped.

## Daniel · Replay and AWS

Watch the replay. The fields appear in order, and each shows a fixed mask. The privacy log confirms which values were omitted. We use the AWS open-source Cedar engine in the browser. Here it allows a masked recording and denies one containing a raw field value. When I turn exports off, Cedar blocks the download and test generator. I’ll turn them back on for the test.

## Kavin · Automated testing

ReplayGuard generates a Playwright test using fresh synthetic inputs. The local reproduction check passes because we got the expected 500. Now I’ll require a successful checkout. This time the check fails. With the simulated fix, we get a 200 and a confirmation, so it passes. We can download the test and keep it in our regression suite.

## Before submitting

- Verify the team’s student profiles and the event’s current requirements.
- Use the source package for a repository accessible to judges. Exclude dependencies, credentials and personal recordings.
- Supply the repository link, the project write-up and a viewable demo video under three minutes. Check link accessibility from a signed-out browser.
- Confirm the team roster before the final submission.
