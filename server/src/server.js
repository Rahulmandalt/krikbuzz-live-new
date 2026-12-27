require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const routes = require('./routes');
const { init } = require('./hub');
const { start } = require('./simulator');

const app = express();
const server = http.createServer(app);
const origins = (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map(x => x.trim());
app.use(cors({ origin: origins, credentials: true }));
app.use(express.json({ limit: '1mb' }));
app.use('/api', routes);

const port = process.env.PORT || 5000;
async function boot() {
  if (!process.env.MONGO_URI) throw new Error('MONGO_URI is missing');
  if (!process.env.JWT_SECRET) throw new Error('JWT_SECRET is missing');
  await mongoose.connect(process.env.MONGO_URI);
  console.log('MongoDB connected');
  init(server);
  await start();
  server.listen(port, () => console.log(`Krikbuzz API listening on ${port}`));
}
boot().catch(err => { console.error('Startup failed:', err.message); process.exit(1); });
