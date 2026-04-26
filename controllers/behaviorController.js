const { logEvent, getBySession, suspicionScore } = require('../utils/behaviorLogger');
const db = require('../utils/db');

exports.log = (req, res) => {
  const { sessionId, evento } = req.body;
  if (!sessionId || !evento)
    return res.status(400).json({ error: 'sessionId e evento são obrigatórios' });

  logEvent(sessionId, evento);
  res.json({ ok: true });
};

exports.getBySession = (req, res) => {
  const beh = getBySession(req.params.sessionId);
  if (!beh) return res.json({ eventos: {}, score: 0 });
  res.json({ ...beh, score: suspicionScore(beh) });
};

exports.getByExam = (req, res) => {
  const exam = db.findById('exams', req.params.examId);
  if (!exam) return res.status(404).json({ error: 'Prova não encontrada' });
  if (exam.professorId !== req.professor.id)
    return res.status(403).json({ error: 'Acesso negado' });

  const submissions = db.findWhere('submissions', (s) => s.examId === req.params.examId);
  const sessionIds = submissions.map((s) => s.sessionId);

  const allBehavior = db.readAll('behavior');
  const result = allBehavior
    .filter((b) => sessionIds.includes(b.sessionId))
    .map((b) => {
      const sub = submissions.find((s) => s.sessionId === b.sessionId);
      return {
        ...b,
        score: suspicionScore(b),
        aluno: sub ? { nome: sub.nome, turma: sub.turma } : null,
      };
    })
    .sort((a, b) => b.score - a.score); // mais suspeitos primeiro

  res.json(result);
};