# LendLoop

LendLoop lets neighbors borrow and lend tools. Borrowers pick the dates they need. Owners approve requests and confirm returns.

## Try the demo

Open `LendLoop-Preview.html` in your browser. If the file is missing, generate it from the project root.

```sh
npm install
npm run preview
```

The demo works offline with sample data. Start as Mira and approve Eli’s request for the drill under **Requests → Incoming requests**. Then switch to Eli from the account menu to see the approval.

## Run locally

The Next.js app uses Clerk for sign-in, Convex for data, and n8n for notifications and overdue reminders.

<details>
<summary>Set up Clerk, Convex, and n8n</summary>

You’ll need Node.js 22.18+ or 24, npm, Docker Desktop with Compose, and a Clerk development app.

### 1. Configure the app

```sh
npm install
cp .env.example .env.local
```

Enable the [Clerk integration for Convex](https://docs.convex.dev/auth/clerk). Add your Clerk publishable key and secret key to `.env.local` and copy the issuer URL for the next step.

Run `openssl rand -hex 32` three times. Use a different result for each of `EVENT_KEY`, `CALLBACK_KEY`, and `N8N_ENCRYPTION_KEY` in `.env.local`.

### 2. Start Convex

Run `npx convex dev`, select local development, and leave it running. In another terminal, run `npx convex dashboard`.

Add these environment variables under **Settings**.

| Variable | Value |
| --- | --- |
| `CLERK_JWT_ISSUER_DOMAIN` | Clerk issuer URL without a trailing slash |
| `ADMIN_CLERK_IDS` | Comma-separated Clerk user IDs |
| `EVENT_KEY` | Same value as in `.env.local` |
| `CALLBACK_KEY` | Same value as in `.env.local` |
| `N8N_WEBHOOK_URL` | `http://127.0.0.1:5678/webhook/lendloop-events` |

### 3. Start n8n

Set `CONVEX_SITE` in `.env.local` to the Convex HTTP actions URL that Docker can reach. On Docker Desktop this is usually `http://host.docker.internal:3211`.

```sh
docker compose --env-file .env.local up -d
```

Open [n8n](http://localhost:5678) and create an owner account.

1. Import and save `n8n/failure.json`.
2. Import `n8n/requests.json` and `n8n/overdue.json`.
3. Set **LendLoop • Error log** as the error workflow for both, then save and publish them.

Only import trusted workflows because they can access environment variables.

</details>

With Convex and n8n running, start the development server.

```sh
npm run dev
```

Open [localhost:3000](http://localhost:3000).

## Tests

```sh
npm test
npm run test:convex
npm run typecheck
```

Run `npx convex dev` once before the Convex tests and type checks to generate the required files.
