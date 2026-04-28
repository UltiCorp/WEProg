const { query } = require('../utils/db');
const { generateExamToken } = require('../utils/tokenGenerator');

// ─── Helpers internos ─────────────────────────────────────────

async function getExamWithDetails(examId) {
  const examRes = await query('SELECT * FROM exams WHERE id = $1', [examId]);
  const exam = examRes.rows[0];
  if (!exam) return null;

  const perguntasRes = await query(
    'SELECT * FROM perguntas WHERE exam_id = $1 ORDER BY numero',
    [examId]
  );

  const tokensRes = await query(
    'SELECT * FROM tokens WHERE exam_id = $1 ORDER BY created_at',
    [examId]
  );

  return {
    ...exam,
    perguntas: perguntasRes.rows,
    tokens: tokensRes.rows,
  };
}

// ─── Controllers ──────────────────────────────────────────────

exports.create = async (req, res) => {
  const { titulo, perguntas, linguagem, tempo } = req.body;

  if (!titulo || !perguntas || !Array.isArray(perguntas) || perguntas.length === 0)
    return res.status(400).json({ error: 'Título e pelo menos uma pergunta são obrigatórios' });

  try {
    const now = Date.now();

    const examRes = await query(
      'INSERT INTO exams (professor_id, titulo, linguagem, tempo, pausada, created_at) VALUES ($1,$2,$3,$4,FALSE,$5) RETURNING *',
      [req.professor.id, titulo.trim(), linguagem || 'c', tempo || null, now]
    );
    const exam = examRes.rows[0];

    for (let i = 0; i < perguntas.length; i++) {
      const p = perguntas[i];
      await query(
        'INSERT INTO perguntas (exam_id, numero, titulo, descricao) VALUES ($1,$2,$3,$4)',
        [exam.id, i + 1, p.titulo?.trim() || `Questão ${i + 1}`, p.descricao?.trim() || '']
      );
    }

    const full = await getExamWithDetails(exam.id);
    res.status(201).json(full);
  } catch (err) {
    res.status(500).json({ error: 'Erro ao criar prova' });
  }
};

exports.listByProfessor = async (req, res) => {
  try {
    const examsRes = await query(
      'SELECT * FROM exams WHERE professor_id = $1 ORDER BY created_at DESC',
      [req.professor.id]
    );

    const exams = await Promise.all(examsRes.rows.map(async (exam) => {
      const perguntasRes = await query('SELECT id FROM perguntas WHERE exam_id = $1', [exam.id]);
      const totalEntradas = await query('SELECT COUNT(*) FROM submissions WHERE exam_id = $1', [exam.id]);
      const totalEntregues = await query('SELECT COUNT(*) FROM submissions WHERE exam_id = $1 AND entregue = TRUE', [exam.id]);

      return {
        ...exam,
        perguntas: perguntasRes.rows,
        totalEntradas: parseInt(totalEntradas.rows[0].count),
        totalEntregues: parseInt(totalEntregues.rows[0].count),
      };
    }));

    res.json(exams);
  } catch (err) {
    res.status(500).json({ error: 'Erro ao listar provas' });
  }
};

exports.getById = async (req, res) => {
  try {
    const exam = await getExamWithDetails(req.params.id);
    if (!exam) return res.status(404).json({ error: 'Prova não encontrada' });
    if (exam.professor_id !== req.professor.id)
      return res.status(403).json({ error: 'Acesso negado' });

    res.json(exam);
  } catch (err) {
    res.status(500).json({ error: 'Erro ao buscar prova' });
  }
};

exports.update = async (req, res) => {
  const { titulo, perguntas, linguagem, tempo } = req.body;

  try {
    const examRes = await query('SELECT * FROM exams WHERE id = $1', [req.params.id]);
    const exam = examRes.rows[0];
    if (!exam) return res.status(404).json({ error: 'Prova não encontrada' });
    if (exam.professor_id !== req.professor.id)
      return res.status(403).json({ error: 'Acesso negado' });

    await query(
      `UPDATE exams SET
        titulo = COALESCE($1, titulo),
        linguagem = COALESCE($2, linguagem),
        tempo = $3,
        updated_at = $4
       WHERE id = $5`,
      [titulo?.trim(), linguagem, tempo ?? exam.tempo, Date.now(), req.params.id]
    );

    if (perguntas && Array.isArray(perguntas)) {
      await query('DELETE FROM perguntas WHERE exam_id = $1', [req.params.id]);
      for (let i = 0; i < perguntas.length; i++) {
        const p = perguntas[i];
        await query(
          'INSERT INTO perguntas (exam_id, numero, titulo, descricao) VALUES ($1,$2,$3,$4)',
          [req.params.id, i + 1, p.titulo?.trim() || `Questão ${i + 1}`, p.descricao?.trim() || '']
        );
      }
    }

    const full = await getExamWithDetails(req.params.id);
    res.json(full);
  } catch (err) {
    res.status(500).json({ error: 'Erro ao atualizar prova' });
  }
};

