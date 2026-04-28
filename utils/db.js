const { Pool } = require('pg');

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production'
    ? { rejectUnauthorized: false }
    : false,
});

// Testa a conexão na inicialização
pool.connect((err, client, release) => {
  if (err) {
    console.error('❌ Erro ao conectar ao PostgreSQL:', err.message);
    return;
  }
  release();
  console.log('✅ PostgreSQL conectado');
});

// Helper principal — query com parâmetros
async function query(text, params) {
  const start = Date.now();
  try {
    const res = await pool.query(text, params);
    return res;
  } catch (err) {
    console.error('[DB ERROR]', err.message, '\nQuery:', text);
    throw err;
  }
}

module.exports = { query, pool };