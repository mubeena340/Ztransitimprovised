import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import transitRoutes from './routes/transit.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_DIST = path.resolve(__dirname, '../../frontend/dist');

const app = express();
const PORT = process.env.PORT || 5050;

app.use(cors());
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'BharatMove All-India Multimodal API',
    timestamp: new Date().toISOString(),
    modes: ['bus', 'metro', 'rail', 'auto', 'cab', 'ferry']
  });
});

app.use('/api', transitRoutes);

app.use(express.static(FRONTEND_DIST));
app.get('*', (_req, res) => {
  res.sendFile(path.join(FRONTEND_DIST, 'index.html'));
});

app.use((err, _req, res, _next) => {
  console.error('[BharatMove Error]', err.message);
  res.status(502).json({ error: err.message || 'Upstream transit API error' });
});

app.listen(PORT, () => {
  console.log(`BharatMove backend listening on http://localhost:${PORT}`);
});
