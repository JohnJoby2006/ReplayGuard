# ReplayGuard

**Team culprits**  
John Joby C · Daniel J · Kavin M  
Winter Hacks 2026 · Bharat Builds Tour

## Short pitch

ReplayGuard turns a checkout failure into a repeatable Playwright test while keeping the customer’s typed information out of the recording.

## Problem

A shopper reports that checkout failed. A screenshot might show the final message, but it leaves a tester guessing about the preceding actions. A screen recording can expose the shopper’s email or payment details. QA teams need to reproduce the failure without asking for that information.

## What we built

ReplayGuard records only approved event names and their timing, plus the session details and outcome. A developer can scrub through the reconstructed checkout, jump directly to the failed request and inspect which fields were omitted. The tool exports a masked session, a Markdown bug report and a Playwright TypeScript test using synthetic values.

The first test mode checks whether the bug is reproducible. The second changes the assertion to require a successful checkout. In the walkthrough, a simulated 500 response first passes the reproduction test, then fails the regression check. Switching the same flow to a simulated 200 demonstrates the expected fix.

## Where AWS fits

We use AWS open-source Cedar through the bundled WebAssembly engine. The application validates recording structure and passes the resulting facts to Cedar. Its policy controls saves, downloads and test generation. The Privacy view evaluates live authorization requests, including a synthetic example containing a raw input value. Turning off exports changes the relevant decisions from Allow to Deny. All of this runs locally.

## Scope

The demonstration supports one checkout flow with four fields, eight milestones and three simulated outcomes. An opt-in adapter allows a compatible test checkout to supply the same milestones. The prototype does not process real payments. The next step is to add more application templates and server-side enforcement for shared workspaces.
