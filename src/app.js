const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const routes = require('./routes');
const { errorHandler } = require('./middleware/errorHandler');
const { renderApiIndex } = require('./views/apiIndex');
const { renderOriginalIndex } = require('./views/originalIndex');
const uiRoutes = require('./routes/ui');
const workspaceRoutes = require('./routes/workspace');
const { router: authRoutes } = require('./routes/auth');
const taskService = require('./services/taskService');
const originalApp = require('../original/src/app');

const app = express();

// Security headers
app.use(helmet());

// CORS configuration — lock down in production, allow all in development
const corsOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((s) => s.trim())
  : undefined;

app.use(
  cors({
    origin: corsOrigins ?? true,
    credentials: true,
  })
);

// Rate limiting
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per window
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' },
});

// The task API keeps its rate limit. The workspace writes on every edit, so it
// gets its own, wider budget instead of sharing this one.
app.use('/api/v1', apiLimiter);
app.use('/ui', apiLimiter);

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging (suppressed in test)
if (process.env.NODE_ENV !== 'test') {
  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      const duration = Date.now() - start;
      console.log(`${req.method} ${req.path} - ${res.statusCode} (${duration}ms)`);
    });
    next();
  });
}

// The bare root is what a link in a profile points at, so it opens the
// workspace. The task API keeps its own page at /task-list.
app.get('/', (req, res) => {
  res.redirect('/app/');
});

// The task API page: a working task list plus the endpoint list
app.get('/task-list', (req, res) => {
  const { tasks } = taskService.findAll({}, { page: 1, limit: 50, sort: 'createdAt' });
  res.type('html').send(renderApiIndex({ tasks, error: req.query.error }));
});

// Form actions used by the page above
app.use('/ui', uiRoutes);

// The Notion style workspace: a JSON API and the React bundle that uses it
app.use(
  '/api/workspace',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 2000,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Too many requests, please try again later.' },
  })
);
app.use('/api/auth', authRoutes);
app.use('/api/workspace', workspaceRoutes);
app.use('/app', express.static(path.join(__dirname, '..', 'web', 'dist'), { index: 'index.html' }));

// Your original code, running from original/src/app.js untouched
app.get('/original', (req, res) => {
  res.type('html').send(renderOriginalIndex());
});
app.use('/original', originalApp);

// Routes
app.use('/api/v1', routes);

// Health check
app.get('/health', (req, res) => {
  res.json({ ok: true, timestamp: new Date().toISOString() });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Not Found', path: req.path });
});

// Error handler
app.use(errorHandler);

module.exports = app;