exports.remove = async (req, res) => {
  try {
    const examRes = await query('SELECT * FROM exams WHERE id = $1', [req.params.id]);
    const exam = examRes.rows[0];
    if (!exam) return res.status(404).json({ error: 'Prova não encontrada' });
    if (exam.professor_id !== req.professor.id)
      return res.status(403).json({ error: 'Acesso negado' });

    // CASCADE no schema apaga perguntas, tokens e submissions automaticamente
    await query('DELETE FROM exams WHERE id = $1', [req.params.id]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao deletar prova' });
  }
};

exports.generateToken = async (req, res) => {
  try {
    const examRes = await query('SELECT * FROM exams WHERE id = $1', [req.params.id]);
    const exam = examRes.rows[0];
    if (!exam) return res.status(404).json({ error: 'Prova não encontrada' });
    if (exam.professor_id !== req.professor.id)
      return res.status(403).json({ error: 'Acesso negado' });

    const { apelido } = req.body;
    let tokenStr = generateExamToken();

    // Garante unicidade
    const existing = await query('SELECT id FROM tokens WHERE token = $1', [tokenStr]);
    if (existing.rows.length > 0) tokenStr = generateExamToken();

    const result = await query(
      'INSERT INTO tokens (exam_id, token, apelido, ativo, created_at) VALUES ($1,$2,$3,TRUE,$4) RETURNING *',
      [req.params.id, tokenStr, apelido?.trim() || '', Date.now()]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Erro ao gerar token' });
  }
};

exports.revokeToken = async (req, res) => {
  try {
    const examRes = await query('SELECT * FROM exams WHERE id = $1', [req.params.id]);
    const exam = examRes.rows[0];
    if (!exam) return res.status(404).json({ error: 'Prova não encontrada' });
    if (exam.professor_id !== req.professor.id)
      return res.status(403).json({ error: 'Acesso negado' });

    await query(
      'UPDATE tokens SET ativo = FALSE WHERE exam_id = $1 AND token = $2',
      [req.params.id, req.params.token]
    );

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao revogar token' });
  }
};

exports.togglePause = async (req, res) => {
  try {
    const examRes = await query('SELECT * FROM exams WHERE id = $1', [req.params.id]);
    const exam = examRes.rows[0];
    if (!exam) return res.status(404).json({ error: 'Prova não encontrada' });
    if (exam.professor_id !== req.professor.id)
      return res.status(403).json({ error: 'Acesso negado' });

    const result = await query(
      'UPDATE exams SET pausada = NOT pausada WHERE id = $1 RETURNING pausada',
      [req.params.id]
    );

    res.json({ pausada: result.rows[0].pausada });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao pausar/retomar prova' });
  }
};

exports.joinByToken = async (req, res) => {
  const { token } = req.body;
  if (!token) return res.status(400).json({ error: 'Token obrigatório' });

  try {
    const result = await query(
      `SELECT e.*, t.token as token_val
       FROM tokens t
       JOIN exams e ON e.id = t.exam_id
       WHERE t.token = $1 AND t.ativo = TRUE`,
      [token.toUpperCase()]
    );

    const exam = result.rows[0];
    if (!exam) return res.status(404).json({ error: 'Token inválido ou prova encerrada' });
    if (exam.pausada)
      return res.status(403).json({ error: 'Esta prova está pausada pelo professor. Aguarde.' });

    const totalRes = await query('SELECT COUNT(*) FROM perguntas WHERE exam_id = $1', [exam.id]);

    res.json({
      examId: exam.id,
      titulo: exam.titulo,
      linguagem: exam.linguagem,
      tempo: exam.tempo,
      totalPerguntas: parseInt(totalRes.rows[0].count),
    });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao validar token' });
  }
};

exports.getQuestionsByToken = async (req, res) => {
  const { token } = req.query;
  if (!token) return res.status(400).json({ error: 'Token obrigatório' });

  try {
    const tokenRes = await query(
      'SELECT * FROM tokens WHERE token = $1 AND exam_id = $2 AND ativo = TRUE',
      [token.toUpperCase(), req.params.id]
    );

    if (tokenRes.rows.length === 0)
      return res.status(403).json({ error: 'Token inválido para esta prova' });

    const examRes = await query('SELECT * FROM exams WHERE id = $1', [req.params.id]);
    const exam = examRes.rows[0];
    if (!exam) return res.status(404).json({ error: 'Prova não encontrada' });
    if (exam.pausada)
      return res.status(403).json({ error: 'Esta prova está pausada pelo professor. Aguarde.' });

    const perguntasRes = await query(
      'SELECT id, numero, titulo, descricao FROM perguntas WHERE exam_id = $1 ORDER BY numero',
      [req.params.id]
    );

    res.json({
      titulo: exam.titulo,
      linguagem: exam.linguagem,
      tempo: exam.tempo,
      perguntas: perguntasRes.rows,
    });
  } catch (err) {
    res.status(500).json({ error: 'Erro ao buscar questões' });
  }
};