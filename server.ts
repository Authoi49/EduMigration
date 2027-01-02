import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import compression from 'compression';
import express, { type NextFunction, type Request, type Response } from 'express';
import { adminAuth, firebaseConfig } from './src/lib/firebase-admin.ts';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(compression());
const PORT = Number(process.env['PORT'] || 3000);
const ROOT_DIR = __dirname;
const hasPostgres = Boolean(process.env['SQL_HOST'] && process.env['SQL_DB_NAME']);
const hasMysql = Boolean(process.env['MYSQL_HOST'] && process.env['MYSQL_HOST'].trim());

const corsOrigin = process.env['CORS_ORIGIN'] || '*';
app.use(
  cors({
    origin: corsOrigin === '*' ? true : corsOrigin.split(',').map((s) => s.trim()),
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));

// API Health — executes a real query against the active database
app.get('/api/health', async (_req: Request, res: Response) => {
  try {
    if (hasPostgres) {
      const { createPool } = await import('./src/db/index.ts');
      const pool = createPool();
      if (!pool) throw new Error('PostgreSQL pool unavailable');
      await pool.query('SELECT 1 AS ok');
      res.json({
        ok: true,
        service: 'EduMigration API',
        database: 'PostgreSQL',
        timestamp: new Date().toISOString(),
      });
      return;
    }

    const { getDb, isMysqlMode, queryOne } = require('./server/db.js');
    const db = await getDb();
    await queryOne(db, 'SELECT 1 AS ok');
    res.json({
      ok: true,
      service: 'EduMigration API',
      database: isMysqlMode() ? 'MySQL/MariaDB' : 'SQLite (sql.js)',
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    console.error('Health check database error:', err);
    res.status(503).json({
      ok: false,
      service: 'EduMigration API',
      database: hasPostgres ? 'PostgreSQL' : hasMysql ? 'MySQL/MariaDB' : 'SQLite (sql.js)',
      error: 'Database health check failed.',
      timestamp: new Date().toISOString(),
    });
  }
});

function isLikelyFirebaseToken(token: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  try {
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString('utf8')) as {
      iss?: string;
    };
    return payload.iss === `https://securetoken.google.com/${firebaseConfig.projectId}`;
  } catch {
    return false;
  }
}

async function mountApiRoutes() {
  if (hasPostgres) {
    const [
      { default: appointmentRoutes },
      { default: authRoutes },
      { default: courseRoutes },
      { default: dashboardRoutes },
      { default: mockTestRoutes },
      { default: publicRoutes },
    ] = await Promise.all([
      import('./src/routes/appointments.ts'),
      import('./src/routes/auth.ts'),
      import('./src/routes/courses.ts'),
      import('./src/routes/dashboard.ts'),
      import('./src/routes/mockTests.ts'),
      import('./src/routes/public.ts'),
    ]);

    app.use('/api/auth', authRoutes);
    app.use('/api/public', publicRoutes);
    app.use('/api/courses', courseRoutes);
    app.use('/api/mock-tests', mockTestRoutes);
    app.use('/api/dashboard', dashboardRoutes);
    app.use('/api/appointments', appointmentRoutes);
    return;
  }

  if (!hasMysql) {
    console.warn(
      '[EduMigration] MySQL/PostgreSQL env vars not set — using bundled sql.js SQLite database.'
    );
  }
  const { getDb, queryOne, run } = require('./server/db.js');
  const { seedDatabase } = require('./server/seed.js');
  const { sanitizeUser, signToken } = require('./server/middleware/auth.js');

  await getDb();
  await seedDatabase(false);

  async function resolveFirebaseUserToLocal(token: string) {
    const decoded = await adminAuth.verifyIdToken(token);
    if (!decoded || !decoded.email) return null;
    const email = String(decoded.email).trim().toLowerCase();
    const displayName =
      (typeof decoded.name === 'string' && decoded.name.trim()) ||
      email.split('@')[0] ||
      'Student';
    const sqlDb = await getDb();
    let user = await queryOne(sqlDb, 'SELECT * FROM users WHERE email = ?', [email]);
    if (!user) {
      const insertRes = await run(
        sqlDb,
        `INSERT INTO users (name, email, phone, institution, password_hash, role)
         VALUES (?, ?, '', '', '', 'student')`,
        [displayName, email]
      );
      user = await queryOne(sqlDb, 'SELECT * FROM users WHERE id = ?', [insertRes.lastInsertRowid]);
    }
    return user;
  }

  type FirebaseBridgedRequest = Request & { firebaseUser?: Record<string, unknown> };

  // Bridge Firebase ID tokens (Google Sign-In) into local sql.js sessions
  app.use('/api', async (req: FirebaseBridgedRequest, _res: Response, next: NextFunction) => {
    const header = req.headers.authorization || '';
    if (header.startsWith('Bearer ')) {
      const token = header.slice('Bearer '.length).trim();
      if (token && isLikelyFirebaseToken(token)) {
        try {
          const user = await resolveFirebaseUserToLocal(token);
          if (user) {
            req.firebaseUser = user;
            req.headers.authorization = `Bearer ${signToken(user)}`;
          }
        } catch {
          // Leave header unchanged so requireAuth rejects invalid token
        }
      }
    }
    next();
  });

  app.get('/api/auth/config', (_req: Request, res: Response) => {
    res.json({ firebaseConfig });
  });

  app.post('/api/auth/firebase', async (req: FirebaseBridgedRequest, res: Response) => {
    if (!req.firebaseUser) {
      const header = req.headers.authorization || '';
      res.status(401).json({
        error: header.startsWith('Bearer ')
          ? 'Invalid or expired Google session token.'
          : 'Login required. Please sign in or create an account to continue.',
        code: header.startsWith('Bearer ') ? 'INVALID_TOKEN' : 'AUTH_REQUIRED',
      });
      return;
    }
    res.json({
      message: 'Signed in with Google successfully!',
      user: sanitizeUser(req.firebaseUser),
    });
  });

  const authRoutes = require('./server/routes/auth.js');
  const publicRoutes = require('./server/routes/public.js');
  const courseRoutes = require('./server/routes/courses.js');
  const mockTestRoutes = require('./server/routes/mockTests.js');
  const dashboardRoutes = require('./server/routes/dashboard.js');
  const appointmentRoutes = require('./server/routes/appointments.js');
  const adminRoutes = require('./server/routes/admin.js');

  app.use('/api/auth', authRoutes);
  app.use('/api/public', publicRoutes);
  app.use('/api/courses', courseRoutes);
  app.use('/api/mock-tests', mockTestRoutes);
  app.use('/api/dashboard', dashboardRoutes);
  app.use('/api/appointments', appointmentRoutes);
  app.use('/api/admin', adminRoutes);
}

// Serve static frontend files
app.use('/js', express.static(path.join(ROOT_DIR, 'js'), { maxAge: '1h' }));
app.use('/css', express.static(path.join(ROOT_DIR, 'css'), { maxAge: '1h' }));
app.use('/assets', express.static(path.join(ROOT_DIR, 'public', 'assets'), { maxAge: '7d' }));
const { ensureUploadsDir } = require('./server/lib/uploads.js');
app.use('/uploads', express.static(ensureUploadsDir(), { maxAge: '365d', immutable: true }));
app.use(
  express.static(path.join(ROOT_DIR, 'public'), {
    maxAge: '7d',
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.webmanifest')) {
        res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      }
    },
  })
);

