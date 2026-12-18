# LendLoop

Neighbors share tools, agree on dates and confirm returns. A visitor sees only the names and categories of available tools. Members can list tools and request loans. Lenders manage approvals and returns, and moderators can remove listings and mark trusted lenders.

## Try it in two minutes

Open the standalone **LendLoop-Preview.html** in a browser, or run `npm install` and `npm run preview` to generate it. It works offline after generation. The preview uses the same React components and domain rules as the live app with fictional data in memory. The account selector, seeded loans and instant notifications exist only in the preview bundle.

1. You start as Mira. Click the four-person tent, choose **Request dates**, then select a start and return date. Select the same day twice for a one-day loan. Check **Requests → Incoming requests** to approve Eli’s request for the drill.
2. Use the avatar in the upper right to switch to Eli. Open **Requests → My requests** and the bell icon to see the approval. Confirm Mira’s overdue pruners were returned under **Incoming requests**.
3. Switch to Noah, the admin. Open the pasta roller and choose **Trust lender**. Check the badge on the pruners, then inspect **All loans**.
4. Switch to Guest to see the read-only catalog. Use **Reset demo** in the account menu to restore the starting data.

The artwork in public/images is illustrative. Common tools are matched by name, and other items use a category icon. The app does not store personal photos. Saved tools and the last viewed notification are local to the current device and account. The Manrope font is bundled under the SIL Open Font License in public/fonts/OFL.txt.

## Run the connected app

Use Node 22.18+ or Node 24, npm, Docker with Compose, a development Clerk app and the Convex CLI included in this project. The example assumes Docker Desktop and local Convex. A plain Next.js server alone does not run the backend.

