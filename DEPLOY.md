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

## 4. Database Setup (MySQL/MariaDB Recommended, or SQLite)

### Option A: MySQL / MariaDB Setup on cPanel (Recommended for Production)

When `MYSQL_HOST` is set, the app connects to MySQL/MariaDB with `utf8mb4` support. If the connection fails or required variables are missing, the server **stops immediately with a clear error** (it will never silently fall back to SQLite).

#### Step 1: Create Database & User in cPanel
1. Open **cPanel → Manage My Databases** (or **MySQL® Databases**).
2. Create database: `edumigra_app`
3. Create user: `edumigra_appuser` with a strong password (never hardcode or commit it).
4. Under **Add User to Database**, grant `edumigra_appuser` **All Privileges** on `edumigra_app`.

#### Step 2: Create the Tables (phpMyAdmin or cPanel Terminal)
- **Using phpMyAdmin (no Terminal needed):**
  1. Open **cPanel → phpMyAdmin** and select `edumigra_app`.
  2. Click the **Import** tab (or **SQL** tab), choose `schema.mysql.sql` from your extracted project folder, and click **Go**.
- **Using cPanel Terminal:**
  ```bash
  cd ~/edumigration
  mysql -u edumigra_appuser -p edumigra_app < schema.mysql.sql
  ```
*(Note: On startup, the app also runs `CREATE TABLE IF NOT EXISTS` from `schema.mysql.sql` and seeds initial courses, universities, mentors, and mock tests—with zero demo users—if the tables are empty.)*

#### Step 3: Add MySQL Environment Variables in cPanel
In **cPanel → Setup Node.js App → Environment variables**, add:
- `MYSQL_HOST` = `localhost`
- `MYSQL_PORT` = `3306` *(optional, defaults to `3306`)*
- `MYSQL_DATABASE` = `edumigra_app`
- `MYSQL_USER` = `edumigra_appuser`
- `MYSQL_PASSWORD` = *(the password you set in Step 1)*

Click **Save**, then **Restart** the app.
Visit `https://yourdomain.com/api/health` — it should return `{"ok":true,"database":"MySQL/MariaDB",...}`.

---

### Option B: SQLite-Only Setup (Zero DB Server Setup)

When `MYSQL_HOST`, `SQL_HOST`, and `SQL_DB_NAME` are **not** set, the app uses `sql.js` (SQLite) and auto-creates + seeds all tables on first startup.

1. In cPanel **File Manager**, create a separate folder **outside `public_html` and outside `edumigration`**:
   `/home/<your_cpanel_user>/edumigration_data`
2. In cPanel **Setup Node.js App → Environment variables**, add:
   - `DB_PATH` = `/home/<your_cpanel_user>/edumigration_data/edumigration.sqlite`
   *(Keeping `DB_PATH` outside `public_html` protects user data from direct HTTP access, and keeping it outside `edumigration/` ensures future code updates don't overwrite your database.)*
3. Do **not** set `MYSQL_HOST`, `SQL_HOST`, or `SQL_DB_NAME`.
4. Click **Save**, then **Restart** the app.
5. Visit `https://yourdomain.com/api/health` — it should return `{"ok":true,"database":"SQLite (sql.js)",...}`.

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
