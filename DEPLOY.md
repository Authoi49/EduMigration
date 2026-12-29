# Deploying EduMigration on cPanel Shared Hosting (Node.js / Passenger)

This guide covers a fresh production deployment from the `ALIF` branch using **cPanel → Setup Node.js App** (Phusion Passenger), **without requiring SSH/Terminal access**.

---

## 1. Upload & Extract `deploy.zip`

1. Log in to **cPanel → File Manager**.
2. Navigate to your **home directory** (`/home/<your_cpanel_user>/`) — **outside `public_html`** so source files, `.env`, and databases are never publicly downloadable.
3. Create a folder named `edumigration` (full path: `/home/<your_cpanel_user>/edumigration`).
4. Open `edumigration`, click **Upload**, and upload `deploy.zip`.
5. Right-click `deploy.zip` → **Extract** into `/home/<your_cpanel_user>/edumigration`, then delete `deploy.zip` from the server.

---

## 2. Configure "Setup Node.js App" in cPanel

1. Open **cPanel → Setup Node.js App** → click **Create Application**.
2. Fill in the settings:
   - **Node.js version:** `20.x` or `18.x` (must be `>= 18.0.0`).
   - **Application mode:** `Production`.
   - **Application root:** `edumigration` (maps to `/home/<your_cpanel_user>/edumigration`).
   - **Application URL:** Select your custom domain (e.g. `yourdomain.com`).
   - **Application startup file:** `app.cjs`.
3. Click **Create**.
4. In the application page, click **Run NPM Install**. Wait for it to finish installing `dependencies` (including `tsx`, `express`, `pg`, `sql.js`, `firebase-admin`, etc.).

---

## 3. Environment Variables

In the same **Setup Node.js App** screen, scroll to **Environment variables** and add the variables for your chosen database mode. *(Passenger automatically provides `PORT` — you do not need to set `PORT` manually.)*

### Required in All Modes
| Variable Name | Value Guidance |
|---|---|
| `NODE_ENV` | `production` |
| `JWT_SECRET` | A strong random secret string (**at least 32 characters**). Never commit or share this value. |
| `JWT_EXPIRES_IN` | `7d` (optional; defaults to `7d`) |
| `CORS_ORIGIN` | Your exact production URL(s), e.g. `https://yourdomain.com,https://www.yourdomain.com` |

---

## 4. Database Setup (Choose Option A or Option B)

### Option A: SQLite-Only Setup (Simplest, Zero DB Server Setup, No SSH Needed)

When `SQL_HOST` and `SQL_DB_NAME` are **not** set, the app automatically uses `sql.js` (SQLite) and auto-creates + seeds all tables on first startup.

1. In cPanel **File Manager**, create a separate folder **outside `public_html` and outside `edumigration`**:
   `/home/<your_cpanel_user>/edumigration_data`
2. In cPanel **Setup Node.js App → Environment variables**, add:
   - `DB_PATH` = `/home/<your_cpanel_user>/edumigration_data/edumigration.sqlite`
   *(Keeping `DB_PATH` outside `public_html` protects user data from direct HTTP access, and keeping it outside `edumigration/` ensures future code updates don't overwrite your database.)*
3. Do **not** set `SQL_HOST` or `SQL_DB_NAME`.
4. Click **Save**, then **Restart** the app.
5. Visit `https://yourdomain.com/api/health` — it should return `{"ok":true,"database":"SQLite (in-memory/local fallback)",...}`.

---

### Option B: PostgreSQL Setup (Without SSH/Terminal)

Use this if your cPanel hosting includes **PostgreSQL Databases** and **phpPgAdmin**.

#### Step 1: Create Database & User in cPanel
1. Open **cPanel → PostgreSQL Databases**.
2. Create a new database (e.g. `cpaneluser_edumigration`).
3. Create a new PostgreSQL user with a strong password (e.g. `cpaneluser_eduuser`).
4. Under **Add User to Database**, grant that user **All Privileges** on your new database.

#### Step 2: Add PostgreSQL Environment Variables
In **cPanel → Setup Node.js App → Environment variables**, add:
- `SQL_HOST` = `localhost` (or your host's Postgres hostname if external)
- `SQL_DB_NAME` = your PostgreSQL database name
- `SQL_USER` = your PostgreSQL username
- `SQL_PASSWORD` = your PostgreSQL user password
- `SQL_ADMIN_USER` = same PostgreSQL username (used by Drizzle config)
- `SQL_ADMIN_PASSWORD` = same PostgreSQL password

Click **Save**.

#### Step 3: Create Tables Without SSH/Terminal
Because `server.ts` does not auto-create PostgreSQL tables on startup, create them once using **phpPgAdmin**:
1. On your local computer (before or after deploying), export the SQL schema from Drizzle:
   ```bash
   npx drizzle-kit export --config=src/db/drizzle.config.ts > schema.sql
   ```
   *(Alternative if `drizzle-kit export` asks for env vars: temporarily set dummy `SQL_HOST=localhost SQL_DB_NAME=x SQL_ADMIN_USER=x SQL_ADMIN_PASSWORD=x` when running `npx drizzle-kit export --config=src/db/drizzle.config.ts > schema.sql`.)*
2. Open **cPanel → phpPgAdmin**, select your new PostgreSQL database, click the **SQL** tab, paste the contents of `schema.sql`, and click **Execute**.

#### Step 4: Seed Initial Content Without SSH/Terminal
1. In **cPanel → Setup Node.js App**, scroll to **Run JS Script**.
2. Enter `seed` (this runs `"seed": "tsx src/db/seed.ts"` from `package.json`) and click **Run**.
3. Restart the Node.js app in cPanel.
4. Visit `https://yourdomain.com/api/health` — it should return `{"ok":true,"database":"PostgreSQL",...}`.

*(Note: If your cPanel host uses a remote PostgreSQL server that requires SSL, `src/db/index.ts` currently does not set `ssl` on `pg.Pool`; for cPanel's local PostgreSQL on `localhost`, non-SSL works out of the box.)*

---

## 5. Cloudflare & Firebase Domain Setup

1. **Cloudflare DNS:**
   - Point your domain's `A` record (and `www` `CNAME` or `A` record) to your cPanel server IP.
   - In **Cloudflare → SSL/TLS**, set mode to **Full (strict)** once cPanel AutoSSL / Let's Encrypt has issued an SSL certificate for your domain.
2. **Firebase Google Sign-In:**
   - Open **Firebase Console** for project `learned-airship-v6shk`.
   - Go to **Authentication → Settings → Authorized domains**.
   - Click **Add domain** and add `yourdomain.com` (and `www.yourdomain.com` if used). Without this, Google Sign-In popups will fail on the new domain.

---

## 6. Post-Deploy Smoke Test

After starting the app in cPanel, verify:
1. `GET https://yourdomain.com/api/health` returns `ok: true`.
2. `https://yourdomain.com/` loads the full home page with styles, sliders, and courses.
3. Creating a student account (`Sign Up`), logging in (`Login`), enrolling in a course, submitting a mock test, and booking an appointment all succeed and persist across a page refresh.
