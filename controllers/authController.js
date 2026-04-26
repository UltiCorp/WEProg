const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const db = require('../utils/db');
const { generateId } = require('../utils/tokenGenerator');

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

  const existing = db.findWhere('users', (u) => u.email === email.toLowerCase());
  if (existing.length > 0)
    return res.status(409).json({ error: 'E-mail já cadastrado' });

  const hash = await bcrypt.hash(senha, 12);

  const professor = db.insert('users', {
    id: generateId(),
    nome: nome.trim(),
    email: email.toLowerCase().trim(),
    senha: hash,
    createdAt: Date.now(),
  });

  const token = generateToken(professor);
  res.status(201).json({ token, professor: { id: professor.id, nome: professor.nome, email: professor.email } });
};

exports.login = async (req, res) => {
  const { email, senha } = req.body;

  if (!email || !senha)
    return res.status(400).json({ error: 'E-mail e senha são obrigatórios' });

  const [professor] = db.findWhere('users', (u) => u.email === email.toLowerCase());
  if (!professor)
    return res.status(401).json({ error: 'Credenciais inválidas' });

  const valid = await bcrypt.compare(senha, professor.senha);
  if (!valid)
    return res.status(401).json({ error: 'Credenciais inválidas' });

  const token = generateToken(professor);
  res.json({ token, professor: { id: professor.id, nome: professor.nome, email: professor.email } });
};

exports.me = (req, res) => {
  const authHeader = req.headers['authorization'];
  if (!authHeader) return res.status(401).json({ error: 'Não autenticado' });

  try {
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const [professor] = db.findWhere('users', (u) => u.id === decoded.id);
    if (!professor) return res.status(404).json({ error: 'Usuário não encontrado' });
    res.json({ id: professor.id, nome: professor.nome, email: professor.email });
  } catch {
    res.status(401).json({ error: 'Token inválido' });
  }
};