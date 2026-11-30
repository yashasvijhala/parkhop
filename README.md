# Parkardo

Park at a local home, or earn from your empty driveway.

Parkardo is a mobile-first parking marketplace. Hosts list a driveway, garage, covered bay, or society slot. Drivers search a place or use their location, see the nearest free spots on a map, book, and pay in the app. The platform keeps a commission on every booking.

## What it does

For drivers:

- Search by place or current location, with time, length of stay, and vehicle (bike, car, SUV, van, or large vehicle)
- Map with price pins and a swipeable card list, nearest first
- Instant Book, or Ask First where the host accepts within 12 hours and the card is only held
- A parking pass with the exact address, access instructions, plate, and directions in Google or Apple Maps
- Get There: a route map from where you are, then the host's photo guide with arrows to your own numbered bay
- Free cancellation up to a cut-off set by the admin, with automatic refunds
- Reviews after a stay

For hosts:

- A 6-step listing: location pin, space and vehicle sizes, opening hours and price, photos, arrival guide, publish
- An arrival guide: photos of the way in, an arrow drawn along the route, and each bay outlined and numbered, so drivers at a house with several spaces park in the right one
- Payouts through Stripe Connect, in the host's own currency and country
- Requests to accept or decline, upcoming stays, earnings, and pause or edit at any time
- The exact address stays private until a booking is confirmed; the public pin is offset by 120 m

For the platform:

- Admin panel with revenue, spot review, every booking, and cancel with refund
- **Fees and Rules**: host commission, driver service fee, free cancellation window, longest booking, and whether new spots need review. Every booking stores the fees it was made with.

## Changing the look

Every colour, for light and dark, is in [apps/web/src/theme.ts](apps/web/src/theme.ts). Change a value there and every screen, button, map pin, email, and the browser bar follow. No component hardcodes a colour.

## Technology

- **Application**: Next.js 16, React 19, and TypeScript in a Bun monorepo
- **Interface**: Tailwind CSS 4, shadcn/ui, TanStack Query, and nuqs
- **Maps**: MapLibre GL with OpenFreeMap tiles and Photon search; neither needs a key
- **Data**: PostgreSQL and Drizzle ORM
- **Authentication**: Better Auth with email magic links, optional Google, and admin roles
- **Payments**: Stripe Connect Express with destination charges
- **Email and storage**: Nodemailer with React Email, and optional Cloudflare R2

| Path            | What it is                                                  |
| --------------- | ----------------------------------------------------------- |
| `apps/web`      | The website, its backend, and the admin panel               |
| `packages/core` | Pricing, fees, opening hours, distances, labels, and limits |

Read [AGENTS.md](AGENTS.md) and [apps/web/AGENTS.md](apps/web/AGENTS.md) before a substantial change.

## Local setup

Install [Bun 1.3.14](https://bun.sh/) and [PostgreSQL](https://www.postgresql.org/), then:

```bash
bun install
cp apps/web/.env.example apps/web/.env
```

Fill in `apps/web/.env`. `BETTER_AUTH_SECRET` takes any long random string (`openssl rand -base64 32`). SMTP details are needed to receive sign-in links; without them the login page offers Google only. Stripe keys are optional locally: without them the app runs and booking says payments are not set up.

Apply the schema, add demo data, and start the app:

```bash
bun run --filter @parkhop/web db:push
bun run --filter @parkhop/web db:seed
bun run dev
```

Open [http://localhost:3000](http://localhost:3000). The seed creates `superadmin@example.com`, `driver@example.com`, and `host@example.com`, plus five spots in Mumbai, Udaipur, and London.

To test payments locally, put Stripe test keys in `.env`, then forward webhooks in a second terminal. Copy the `whsec_` secret it prints into `STRIPE_WEBHOOK_SECRET`:

```bash
cd apps/web && bun run stripe:dev
```

## Deploy on Vercel

1. **Database**: create a Postgres database on [Neon](https://neon.tech/), or add the Neon integration from the Vercel marketplace. It sets `DATABASE_URL` and `DATABASE_URL_UNPOOLED`.
2. **Project**: import the GitHub repository in Vercel and set **Root Directory** to `apps/web`. `apps/web/vercel.json` sets the build, the Singapore region (next to the Neon database), and a daily cron.
3. **Environment variables**: only the database is required; the rest switch features on. Add them for Production:
   - `BETTER_AUTH_GOOGLE_ID` and `BETTER_AUTH_GOOGLE_SECRET`: Google sign-in. With no email settings, this is the only way in.
   - `EMAIL_SERVER_HOST`, `EMAIL_SERVER_PORT`, `EMAIL_SERVER_USER`, `EMAIL_SERVER_PASSWORD`, `EMAIL_FROM`: email sign-in links and booking notices. Until all five are set, no email is sent and the login page shows Google only.
   - `BETTER_AUTH_SECRET`: a random string. Without it a secret is derived from `DATABASE_URL`, so changing the database password signs everyone out.
   - `CRON_SECRET`: a random string; Vercel sends it to the cron. Without it anyone can trigger the expiry job, which is harmless but noisy.
   - `APP_ENV`: on Vercel it follows the deployment (`production`, or `staging` for previews)
   - `BETTER_AUTH_URL`: only for a custom domain; on Vercel it defaults to the production `.vercel.app` address
   - `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_CONNECT_WEBHOOK_SECRET` (next step)
   - Optional: `BETTER_AUTH_GOOGLE_ID` and `BETTER_AUTH_GOOGLE_SECRET`, and the five `R2_*` variables for photo storage
4. **Deploy**. Each build runs `db:push`, so the schema stays in step.
5. **Admin**: sign in once on the live site, then run `bun run admin:grant you@example.com` locally with `DATABASE_URL` pointing at the production database. Open `/admin/fees` to set the commission.

### Stripe

1. In the Stripe dashboard, turn on **Connect** and choose Express accounts. Use test mode until you are ready.
2. Copy the secret key into `STRIPE_SECRET_KEY`.
3. Add a webhook endpoint at `https://your-site/api/webhooks/stripe` listening to **Your account** with `checkout.session.completed`, `checkout.session.async_payment_succeeded`, and `checkout.session.expired`. Its signing secret goes in `STRIPE_WEBHOOK_SECRET`.
4. Add a second endpoint at the same URL listening to **Connected accounts** with `account.updated`. Its signing secret goes in `STRIPE_CONNECT_WEBHOOK_SECRET`.

Hosts in India: Stripe accepts Indian platforms by invitation only. Until your account is approved, list hosts from supported countries, or add Razorpay Route as a second payment provider.

### Cron

The cron marks unpaid checkouts and unanswered requests as expired and releases card holds. Space is freed at expiry even without it. Vercel Hobby allows one run a day; on Pro, change the schedule in `apps/web/vercel.json` to hourly (`0 * * * *`).

## Commands

Run these from the repository root:

| Command                                   | Purpose                             |
| ----------------------------------------- | ----------------------------------- |
| `bun run dev`                             | Start the development server        |
| `bun run test`                            | Run tests with in-memory PostgreSQL |
| `bun run lint`                            | Run ESLint                          |
| `bun run type-check`                      | Check TypeScript                    |
| `bun run build`                           | Create a production build           |
| `bun run admin:grant you@example.com`     | Make an account a superadmin        |
| `bun run --filter @parkhop/web db:push`   | Apply the database schema           |
| `bun run --filter @parkhop/web db:seed`   | Add demo data                       |
| `bun run --filter @parkhop/web email:dev` | Preview email templates             |
