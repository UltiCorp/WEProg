// Rate limiter simples sem dependência externa
// Evita brute force no login e flood no compilador

const requests = new Map();

function rateLimiter(maxRequests, windowMs) {
  return (req, res, next) => {
    const key = req.ip + req.path;
    const now = Date.now();

    if (!requests.has(key)) {
      requests.set(key, { count: 1, start: now });
      return next();
    }

    const entry = requests.get(key);

    if (now - entry.start > windowMs) {
      // Janela expirou, reseta
      requests.set(key, { count: 1, start: now });
      return next();
    }

    if (entry.count >= maxRequests) {
      return res.status(429).json({
        error: 'Muitas requisições. Aguarde antes de tentar novamente.',
      });
    }

    entry.count++;
    next();
  };
}

// Limpeza periódica pra não vazar memória em produção
setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of requests.entries()) {
    if (now - entry.start > 60 * 60 * 1000) requests.delete(key);
  }
}, 10 * 60 * 1000);

module.exports = rateLimiter;