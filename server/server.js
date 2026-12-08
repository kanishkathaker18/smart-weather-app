import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';

import { connectDB, getDbStatus } from './config/db.js';
import weatherRoutes from './routes/weatherRoutes.js';
import locationRoutes from './routes/locationRoutes.js';
import historyRoutes from './routes/historyRoutes.js';
import preferenceRoutes from './routes/preferenceRoutes.js';
import alertRoutes from './routes/alertRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 5000;

// Security & middleware
app.use(
  helmet({
    contentSecurityPolicy: false,
  })
);

const allowedOrigins = (process.env.CORS_ORIGIN || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins.length > 0 ? allowedOrigins : true,
    credentials: true,
  })
);
app.use(express.json());
app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

// Health & diagnostics
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'mern-weather-api',
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
    database: getDbStatus(),
  });
});

// API routes
app.use('/api/weather', weatherRoutes);
app.use('/api/locations', locationRoutes);
app.use('/api/history', historyRoutes);
app.use('/api/preferences', preferenceRoutes);
app.use('/api/alerts', alertRoutes);

// 404 handler for unmatched API endpoints
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'API route not found' });
});

// Serve built React app in production (or when SERVE_CLIENT=true)
const clientDistPath = path.resolve(__dirname, '../client/dist');
const clientIndexHtml = path.join(clientDistPath, 'index.html');
if (
  (process.env.NODE_ENV === 'production' || process.env.SERVE_CLIENT === 'true') &&
  fs.existsSync(clientIndexHtml)
) {
  app.use(express.static(clientDistPath));
  app.get('*', (_req, res) => {
    res.sendFile(clientIndexHtml);
  });
}

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('[API Error]', err);
  const status = err.status || 500;
  res.status(status).json({
    error: err.message || 'Internal server error',
  });
});

async function start() {
  await connectDB();
  app.listen(PORT, () => {
    console.log(`MERN Weather API listening on http://localhost:${PORT}`);
  });
}

start();
