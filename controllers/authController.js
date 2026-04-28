const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { query } = require('../utils/db');

function generateToken(professor) {
  return jwt.sign(
    { id: professor.id, email: professor.email, nome: professor.nome },
    process.env.JWT_SECRET,
    { expiresIn: '8h' }
  );
}

exports.register = async (req, res) => {
  const { nome, email, senha } = req.body;

  if (!nome || !email || !senha)
    return res.status(400).json({ error: 'Nome, email e senha são obrigatórios' });

  if (senha.length < 8)
    return res.status(400).json({ error: 'Senha deve ter no mínimo 8 caracteres' });

  try {
    const existing = await query('SELECT id FROM users WHERE email = $1', [email.toLowerCase()]);
    if (existing.rows.length > 0)
      return res.status(409).json({ error: 'E-mail já cadastrado' });

    const hash = await bcrypt.hash(senha, 12);
    const now = Date.now();

    const result = await query(
      'INSERT INTO users (nome, email, senha, created_at) VALUES ($1, $2, $3, $4) RETURNING id, nome, email',
      [nome.trim(), email.toLowerCase().trim(), hash, now]
    );

    const professor = result.rows[0];
    const token = generateToken(professor);
    res.status(201).json({ token, professor });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao criar conta' });
  }
};

exports.login = async (req, res) => {
  const { email, senha } = req.body;

  if (!email || !senha)
    return res.status(400).json({ error: 'E-mail e senha são obrigatórios' });

  try {
    const result = await query('SELECT * FROM users WHERE email = $1', [email.toLowerCase()]);
    const professor = result.rows[0];

    if (!professor)
      return res.status(401).json({ error: 'Credenciais inválidas' });

    const valid = await bcrypt.compare(senha, professor.senha);
    if (!valid)
      return res.status(401).json({ error: 'Credenciais inválidas' });

    const token = generateToken(professor);
    res.json({ token, professor: { id: professor.id, nome: professor.nome, email: professor.email } });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao fazer login' });
  }
};

exports.me = (req, res) => {
  const authHeader = req.headers['authorization'];
  if (!authHeader) return res.status(401).json({ error: 'Não autenticado' });

  try {
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    res.json({ id: decoded.id, nome: decoded.nome, email: decoded.email });
  } catch {
    res.status(401).json({ error: 'Token inválido' });
  }
};