1. Run `npm install`, then `cp .env.example .env.local`. In Clerk, enable the [Convex integration](https://docs.convex.dev/auth/clerk) and copy your publishable key and secret key into the respective Clerk variables. Note the issuer domain with its https prefix. Only values starting with NEXT_PUBLIC_ go to the browser.
2. Run `openssl rand -hex 32` three times. Set EVENT_KEY, CALLBACK_KEY and N8N_ENCRYPTION_KEY to distinct results in .env.local. Keep it private. These are server secrets. Never prefix them with NEXT_PUBLIC_.
3. Run `npx convex dev` and select local development (the anonymous local option also works). Leave the process running. Follow the CLI prompts if the initial auth configuration needs the issuer before the first push. Check the generated NEXT_PUBLIC_CONVEX_URL and the HTTP actions port reported by Convex. The usual local ports are 3210 for the client and 3211 for HTTP actions. The CLI creates convex/_generated. The files are intentionally excluded from the source.
4. In another terminal run `npx convex dashboard` and set the following **deployment** variables in Settings. Next.js environment variables are not automatically shared with Convex.

| Variable | Value |
| --- | --- |
| CLERK_JWT_ISSUER_DOMAIN | Your Clerk issuer URL, without a trailing slash |
| ADMIN_CLERK_IDS | Comma-separated Clerk user IDs. Leave empty to disable moderators |
| EVENT_KEY | Same random outbound key as Compose |
| CALLBACK_KEY | Same independent callback key as Compose |
| N8N_WEBHOOK_URL | http://127.0.0.1:5678/webhook/lendloop-events for a local backend |

5. Set CONVEX_SITE in .env.local to the HTTP **actions** origin reachable from n8n, typically http://host.docker.internal:3211 on Docker Desktop. Start n8n with `docker compose --env-file .env.local up -d`. Open http://localhost:5678 and create the local owner account. Use this isolated instance only with trusted editors. The compose file permits the built-in crypto module and environment access for the Code nodes. Do not import untrusted workflows.
6. Import n8n/failure.json first and save it. Import n8n/requests.json and n8n/overdue.json. In each workflow’s settings, select **LendLoop • Error log** as its error workflow, then save and publish both workflows. n8n assigns IDs at import, so this association is a setup step. Use the production webhook path, not the temporary test path.
7. Run `npm run dev`, visit http://localhost:3000 and use two different Clerk accounts in separate browser profiles. Add a moderator’s user ID to ADMIN_CLERK_IDS in Convex to see **All loans**. Sign out and back in after changing roles.
8. For a cloud Convex deployment, use the deployment’s .convex.site origin for CONVEX_SITE and a reachable HTTPS production webhook for N8N_WEBHOOK_URL. Loopback will not reach a laptop from the cloud. Keep the n8n editor private. For Linux Docker, ensure host.docker.internal can reach the local HTTP actions port, or use the cloud setup.

## Implementation and trade-offs

- **Next.js App Router and Clerk.** The client waits for Convex authentication before requesting private views. The client sends commands, never its own identity, role or notification recipient. The public query explicitly projects two fields. Private views omit Clerk IDs, email addresses and names of account holders.
- **Convex.** The server derives the caller from a verified Clerk token. The admin list lives in deployment configuration. All writes validate ownership and state transitions. Members edit only their own tools. An owner must resolve active requests before removal. Admin removal hides the listing and declines pending requests, preserving approved loans and their return path. Admin access alone cannot approve or return another person’s loan.
- **Dates.** Days are inclusive in UTC. Requests can compete. The approval transaction rereads approved intervals, so a conflicting write forces a retry against fresh availability. A past-due tool stays unavailable until returned. A pending request never reserves inventory. Borrowers may cancel pending requests. Reload at midnight UTC to refresh day-based labels if there are no data changes.
- **Notifications.** A loan change creates an event and schedules an action atomically. The action sends only a signed event reference to n8n. The workflow authenticates it and calls /automation/notify. Convex resolves the intended recipient and commits a private inbox entry and event receipt together. This avoids exposing personal details or giving n8n arbitrary messaging privileges. The interface shows the most recent delivery activity on each loan.
- **Reminders.** At 09:00 UTC n8n signs a POST to /automation/due, then signs a POST to /automation/remind for each returned opaque ID. The server rechecks overdue status and records the daily receipt together with the borrower’s notification. Repeated callbacks, a late callback after return or an empty queue produce no extra messages.
- **Authentication and retries.** HMAC-SHA-256 covers the exact UTF-8 JSON string including operation, millisecond timestamp and ID. Each direction uses a different key. The webhook transports this signed string in an envelope. The reverse path signs the raw request body with X-Loop-Signature. Validators compare signatures in constant time and reject clock skew over five minutes. Within that window, writes are idempotent. HTTPS is required outside isolated development. HTTP nodes make up to three attempts. Outbound events retry after 5, 20 and 80 seconds and expose final failure on the loan. Inspect failed executions in n8n and the error workflow log. After resolving an outage, rerun the overdue workflow from the start or rerun the internal publish action for a failed event with attempt zero to get a fresh signature.

## Verification

| Command | Scope |
| --- | --- |
| `npm test` | Regenerates the preview, drives it in jsdom, and tests domain rules and the exported n8n Code nodes |
| `npm run test:convex` | Runs the separate convex-test suite after code generation |
| `npm run typecheck` | Checks client, server and generated interfaces |
| `npm run build` | Compiles the Next.js production app with the development environment configured |

For an integration smoke test, create and approve a request in separate sessions. Check both private inboxes and the event receipt. In a disposable local deployment, use the dashboard to move the start and end of a test loan into the past. Execute the overdue workflow twice and check for one reminder. Mark the item returned, then verify the reminder queue is empty. Stop n8n, create another request and check for a visible failure after the retry window. Restart n8n, replay the event and confirm a single receipt.

## Before production

Pin the reviewed dependency lockfile and Docker image digest. Use separate environments, isolated n8n runners and managed secrets with key rotation. Replace the static admin list with audited membership changes. Add quotas for listing creation and request spam. Paginate the board, admin history and overdue scans, and denormalize busy intervals if load warrants it. Add a daily refresh at the chosen neighborhood time boundary. Monitor queue age and delivery errors, define retention for archived records and test restore procedures. If email replaces the inbox, use an outbox, a provider idempotency key and a delivery receipt before marking a message sent.
