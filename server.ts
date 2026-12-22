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
app.use('/js', express.static(path.join(ROOT_DIR, 'js')));
app.use('/css', express.static(path.join(ROOT_DIR, 'css')));
app.use('/assets', express.static(path.join(ROOT_DIR, 'public', 'assets')));

// Build the full page: put each views/ and js/page/ file back where index.html asks for it
const INCLUDE = /^(?:<!--|\/\*) include: (\S+) (?:-->|\*\/)\r?\n/gm;
function renderPage(): string {
  const read = (file: string) => fs.readFileSync(path.join(ROOT_DIR, file), 'utf8');
  return read('index.html').replace(INCLUDE, (_line, file: string) => read(file));
}
const sendPage = (_req: Request, res: Response) => {
  res.type('html').send(renderPage());
};

app.get('/', sendPage);
app.get('/index.html', sendPage);

// Fallback for SPA navigation
app.use((req: Request, res: Response, next: NextFunction) => {
  if (req.method === 'GET' && !req.path.startsWith('/api')) {
    sendPage(req, res);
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
