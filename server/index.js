require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const { getDb, DB_PATH } = require('./db');
const { seedDatabase } = require('./seed');

const authRoutes = require('./routes/auth');
const publicRoutes = require('./routes/public');
const courseRoutes = require('./routes/courses');
const mockTestRoutes = require('./routes/mockTests');
const dashboardRoutes = require('./routes/dashboard');
const appointmentRoutes = require('./routes/appointments');

const app = express();
const PORT = Number(process.env.PORT || 3000);
const ROOT_DIR = path.join(__dirname, '..');

const corsOrigin = process.env.CORS_ORIGIN || '*';
app.use(
  cors({
    origin: corsOrigin === '*' ? true : corsOrigin.split(',').map((s) => s.trim()),
    credentials: true
  })
);
app.use(express.json({ limit: '1mb' }));

// API Health
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'EduMigration API',
    timestamp: new Date().toISOString()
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
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

// Serve static frontend files (index.html, js/, css/, public/ root icons, etc.)
app.use('/js', express.static(path.join(ROOT_DIR, 'js')));
app.use('/css', express.static(path.join(ROOT_DIR, 'css')));
app.use('/assets', express.static(path.join(ROOT_DIR, 'public', 'assets')));
app.use(
  express.static(path.join(ROOT_DIR, 'public'), {
    setHeaders: (res, filePath) => {
      if (filePath.endsWith('.webmanifest')) {
        res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
      }
    }
  })
);
app.get('/', (_req, res) => {
  res.sendFile(path.join(ROOT_DIR, 'index.html'));
});
app.get('/index.html', (_req, res) => {
  res.sendFile(path.join(ROOT_DIR, 'index.html'));
});

// Fallback for SPA navigation
app.use((req, res, next) => {
  if (req.method === 'GET' && !req.path.startsWith('/api')) {
    return res.sendFile(path.join(ROOT_DIR, 'index.html'));
  }
  next();
});

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('Unhandled server error:', err);
  res.status(500).json({ error: 'Internal server error.' });
});

async function startServer() {
  await getDb();
  await seedDatabase(false);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`🚀 EduMigration server running on http://localhost:${PORT}`);
    console.log(`🗄️  SQLite database: ${DB_PATH}`);
  });
}

if (require.main === module) {
  startServer().catch((err) => {
    console.error('❌ Failed to start server:', err);
    process.exit(1);
  });
}

module.exports = { app, startServer };
