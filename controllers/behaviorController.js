const { logEvent, getBySession, suspicionScore } = require('../utils/behaviorLogger');
const { query } = require('../utils/db');

exports.log = async (req, res) => {
  const { sessionId, evento } = req.body;
  if (!sessionId || !evento)
    return res.status(400).json({ error: 'sessionId e evento são obrigatórios' });

  try {
    await logEvent(sessionId, evento);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao registrar evento' });
  }
};

exports.getBySession = async (req, res) => {
  try {
    const beh = await getBySession(req.params.sessionId);
    if (!beh) return res.json({ events: {}, score: 0 });
    res.json({ ...beh, score: suspicionScore(beh) });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao buscar comportamento' });
  }
};

exports.getByExam = async (req, res) => {
  try {
    const examRes = await query('SELECT * FROM exams WHERE id = $1', [req.params.examId]);
    const exam = examRes.rows[0];
    if (!exam) return res.status(404).json({ error: 'Prova não encontrada' });
    if (exam.professor_id !== req.professor.id)
      return res.status(403).json({ error: 'Acesso negado' });

    const subsRes = await query(
      'SELECT session_id, nome, turma FROM submissions WHERE exam_id = $1',
      [req.params.examId]
    );

    const result = await Promise.all(subsRes.rows.map(async (sub) => {
      const beh = await getBySession(sub.session_id);
      return {
        ...beh,
        score: suspicionScore(beh),
        aluno: { nome: sub.nome, turma: sub.turma },
      };
    }));

    res.json(result.sort((a, b) => b.score - a.score));
  } catch (err) {
    res.status(500).json({ error: 'Erro ao buscar comportamentos' });
  }
};