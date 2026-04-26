require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const authRoutes = require('./routes/auth');
const examRoutes = require('./routes/exams');
const submissionRoutes = require('./routes/submissions');
const compilerRoutes = require('./routes/compiler');
const behaviorRoutes = require('./routes/behavior.js');

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Garante pastas e arquivos de dados ───────────────────────────────────────
const requiredDirs = ['data', 'temp'];
for (const dir of requiredDirs) {
  const full = path.join(__dirname, dir);
  if (!fs.existsSync(full)) fs.mkdirSync(full, { recursive: true });
}

const dataFiles = {
  'data/users.json': [],
  'data/exams.json': [],
  'data/submissions.json': [],
  'data/sessions.json': [],
  'data/behavior.json': [],
};
for (const [file, initial] of Object.entries(dataFiles)) {
  const full = path.join(__dirname, file);
  if (!fs.existsSync(full)) fs.writeFileSync(full, JSON.stringify(initial, null, 2));
}

// ─── Middlewares ───────────────────────────────────────────────────────────────
app.use(cors({
  origin: process.env.NODE_ENV === 'production'
    ? process.env.ALLOWED_ORIGIN
    : '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH'],
  allowedHeaders: ['Content-Type', 'Authorization'],
}));

app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// ─── Estáticos ────────────────────────────────────────────────────────────────
app.use(express.static(path.join(__dirname, 'public')));

// ─── Rotas da API ─────────────────────────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/exams', examRoutes);
app.use('/api/submissions', submissionRoutes);
app.use('/api/compiler', compilerRoutes);
app.use('/api/behavior', behaviorRoutes);

// ─── Fallback de páginas ──────────────────────────────────────────────────────
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.get('/secret', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'secret', 'index.html'));
});

app.get('/secret/*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'secret', 'index.html'));
});

// ─── 404 ──────────────────────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ error: 'Rota não encontrada' });
});

// ─── Error handler ────────────────────────────────────────────────────────────
app.use((err, req, res, next) => {
  console.error('[ERRO]', err.stack);
  res.status(500).json({ error: 'Erro interno do servidor' });
});

// ─── Start ────────────────────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`✅ WEBProg rodando na porta ${PORT}`);
  console.log(`   Ambiente: ${process.env.NODE_ENV}`);
});