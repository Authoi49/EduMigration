import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import cors from 'cors';
import express, { type NextFunction, type Request, type Response } from 'express';
import appointmentRoutes from './src/routes/appointments.ts';
import authRoutes from './src/routes/auth.ts';
import courseRoutes from './src/routes/courses.ts';
import dashboardRoutes from './src/routes/dashboard.ts';
import mockTestRoutes from './src/routes/mockTests.ts';
import publicRoutes from './src/routes/public.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env['PORT'] || 3000);
const ROOT_DIR = __dirname;
const VIEWS_DIR = path.resolve(ROOT_DIR, 'views');
const INCLUDE_RE = /<!--\s*@include\s+(views\/[a-zA-Z0-9_./-]+\.html)\s*-->/g;

function expandIncludes(html: string, depth = 0): string {
  if (depth > 5) {
    throw new Error('Maximum HTML include depth exceeded.');
  }
  return html.replace(INCLUDE_RE, (_match, relPath: string) => {
    const resolved = path.resolve(ROOT_DIR, relPath);
    if (!resolved.startsWith(VIEWS_DIR + path.sep)) {
      throw new Error(`Invalid include path: ${relPath}`);
    }
    const partial = fs.readFileSync(resolved, 'utf8');
    return expandIncludes(partial, depth + 1);
  });
}

function renderIndexHtml(): string {
  const shell = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
  return expandIncludes(shell);
}

const corsOrigin = process.env['CORS_ORIGIN'] || '*';
app.use(
  cors({
    origin: corsOrigin === '*' ? true : corsOrigin.split(',').map((s) => s.trim()),
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));

// API Health
app.get('/api/health', (_req: Request, res: Response) => {
  res.json({
    ok: true,
    service: 'EduMigration API',
    database: 'PostgreSQL',
    timestamp: new Date().toISOString(),
  });
});

// Mount API Routes
app.use('/api/auth', authRoutes);
app.use('/api/public', publicRoutes);
app.use('/api/courses', courseRoutes);
app.use('/api/mock-tests', mockTestRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/appointments', appointmentRoutes);

// 404 for unknown API endpoints
app.use('/api', (_req: Request, res: Response) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Serve static frontend files
app.use('/css', express.static(path.join(ROOT_DIR, 'css')));
app.use('/js', express.static(path.join(ROOT_DIR, 'js')));
app.use('/assets', express.static(path.join(ROOT_DIR, 'public', 'assets')));

const sendIndex = (_req: Request, res: Response, next: NextFunction) => {
  try {
    res.type('html').send(renderIndexHtml());
  } catch (err) {
    next(err);
  }
};

app.get('/', sendIndex);
app.get('/index.html', sendIndex);

// Fallback for SPA navigation
app.use((req: Request, res: Response, next: NextFunction) => {
  if (req.method === 'GET' && !req.path.startsWith('/api')) {
    sendIndex(req, res, next);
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
