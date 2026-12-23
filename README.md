# Gym website and management system

A public gym website where people browse plans and pay online, and an admin panel at `/admin` that runs everything else. Customers have no login and no dashboard.

Next.js 16 (App Router, JavaScript), Tailwind CSS 4, Framer Motion, MongoDB with Mongoose, Razorpay, Nodemailer, WhatsApp Cloud API, Cloudinary.

## Run it locally

You need Node.js 20.9 or newer.

```bash
npm install
cp .env.example .env.local     # then set JWT_SECRET, ADMIN_EMAIL and ADMIN_PASSWORD
npm run db                     # terminal 1: local MongoDB, data kept in .data/db
npm run seed                   # terminal 2: demo content and the first super admin
npm run dev                    # http://localhost:3000 and http://localhost:3000/admin
```

Everything except online payment, email, WhatsApp and uploads works without any keys. Without them, checkout says online payment is not set up, messages are marked "skipped", and images can be added by pasting a link.

| Command | What it does |
| --- | --- |
| `npm run seed` | Loads demo data into an empty database |
| `npm run seed:reset` | **Erases the database** in `MONGODB_URI`, then loads demo data |
| `npm run create-admin` | Creates the super admin from `ADMIN_*`, or resets that account's password |
| `npm test` | Unit tests |
| `npm run build && npm run test:integration` | Runs the built app against a fake Razorpay and SMTP server. Needs `npm run db` running; uses its own `gym_test_*` databases |

## Database

MongoDB must be a **replica set**, because payments and memberships are written in one transaction. `npm run db` and MongoDB Atlas (including the free tier) both are.

For Atlas: create a cluster, add a database user, allow your server's IP address under Network Access, and put the connection string in `MONGODB_URI` with a database name, such as `...mongodb.net/gym`. Collections and indexes are created automatically.

Collections: `admins`, `customers`, `membershipplans`, `membershippurchases`, `payments`, `refunds`, `attendances`, `trainers`, `gallery`, `reviews`, `enquiries`, `faqs`, `websitesettings`, `coupons`, plus `activitylogs`, `counters` (invoice numbers), `ratelimits` and `webhookevents`.

## Connect the services

**Razorpay**
1. Dashboard > Account & Settings > API Keys. Put the test keys in `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.
2. Webhooks > Add new: URL `https://your-domain/api/webhooks/razorpay`, a secret of your own (also `RAZORPAY_WEBHOOK_SECRET`), and the events `payment.authorized`, `payment.captured`, `payment.failed`, `order.paid`, `refund.created`, `refund.processed`, `refund.failed`.
3. Make a test payment and a test refund, then switch to live keys.

Set up the webhook for live use: it completes purchases when a customer closes the browser right after paying.

**Email**: any SMTP provider, in the `SMTP_*` variables. Used for confirmations with the invoice attached, enquiry alerts and password resets.

**WhatsApp**: create a *Utility* template in Meta WhatsApp Manager named `membership_confirmation`, language English, with this body, and wait for approval:

```
Hi {{1}}, your {{2}} membership is confirmed. Amount paid: {{3}}. Transaction ID: {{4}}. Valid from {{5}} to {{6}}. See you on the floor!
```

Then set `WHATSAPP_TOKEN` (a permanent system-user token) and `WHATSAPP_PHONE_NUMBER_ID`.

**Cloudinary**: copy the cloud name, API key and secret from its dashboard. Files go straight from the browser to Cloudinary with a signature from the server.

## Deploy

**Vercel**: import the repository, add every variable from `.env.example` with real values, set `NEXT_PUBLIC_SITE_URL` to the final address, and deploy.

**Your own server**: `npm ci && npm run build && npm start`, behind a proxy with HTTPS. Admin sign-in needs HTTPS in production. The proxy must set `X-Real-IP` itself (nginx: `proxy_set_header X-Real-IP $remote_addr;`), because rate limits rely on it, and pass the original `Host`.

Before launch:
- Run `npm run create-admin` against the live database. Do not seed it: the demo reviews, statistics and people are invented.
- Fill in Website content, including Business rules (tax, legal name, tax number, start dates, refund policy), then add plans.
- Use a fresh `JWT_SECRET` and live Razorpay keys, and test one real payment and refund.
- Razorpay asks for terms, privacy and refund policy pages before activating a live account. These are not included; have them written for your business.

## How it fits together

```
src/
  app/(site)/        public pages, checkout and purchase confirmation
  app/admin/         sign-in pages and the panel
  app/api/           public, admin and webhook endpoints
  components/        site/, admin/ and shared ui/
  lib/               business logic
  models/            one Mongoose model per collection
  proxy.js           first check on /admin and /api/admin
scripts/             local database, seed, admin account
tests/               unit and integration tests
```

- **Payments** (`lib/checkout.js`, `lib/fulfilment.js`): the server sets the price, verifies the signature, then reads the amount and status from Razorpay. The browser callback, webhook and status check share one function, and a unique index allows one membership per payment.
- **Expiry** (`lib/membership.js`): active, pending and expired follow from the dates, so there is no scheduled job.
- **Refunds** (`lib/refunds.js`): the amount is reserved before Razorpay is called, so parallel refunds cannot exceed the payment. If the reply is lost, the refund stays pending until the webhook or "Check status" settles it.
- **Simple collections** (`lib/resources.js`): validation, permissions and rules for each generic `/api/admin/[resource]` endpoint are in one table.
- **Dates** use India time (`lib/dates.js`). Amounts are stored in rupees.

| Role | Access |
| --- | --- |
| Super admin | Everything, including staff accounts |
| Manager | Everything except staff accounts |
| Staff | Customers, attendance, enquiries, and memberships without amounts |
