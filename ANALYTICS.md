# How to count a flight

[Play without measurement](https://null-divinity-extended.vercel.app/?analytics=off) · [Privacy notice](https://null-divinity-extended.vercel.app/privacy.html) · [Event definitions](src/metrics.ts) · [Storage protocol](server/aggregate.ts)

A page can load, sit on the title and close. It should count as a visit and a successful load, with **zero starts**. The first active flight in the tab records a start. Pausing, rendering another frame, dying, restoring or reloading the same tab does not keep adding starts.

## Where to look

1. In the [Vercel dashboard](https://vercel.com/dashboard), select **null-divinity-extended → Analytics**. Use **Web Analytics** for visitors, page views, referrers, browser and device categories. Choose the same UTC date range as the play totals. Vercel rotates the visitor hash daily. Visitors over a week can include someone who returned on different days.
2. For a current signal, open the **Logs** tab for the same project. Filter to production, route `/api/flight`, then search for `flight`. Logs contain one line per accepted batch, for example `flight started showcase extended visit_second`. Count **keys**, not log lines. A line containing `check` is a diagnostic. Logs are short lived and access is private.
3. For accumulated play milestones, open the team’s **Storage → null-divinity-extended-counts → Browser → reports**. Download the relevant `YYYY-MM.json`. In the private release kit, open **10-Analytics/Play-Report.html** and select one or more monthly files. The viewer runs locally. It does not ask for a token. The `diagnostics` folder is separate. A new month has no report until an eligible event arrives.

The private JSON is also readable without any tools. Each day has `counts`, the number of successful checkpoints (`snapshots`) and the UTC 45-minute window index of the last checkpoint (`slot`). Missing keys mean no recorded events. A day with no file is unknown. Keep the report private. No application endpoint serves it.

## What each number means

| Key | When it increments, at most once per tab |
| --- | --- |
| `ready` | The game initialized. The visitor can still leave without playing. |
| `failed` | An exception reached the startup error handler. A successful retry may also record ready. Failures before the script runs are invisible. |
| `started` | A campaign or showcase first enters active play. |
| `new_campaign`, `continued` | First entry in a run is Chapter 1 or a later saved entrance. A new run after reaching a saved entrance can put a tab in both groups. |
| `showcase`, `extended` | Played a separate preview, or reached any expansion flight via any route. These can overlap. |
| `enter_…`, `clear_…` | Campaign entrances and actual advances or mission completions. A discontinuous jump does not clear skipped chapters. |
| `visit_…`, `finish_…` | Preview entries and completions, including Penumbra. Independent of campaign results. |
| `campaign_complete` | The full route’s final completion flag after the choice in The First Morning. Watching a preview ending does not count. A continued campaign can count. |
| `return_play` | This browser profile already had a local played flag when a new tab entered play. Another open tab can qualify. |
| `played_…s` | The tab crossed 10, 30, 60, 180, 300, 600, 900, 1,200, 1,800, 2,700 or 3,600 seconds of active play. Pausing and hiding the tab suspend the clock. Gaps count for at most five seconds per tick. |

**Read the results conservatively.** For example, 40 recorded starts and 17 five-minute milestones suggest 17 tabs reached five minutes in that period. These are aggregate events without player IDs or cohorts. A play session can cross midnight. The start might be in the previous period. Multiple flights share tab milestones. Do not add overlapping groups or divide starts by unique visitors to claim a person-level conversion rate. The report cannot tell you an individual’s session length, retention or journey.

## Excluding a test

Before opening the game for QA, close other game tabs and use **[this link](https://null-divinity-extended.vercel.app/?analytics=off)**. It sets a local preference. Check the privacy notice for the link to opt back in. Without storage, include the parameter every time. A private window has independent storage. Use `?qa` to skip a single page load. WebDriver, non-production origins, the test, original, capture, bench and fixed-clock modes, Do Not Track and Global Privacy Control suppress measurement. The portable file has no analytics client. The test suite exercises reloads, blocked storage, filters, both endings, failures, preview isolation and the write budget.

## What crosses the network

The canonical web build can load the first-party Vercel script. The page URL is reduced to the origin and slash. Detailed inbound referrers suppress Web Analytics. An immediate reload inside 30 seconds is skipped if tab state survives. The [client](src/traffic.ts) sends small arrays of permitted event names to the same site, with no credentials or referrer, after a short batch window or on exit. There is no player ID, save, input stream, timestamp, position, score or precise location in that payload. The host processes requests and may retain ordinary infrastructure logs.

The [function](api/flight.ts) checks the origin, method, size, type and event vocabulary. It serializes writes on one instance, combines cumulative totals conservatively, checkpoints a private monthly Blob using conditional writes, and keeps interim counts in Runtime Cache. A well-behaved live instance writes the first eight checkpoints each UTC day, then at most once per 45-minute window when a new batch arrives. No scheduled job runs. Diagnostics use a separate file.

Limits matter. A quiet final interval may stay only in cache. Parallel instances, eviction, filtering, blockers, storage failures, the free usage ceiling and visitors who close before a batch leaves can lose counts. Without session storage, a reload can duplicate events. A public unauthenticated counter cannot verify a human behind a request. Use these signals to see where people start, stop and come back. They cannot certify competition results.

## Free plan and self-hosting

Vercel Hobby includes [50,000 Web Analytics events per team per month, with a one-month window](https://vercel.com/docs/analytics/limits-and-pricing). Custom Web Analytics events are a paid feature. Gameplay uses a standard Function plus [Runtime Cache](https://vercel.com/docs/caching/runtime-cache#pricing) and [private Blob](https://vercel.com/docs/vercel-blob/usage-and-pricing). The published Hobby allowances at release include 1 million cache reads, 200,000 cache writes, 1 GB-month of Blob storage, 10,000 simple and 2,000 advanced operations. Large cache entries can consume multiple units. Other projects share allowances. Check **Usage** if reports stop. Do not upgrade just to view a report.

Clones and static hosts can omit measurement entirely. Both the client gate and server origin refer to the published game. To operate an independent analytics deployment, update both origins and tests, publish your privacy terms, explicitly enable Web Analytics for that project and connect a **private** Blob store using the host-managed server binding. Never embed a store credential in JavaScript or commit a local environment file.
