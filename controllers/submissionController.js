const { query } = require('../utils/db');

exports.submit = async (req, res) => {
  const { examId, sessionId, nome, turma, respostas, forçado } = req.body;

  if (!examId || !sessionId || !nome || !turma)
    return res.status(400).json({ error: 'Dados incompletos' });

  try {
    const examRes = await query('SELECT * FROM exams WHERE id = $1', [examId]);
    const exam = examRes.rows[0];
    if (!exam) return res.status(404).json({ error: 'Prova não encontrada' });

    if (exam.pausada && !forçado)
      return res.status(403).json({ error: 'Esta prova está pausada. Aguarde o professor retomar.' });

    const existing = await query('SELECT id FROM submissions WHERE session_id = $1', [sessionId]);
    if (existing.rows.length > 0)
      return res.status(409).json({ error: 'Prova já enviada' });

    const subRes = await query(
      `INSERT INTO submissions (exam_id, session_id, nome, turma, forcado, entregue, enviado_em)
       VALUES ($1,$2,$3,$4,$5,TRUE,$6) RETURNING id`,
      [examId, sessionId, nome.trim(), turma.trim(), forçado || false, Date.now()]
    );

    const submissionId = subRes.rows[0].id;

    // Salva respostas individuais por questão
    if (respostas && Array.isArray(respostas)) {
      for (const r of respostas) {
        await query(
          'INSERT INTO respostas (submission_id, pergunta_id, codigo, entradas) VALUES ($1,$2,$3,$4)',
          [submissionId, r.perguntaId, r.codigo || '', r.entradas || '']
        );
      }
    }

    res.status(201).json({ ok: true, id: submissionId });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao enviar prova' });
  }
};

exports.listByExam = async (req, res) => {
  try {
    const examRes = await query('SELECT * FROM exams WHERE id = $1', [req.params.examId]);
    const exam = examRes.rows[0];
    if (!exam) return res.status(404).json({ error: 'Prova não encontrada' });
    if (exam.professor_id !== req.professor.id)
      return res.status(403).json({ error: 'Acesso negado' });

    const subsRes = await query(
      'SELECT * FROM submissions WHERE exam_id = $1 ORDER BY enviado_em DESC',
      [req.params.examId]
    );

    // Junta comportamento em cada submissão
    const result = await Promise.all(subsRes.rows.map(async (sub) => {
      const behRes = await query('SELECT * FROM behavior WHERE session_id = $1', [sub.session_id]);
      return { ...sub, comportamento: behRes.rows[0] || null };
    }));

    res.json(result);
  } catch (err) {
    res.status(500).json({ error: 'Erro ao listar submissões' });
  }
};

exports.getById = async (req, res) => {
  try {
    const subRes = await query('SELECT * FROM submissions WHERE id = $1', [req.params.id]);
    const sub = subRes.rows[0];
    if (!sub) return res.status(404).json({ error: 'Submissão não encontrada' });

    const examRes = await query('SELECT * FROM exams WHERE id = $1', [sub.exam_id]);
    const exam = examRes.rows[0];
    if (!exam || exam.professor_id !== req.professor.id)
      return res.status(403).json({ error: 'Acesso negado' });

    const perguntasRes = await query(
      'SELECT * FROM perguntas WHERE exam_id = $1 ORDER BY numero',
      [exam.id]
    );

    const respostasRes = await query(
      'SELECT * FROM respostas WHERE submission_id = $1',
      [sub.id]
    );

    const behRes = await query('SELECT * FROM behavior WHERE session_id = $1', [sub.session_id]);

    res.json({
      ...sub,
      respostas: respostasRes.rows.map(r => ({
        perguntaId: r.pergunta_id,
        codigo: r.codigo,
        entradas: r.entradas,
      })),
      comportamento: behRes.rows[0] || null,
      exam: {
        ...exam,
        perguntas: perguntasRes.rows,
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao buscar submissão' });
  }
};