// Build the full page: put each views/ and js/page/ file back where index.html asks for it,
// and inject cached public data so the browser renders DB content immediately with zero extra fetch/flash.
const INCLUDE = /^(?:<!--|\/\*) include: (\S+) (?:-->|\*\/)\r?\n/gm;
const { getDb: getLocalDb } = require('./server/db.js');
const { getCachedHomeData, getCachedHtml, setCachedHtml } = require('./server/lib/publicCache.js');

const assetVersionCache = new Map<string, string>();
function getAssetVersion(relPath: string): string {
  const clean = relPath.replace(/^\/+/, '');
  if (assetVersionCache.has(clean)) return assetVersionCache.get(clean)!;
  try {
    const content = fs.readFileSync(path.join(ROOT_DIR, clean));
    const hash = crypto.createHash('sha1').update(content).digest('hex').slice(0, 10);
    assetVersionCache.set(clean, hash);
    return hash;
  } catch {
    return '1';
  }
}

function appendAssetVersions(html: string): string {
  return html.replace(
    /((?:href|src)=["'])(\/(?:css|js)\/[^"'?]+)(["'])/g,
    (_m, pre: string, assetPath: string, post: string) =>
      `${pre}${assetPath}?v=${getAssetVersion(assetPath)}${post}`
  );
}

function assembleBaseHtml(): string {
  const read = (file: string) => fs.readFileSync(path.join(ROOT_DIR, file), 'utf8');
  return appendAssetVersions(
    read('index.html').replace(INCLUDE, (_line, file: string) => read(file))
  );
}

async function renderPageWithBootstrap(): Promise<string> {
  if (!hasPostgres) {
    const cached = getCachedHtml();
    if (cached) return cached;
  }

  let html = assembleBaseHtml();
  if (!hasPostgres) {
    try {
      const db = await getLocalDb();
      const homeData = await getCachedHomeData(db);
      const safeJson = JSON.stringify(homeData)
        .replace(/</g, '\\u003c')
        .replace(/>/g, '\\u003e')
        .replace(/\u2028/g, '\\u2028')
        .replace(/\u2029/g, '\\u2029');
      html = html.replace(
        '</head>',
        `  <script>window.__EDU_BOOTSTRAP__ = ${safeJson};</script>\n</head>`
      );
      setCachedHtml(html);
    } catch (err) {
      console.error('Bootstrap injection skipped:', err);
    }
  }
  return html;
}

const sendPage = async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const html = await renderPageWithBootstrap();
    res.set('Cache-Control', 'no-cache');
    res.type('html').send(html);
  } catch (err) {
    next(err);
  }
};

app.get('/', sendPage);
app.get('/index.html', sendPage);
app.get('/admin', (_req: Request, res: Response) => {
  res.set('X-Robots-Tag', 'noindex, nofollow');
  res.set('Cache-Control', 'no-cache');
  const html = appendAssetVersions(fs.readFileSync(path.join(ROOT_DIR, 'views', 'admin.html'), 'utf8'));
  res.type('html').send(html);
});

async function startServer() {
  await mountApiRoutes();

  // 404 for unknown API endpoints
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Fallback for SPA navigation
  app.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method === 'GET' && !req.path.startsWith('/api')) {
      sendPage(req, res, next);
      return;
    }
    next();
  });

  // Global error handler
  app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    console.error('Unhandled server error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  });

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`EduMigration server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
