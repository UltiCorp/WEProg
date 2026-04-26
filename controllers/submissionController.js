const db = require('../utils/db');
const { generateId } = require('../utils/tokenGenerator');

exports.submit = (req, res) => {
  const { examId, sessionId, nome, turma, respostas, forçado } = req.body;

  if (!examId || !sessionId || !nome || !turma)
    return res.status(400).json({ error: 'Dados incompletos' });

  const exam = db.findById('exams', examId);
  if (!exam) return res.status(404).json({ error: 'Prova não encontrada' });

  // Pausada bloqueia envio, exceto envio forçado por tempo
  if (exam.pausada && !forçado)
    return res.status(403).json({ error: 'Esta prova está pausada. Aguarde o professor retomar.' });

  const existing = db.findWhere('submissions', (s) => s.sessionId === sessionId);
  if (existing.length > 0)
    return res.status(409).json({ error: 'Prova já enviada' });

  const submission = db.insert('submissions', {
    id: generateId(),
    examId,
    sessionId,
    nome: nome.trim(),
    turma: turma.trim(),
    respostas: respostas || [],
    entregue: true,
    forçado: forçado || false,
    enviadoEm: Date.now(),
  });

  res.status(201).json({ ok: true, id: submission.id });
};

exports.listByExam = (req, res) => {
  const exam = db.findById('exams', req.params.examId);
  if (!exam) return res.status(404).json({ error: 'Prova não encontrada' });
  if (exam.professorId !== req.professor.id)
    return res.status(403).json({ error: 'Acesso negado' });

  const submissions = db.findWhere('submissions', (s) => s.examId === req.params.examId);

  const behavior = db.readAll('behavior');
  const result = submissions.map((sub) => {
    const beh = behavior.find((b) => b.sessionId === sub.sessionId);
    return { ...sub, comportamento: beh || null };
  });

  res.json(result);
};

exports.getById = (req, res) => {
  const sub = db.findById('submissions', req.params.id);
  if (!sub) return res.status(404).json({ error: 'Submissão não encontrada' });

  const exam = db.findById('exams', sub.examId);
  if (!exam || exam.professorId !== req.professor.id)
    return res.status(403).json({ error: 'Acesso negado' });

  const beh = db.findWhere('behavior', (b) => b.sessionId === sub.sessionId);
  res.json({ ...sub, comportamento: beh[0] || null, exam });
};