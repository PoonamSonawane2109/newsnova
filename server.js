/**
 * NewsNova — server.js
 * Main Express application entry point
 */

require('dotenv').config();
const express     = require('express');
const path        = require('path');
const rateLimit   = require('express-rate-limit');
const newsRoutes  = require('./routes/news');


const app  = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ──────────────────────────────────────────────
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, 'public')));

// Rate limiter — protect NewsAPI quota
const limiter = rateLimit({
  windowMs: 60 * 1000,   // 1 minute
  max: 60,               // max 60 requests per minute per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please slow down.' }
});
app.use('/api', limiter);

// ── Routes ──────────────────────────────────────────────────
app.use('/api/news', newsRoutes);


const dbRoutes = require('./routes/db');
app.use('/api/db', dbRoutes);

// Serve the SPA for all other routes
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ── Global error handler ────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('[NewsNova Error]', err.message);
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

// ── Start ───────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`\n🗞  NewsNova running at http://localhost:${PORT}`);
  console.log(`   Environment : ${process.env.NODE_ENV || 'development'}`);
  console.log(`   API Key     : ${process.env.NEWS_API_KEY ? '✓ set' : '✗ missing — add to .env'}\n`);
});

module.exports = app;


