const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const routes = require('./routes');
const { errorHandler } = require('./middleware/errorHandler');
const { renderApiIndex } = require('./views/apiIndex');
const uiRoutes = require('./routes/ui');
const taskService = require('./services/taskService');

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

app.use(apiLimiter);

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

// Index page: a working task list plus the endpoint list
app.get('/', (req, res) => {
  const { tasks } = taskService.findAll({}, { page: 1, limit: 50, sort: 'createdAt' });
  res.type('html').send(renderApiIndex({ tasks, error: req.query.error }));
});

// Form actions used by the page above
app.use('/ui', uiRoutes);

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
