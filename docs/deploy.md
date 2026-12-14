# Deploying SlotWise for free

SlotWise runs on three permanent free tiers. None of them needs a payment card, and none of the
steps below adds one.

| Part | Host | Free tier (checked December 2026) |
| --- | --- | --- |
| Database | [Neon](https://neon.com) | 1 GB storage and 100 compute hours per month; sleeps after 5 minutes idle |
| API (`backend/`) | [Render](https://render.com) web service, Docker | 512 MB RAM, 0.1 CPU, 750 hours per month; sleeps after 15 minutes idle |
| Web app (`frontend/`) | [Vercel](https://vercel.com) Hobby | Static hosting with a `*.vercel.app` domain |

Free tiers change. Check each host's pricing page before you rely on these numbers.

```text
browser ──> Vercel (React app) ──> Render (Spring Boot) ──> Neon (Postgres)
```

Render builds the Docker image from `backend/Dockerfile` on its own machines, so you never need
Docker on your laptop. GitHub Actions builds the same image on every pull request.

## 1. Neon: the database

1. Sign up at <https://console.neon.tech/signup> with GitHub.
2. Create a project: name `slotwise`, Postgres 17, and the region closest to your Render region
   (for example AWS Asia Pacific, Singapore).
3. On the project dashboard, click **Connect**, keep the pooled connection off, and copy the
   connection string. It looks like
   `postgresql://neondb_owner:...@ep-....aws.neon.tech/neondb?sslmode=require&channel_binding=require`.

Keep it secret: it holds the database password.

## 2. Render: the API

1. Sign up at <https://dashboard.render.com/register> with GitHub.
2. **New → Web Service**, connect GitHub, and give Render access to the `Slotwise` repository only.
3. Settings:
   - **Language:** Docker
   - **Branch:** `main`
   - **Region:** the one nearest Neon (for example Singapore)
   - **Root Directory:** `backend`
   - **Instance Type:** **Free**
4. Environment variables:

   | Key | Value |
   | --- | --- |
   | `DATABASE_URL` | the Neon connection string |
   | `JWT_SECRET` | click **Generate** |
   | `CORS_ORIGINS` | `http://localhost:5173` for now; the Vercel URL after step 3 |
   | `DEMO_DATA` | `true` to add the demo salon and demo logins, or leave it out |

5. Under **Advanced**, set **Health Check Path** to `/api/v1/health`.
6. **Deploy Web Service.** The first build takes several minutes. When it says **Live**, open
   `https://<your-service>.onrender.com/api/v1/health`; it should show `{"status":"UP"}`.

Flyway creates the tables on the first start.

## 3. Vercel: the web app

1. Sign up at <https://vercel.com/signup> with GitHub and pick the **Hobby** plan.
2. **Add New → Project**, import `Slotwise`, and set **Root Directory** to `frontend`.
   `frontend/vercel.json` already sets the build.
3. Add the environment variable `VITE_API_BASE_URL` = `https://<your-service>.onrender.com`
   (no trailing slash). Vite bakes it in at build time, so redeploy after changing it.
4. **Deploy.**
5. Back on Render, set `CORS_ORIGINS` to your Vercel URL. To also allow preview deploys, add a
   pattern, comma separated:
   `https://slotwise.vercel.app,https://slotwise-*.vercel.app`.

## Sleeping and waking

Render stops a free service after 15 minutes without requests. The next request wakes it, which
takes about a minute. Neon also sleeps after 5 minutes idle and wakes in under a second.

`/api/v1/health` never touches the database, so a pinger on it keeps Render awake while Neon
still sleeps and saves its compute hours. One service running all month uses about 744 of
Render's 750 free hours, so ping only one service per Render account. Render asks people not to
abuse free instances, so only add a pinger if the cold start bothers you.

## Configuration reference

See [backend/README.md](../backend/README.md#configuration) for every backend variable and
[frontend/.env.example](../frontend/.env.example) for the frontend.
