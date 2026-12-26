import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { rateLimit } from 'express-rate-limit';
import mongoose from 'mongoose';
import './config/firebaseAdmin.js';
import routes from './routes/index.js';
import { notFoundHandler, globalErrorHandler } from './middleware/errorMiddleware.js';

const app = express();
const PORT = process.env.PORT || 5000;

app.use(helmet());

const configuredOrigins = (process.env.CORS_ORIGIN || process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim().replace(/\/+$/, ''))
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin / curl / Vite proxy requests (no Origin header)
      if (!origin) return callback(null, true);
      if (configuredOrigins.includes(origin)) return callback(null, true);
      if (
        process.env.NODE_ENV !== 'production' &&
        (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin) ||
          /^https:\/\/[a-z0-9-]+\.trycloudflare\.com$/i.test(origin) ||
          /^http:\/\/(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)\d+\.\d+(:\d+)?$/i.test(origin))
      ) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use(
  '/api',
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 300,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
      success: false,
      message: 'Too many requests from this IP. Please try again later.',
    },
  })
);
app.use(morgan('dev'));
app.use(express.json({ limit: '2mb' }));

app.use('/api/v1', routes);
app.use(notFoundHandler);
app.use(globalErrorHandler);

async function connectMongoWithRetry() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.warn('[MongoDB] MONGODB_URI is not set in server/.env; running without database.');
    return;
  }

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
    console.log('[MongoDB] Connected to MongoDB Atlas');
  } catch (err) {
    console.warn(
      `[MongoDB] Initial connection failed (${err.message}). Server will stay up; whitelist your IP in Atlas and retry.`
    );
    setTimeout(connectMongoWithRetry, 15000);
  }
}

app.listen(PORT, () => {
  console.log(`[TaxIntel Server] Listening on http://localhost:${PORT}`);
  connectMongoWithRetry();
});