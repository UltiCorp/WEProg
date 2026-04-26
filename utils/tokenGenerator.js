const crypto = require('crypto');

// Gera token de prova curto e legível (ex: A3F7K)
// Evita caracteres ambíguos: 0/O, 1/I/L
function generateExamToken(length = 6) {
  const chars = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let token = '';
  const bytes = crypto.randomBytes(length);
  for (let i = 0; i < length; i++) {
    token += chars[bytes[i] % chars.length];
  }
  return token;
}

// Gera UUID simples para IDs internos
function generateId() {
  return crypto.randomUUID();
}

module.exports = { generateExamToken, generateId };