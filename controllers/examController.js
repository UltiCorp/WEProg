const db = require('../utils/db');
const { generateId, generateExamToken } = require('../utils/tokenGenerator');

exports.create = (req, res) => {
  const { titulo, perguntas, linguagem, tempo } = req.body;

  if (!titulo || !perguntas || !Array.isArray(perguntas) || perguntas.length === 0)
    return res.status(400).json({ error: 'Título e pelo menos uma pergunta são obrigatórios' });

  const exam = db.insert('exams', {
    id: generateId(),
    professorId: req.professor.id,
    titulo: titulo.trim(),
    perguntas: perguntas.map((p, i) => ({
      id: generateId(),
      numero: i + 1,
      titulo: p.titulo?.trim() || `Questão ${i + 1}`,
      descricao: p.descricao?.trim() || '',
    })),
    linguagem: linguagem || 'c',
    tempo: tempo || null,
    pausada: false,
    tokens: [],
    createdAt: Date.now(),
  });

  res.status(201).json(exam);
};

exports.listByProfessor = (req, res) => {
  const exams = db.findWhere('exams', (e) => e.professorId === req.professor.id);

  const submissions = db.readAll('submissions');
  const result = exams.map((exam) => {
    const examSubs = submissions.filter((s) => s.examId === exam.id);
    return {
      ...exam,
      totalEntradas: examSubs.length,
      totalEntregues: examSubs.filter((s) => s.entregue).length,
    };
  });

  res.json(result);
};

exports.getById = (req, res) => {
  const exam = db.findById('exams', req.params.id);
  if (!exam) return res.status(404).json({ error: 'Prova não encontrada' });
  if (exam.professorId !== req.professor.id)
    return res.status(403).json({ error: 'Acesso negado' });

  res.json(exam);
};

exports.update = (req, res) => {
  const exam = db.findById('exams', req.params.id);
  if (!exam) return res.status(404).json({ error: 'Prova não encontrada' });
  if (exam.professorId !== req.professor.id)
    return res.status(403).json({ error: 'Acesso negado' });

  const { titulo, perguntas, linguagem, tempo } = req.body;
  const updated = db.updateById('exams', req.params.id, {
    ...(titulo && { titulo: titulo.trim() }),
    ...(perguntas && {
      perguntas: perguntas.map((p, i) => ({
        id: p.id || generateId(),
        numero: i + 1,
        titulo: p.titulo?.trim() || `Questão ${i + 1}`,
        descricao: p.descricao?.trim() || '',
      })),
    }),
    ...(linguagem && { linguagem }),
    ...(tempo !== undefined && { tempo }),
    updatedAt: Date.now(),
  });

  res.json(updated);
};

exports.remove = (req, res) => {
  const exam = db.findById('exams', req.params.id);
  if (!exam) return res.status(404).json({ error: 'Prova não encontrada' });
  if (exam.professorId !== req.professor.id)
    return res.status(403).json({ error: 'Acesso negado' });

  db.deleteById('exams', req.params.id);
  res.json({ ok: true });
};

exports.generateToken = (req, res) => {
  const exam = db.findById('exams', req.params.id);
  if (!exam) return res.status(404).json({ error: 'Prova não encontrada' });
  if (exam.professorId !== req.professor.id)
    return res.status(403).json({ error: 'Acesso negado' });

  const { apelido } = req.body;

  const novoToken = {
    token: generateExamToken(),
    apelido: apelido?.trim() || '',
    createdAt: Date.now(),
    ativo: true,
  };

  const allExams = db.readAll('exams');
  const tokenExists = allExams.some((e) =>
    e.tokens.some((t) => t.token === novoToken.token)
  );
  if (tokenExists) novoToken.token = generateExamToken();

  const tokens = [...exam.tokens, novoToken];
  db.updateById('exams', exam.id, { tokens });

  res.status(201).json(novoToken);
};

exports.revokeToken = (req, res) => {
  const exam = db.findById('exams', req.params.id);
  if (!exam) return res.status(404).json({ error: 'Prova não encontrada' });
  if (exam.professorId !== req.professor.id)
    return res.status(403).json({ error: 'Acesso negado' });

  const tokens = exam.tokens.map((t) =>
    t.token === req.params.token ? { ...t, ativo: false } : t
  );
  db.updateById('exams', exam.id, { tokens });
  res.json({ ok: true });
};

exports.togglePause = (req, res) => {
  const exam = db.findById('exams', req.params.id);
  if (!exam) return res.status(404).json({ error: 'Prova não encontrada' });
  if (exam.professorId !== req.professor.id)
    return res.status(403).json({ error: 'Acesso negado' });

  const pausada = !exam.pausada;
  const updated = db.updateById('exams', req.params.id, { pausada });
  res.json({ pausada: updated.pausada });
};

exports.joinByToken = (req, res) => {
  const { token } = req.body;
  if (!token) return res.status(400).json({ error: 'Token obrigatório' });

  const allExams = db.readAll('exams');
  const exam = allExams.find((e) =>
    e.tokens.some((t) => t.token === token.toUpperCase() && t.ativo)
  );

  if (!exam) return res.status(404).json({ error: 'Token inválido ou prova encerrada' });

  if (exam.pausada)
    return res.status(403).json({ error: 'Esta prova está pausada pelo professor. Aguarde.' });

  res.json({
    examId: exam.id,
    titulo: exam.titulo,
    linguagem: exam.linguagem,
    tempo: exam.tempo,
    totalPerguntas: exam.perguntas.length,
  });
};

exports.getQuestionsByToken = (req, res) => {
  const { token } = req.query;
  if (!token) return res.status(400).json({ error: 'Token obrigatório' });

  const exam = db.findById('exams', req.params.id);
  if (!exam) return res.status(404).json({ error: 'Prova não encontrada' });

  const tokenValido = exam.tokens.some(
    (t) => t.token === token.toUpperCase() && t.ativo
  );
  if (!tokenValido)
    return res.status(403).json({ error: 'Token inválido para esta prova' });

  if (exam.pausada)
    return res.status(403).json({ error: 'Esta prova está pausada pelo professor. Aguarde.' });

  res.json({
    titulo: exam.titulo,
    linguagem: exam.linguagem,
    tempo: exam.tempo,
    perguntas: exam.perguntas.map((p) => ({
      id: p.id,
      numero: p.numero,
      titulo: p.titulo,
      descricao: p.descricao,
    })),
  });
};