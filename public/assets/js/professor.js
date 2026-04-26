/* ═══════════════════════════════════════════════════════════════
   WEBPROG — PROFESSOR.JS
═══════════════════════════════════════════════════════════════ */

const state = {
  token: null,
  professor: null,
  exams: [],
  currentExamId: null,
  currentSubmissionId: null,
  reviewEditors: {},
};

const API = '/api';

async function apiFetch(path, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (state.token) headers['Authorization'] = `Bearer ${state.token}`;
  Object.assign(headers, options.headers || {});

  const res = await fetch(API + path, {
    ...options,
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  if (res.status === 401) { logout(); return null; }

  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Erro desconhecido');
  return data;
}

// ─── Tema ─────────────────────────────────────────────────────
function initTheme() {
  const saved = localStorage.getItem('webprog-theme') || 'dark';
  setTheme(saved);
}

function setTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem('webprog-theme', theme);
  const icon = document.querySelector('.theme-icon');
  if (icon) icon.textContent = theme === 'dark' ? '☀' : '☾';
}

document.getElementById('prof-theme-toggle').addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme');
  setTheme(current === 'dark' ? 'light' : 'dark');
});

// ─── Auth tabs ────────────────────────────────────────────────
document.querySelectorAll('.auth-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.auth-tab').forEach(t => t.classList.remove('active'));
    document.querySelectorAll('.auth-tab-content').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    document.getElementById(`tab-${tab.dataset.tab}`).classList.add('active');
  });
});

document.querySelectorAll('.btn-show-pass').forEach(btn => {
  btn.addEventListener('click', () => {
    const input = document.getElementById(btn.dataset.target);
    input.type = input.type === 'password' ? 'text' : 'password';
    btn.textContent = input.type === 'password' ? '👁' : '🙈';
  });
});

// ─── Login ────────────────────────────────────────────────────
document.getElementById('btn-login').addEventListener('click', doLogin);
document.getElementById('login-senha').addEventListener('keydown', e => {
  if (e.key === 'Enter') doLogin();
});

async function doLogin() {
  const email = document.getElementById('login-email').value.trim();
  const senha = document.getElementById('login-senha').value;
  const errEl = document.getElementById('login-error');
  errEl.classList.add('hidden');

  if (!email || !senha) {
    errEl.textContent = 'Preencha e-mail e senha.';
    errEl.classList.remove('hidden');
    return;
  }

  const btn = document.getElementById('btn-login');
  btn.disabled = true;
  btn.querySelector('span').textContent = 'Entrando...';

  try {
    const data = await apiFetch('/auth/login', { method: 'POST', body: { email, senha } });
    if (!data) return;
    saveSession(data.token, data.professor);
    enterApp();
  } catch (err) {
    errEl.textContent = err.message;
    errEl.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.querySelector('span').textContent = 'Entrar';
  }
}

// ─── Cadastro ─────────────────────────────────────────────────
document.getElementById('btn-register').addEventListener('click', doRegister);

async function doRegister() {
  const nome = document.getElementById('reg-nome').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const senha = document.getElementById('reg-senha').value;
  const errEl = document.getElementById('register-error');
  errEl.classList.add('hidden');

  if (!nome || !email || !senha) {
    errEl.textContent = 'Preencha todos os campos.';
    errEl.classList.remove('hidden');
    return;
  }

  const btn = document.getElementById('btn-register');
  btn.disabled = true;
  btn.querySelector('span').textContent = 'Criando conta...';

  try {
    const data = await apiFetch('/auth/register', { method: 'POST', body: { nome, email, senha } });
    if (!data) return;
    saveSession(data.token, data.professor);
    enterApp();
  } catch (err) {
    errEl.textContent = err.message;
    errEl.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.querySelector('span').textContent = 'Criar conta';
  }
}

// ─── Sessão ───────────────────────────────────────────────────
function saveSession(token, professor) {
  state.token = token;
  state.professor = professor;
  localStorage.setItem('webprog-jwt', token);
  localStorage.setItem('webprog-prof', JSON.stringify(professor));
}

function restoreSession() {
  const token = localStorage.getItem('webprog-jwt');
  const prof = localStorage.getItem('webprog-prof');
  if (token && prof) {
    state.token = token;
    state.professor = JSON.parse(prof);
    return true;
  }
  return false;
}

function logout() {
  state.token = null;
  state.professor = null;
  localStorage.removeItem('webprog-jwt');
  localStorage.removeItem('webprog-prof');
  showScreen('screen-auth');
}

document.getElementById('btn-logout').addEventListener('click', logout);

// ─── Navegação ────────────────────────────────────────────────
function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

function showView(id) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
  document.getElementById(`view-${id}`).classList.add('active');
  document.querySelectorAll('.nav-item').forEach(n => {
    n.classList.toggle('active', n.dataset.view === id);
  });
}

document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', () => {
    const view = item.dataset.view;
    if (view === 'create') resetCreateForm();
    showView(view);
    if (view === 'dashboard') loadDashboard();
    if (view === 'exams') loadExams();
  });
});

function enterApp() {
  showScreen('screen-app');
  updateSidebarInfo();
  loadDashboard();
  showView('dashboard');
}

function updateSidebarInfo() {
  document.getElementById('sidebar-nome').textContent = state.professor?.nome || '';
  document.getElementById('sidebar-email').textContent = state.professor?.email || '';
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Bom dia' : hour < 18 ? 'Boa tarde' : 'Boa noite';
  const el = document.getElementById('dash-greeting');
  if (el) el.textContent = `${greet}, ${state.professor?.nome?.split(' ')[0] || 'Professor'}`;
}

// ─── Dashboard ────────────────────────────────────────────────
async function loadDashboard() {
  try {
    const exams = await apiFetch('/exams');
    if (!exams) return;
    state.exams = exams;

    const totalAlunos = exams.reduce((a, e) => a + (e.totalEntradas || 0), 0);
    const totalEntregues = exams.reduce((a, e) => a + (e.totalEntregues || 0), 0);

    document.getElementById('stat-total-provas').textContent = exams.length;
    document.getElementById('stat-total-alunos').textContent = totalAlunos;
    document.getElementById('stat-total-entregues').textContent = totalEntregues;
    document.getElementById('stat-suspeitos').textContent = '–';

    const recentEl = document.getElementById('dash-recent-exams');
    const recent = [...exams].sort((a, b) => b.createdAt - a.createdAt).slice(0, 5);
    recentEl.innerHTML = '';
    if (recent.length === 0) {
      recentEl.innerHTML = '<div class="empty-state">Nenhuma prova criada ainda.</div>';
    } else {
      recent.forEach(exam => recentEl.appendChild(buildExamCard(exam)));
    }
  } catch (err) {
    console.error('Erro ao carregar dashboard:', err);
  }
}

// ─── Provas ───────────────────────────────────────────────────
async function loadExams() {
  try {
    const exams = await apiFetch('/exams');
    if (!exams) return;
    state.exams = exams;

    const container = document.getElementById('exams-list-container');
    container.innerHTML = '';

    if (exams.length === 0) {
      container.innerHTML = '<div class="empty-state">Nenhuma prova criada ainda.</div>';
      return;
    }

    exams.sort((a, b) => b.createdAt - a.createdAt)
         .forEach(exam => container.appendChild(buildExamCard(exam)));
  } catch (err) {
    console.error('Erro ao carregar provas:', err);
  }
}

function buildExamCard(exam) {
  const card = document.createElement('div');
  card.className = 'exam-card';
  const date = new Date(exam.createdAt).toLocaleDateString('pt-BR');

  card.innerHTML = `
    <div class="exam-card-left">
      <div class="exam-card-titulo">${escapeHtml(exam.titulo)}</div>
      <div class="exam-card-meta">
        <span class="exam-meta-item">📋 ${exam.perguntas?.length || 0} questão(ões)</span>
        <span class="exam-meta-item">👥 ${exam.totalEntradas || 0} entrada(s)</span>
        <span class="exam-meta-item">✅ ${exam.totalEntregues || 0} entregue(s)</span>
        <span class="exam-meta-item">📅 ${date}</span>
        ${exam.pausada ? '<span class="exam-meta-item" style="color:var(--warning)">⏸ Pausada</span>' : ''}
      </div>
    </div>
    <div class="exam-card-right">
      <span class="badge-lang">${exam.linguagem || 'C'}</span>
      ${exam.tempo ? `<span class="badge-tempo">⏱ ${exam.tempo}min</span>` : ''}
    </div>
  `;

  card.addEventListener('click', () => openExamDetail(exam.id));
  return card;
}

// ─── Criar prova ──────────────────────────────────────────────
let questionCount = 0;
let editingExamId = null;

document.getElementById('btn-go-create').addEventListener('click', () => {
  resetCreateForm();
  showView('create');
});

document.getElementById('btn-cancel-create').addEventListener('click', () => {
  showView('exams');
  loadExams();
});

document.getElementById('btn-add-question').addEventListener('click', addQuestion);

document.getElementById('exam-tempo-check').addEventListener('change', function () {
  document.getElementById('tempo-input-wrap').classList.toggle('hidden', !this.checked);
});

function resetCreateForm() {
  editingExamId = null;
  questionCount = 0;
  document.getElementById('exam-titulo').value = '';
  document.getElementById('exam-linguagem').value = 'c';
  document.getElementById('exam-tempo-check').checked = false;
  document.getElementById('exam-tempo').value = 60;
  document.getElementById('tempo-input-wrap').classList.add('hidden');
  document.getElementById('questions-builder').innerHTML = '';
  document.getElementById('create-view-title').textContent = 'Criar Prova';
  document.getElementById('create-error').classList.add('hidden');
  addQuestion();
}

function addQuestion() {
  questionCount++;
  const builder = document.getElementById('questions-builder');
  const div = document.createElement('div');
  div.className = 'question-builder-item';
  div.dataset.qnum = questionCount;

  div.innerHTML = `
    <div class="question-builder-header">
      <span class="question-builder-num">Questão ${questionCount}</span>
      <button class="btn-remove-question" title="Remover questão">✕</button>
    </div>
    <div class="form-group" style="margin:0">
      <label>Título <span style="color:var(--danger)">*</span></label>
      <input type="text" class="q-titulo" placeholder="Ex: Implemente uma função que calcule o fatorial de N" />
    </div>
    <div class="form-group" style="margin:0">
      <label>Descrição / Exemplo <span style="color:var(--text-muted);font-weight:400">(opcional)</span></label>
      <textarea class="q-descricao" placeholder="Ex: Para n=5, o output esperado é: 120"></textarea>
    </div>
  `;

  div.querySelector('.btn-remove-question').addEventListener('click', () => {
    if (document.querySelectorAll('.question-builder-item').length <= 1) return;
    div.remove();
    renumberQuestions();
  });

  builder.appendChild(div);
}

function renumberQuestions() {
  document.querySelectorAll('.question-builder-item').forEach((item, i) => {
    item.querySelector('.question-builder-num').textContent = `Questão ${i + 1}`;
  });
}

document.getElementById('btn-save-exam').addEventListener('click', saveExam);

async function saveExam() {
  const titulo = document.getElementById('exam-titulo').value.trim();
  const linguagem = document.getElementById('exam-linguagem').value;
  const tempoCheck = document.getElementById('exam-tempo-check').checked;
  const tempo = tempoCheck ? parseInt(document.getElementById('exam-tempo').value) : null;
  const errEl = document.getElementById('create-error');
  errEl.classList.add('hidden');

  const perguntas = [];
  let valid = true;

  document.querySelectorAll('.question-builder-item').forEach(item => {
    const t = item.querySelector('.q-titulo').value.trim();
    const d = item.querySelector('.q-descricao').value.trim();
    if (!t) valid = false;
    perguntas.push({ titulo: t, descricao: d });
  });

  if (!titulo) {
    errEl.textContent = 'O título da prova é obrigatório.';
    errEl.classList.remove('hidden');
    return;
  }

  if (!valid) {
    errEl.textContent = 'Todas as questões precisam de um título.';
    errEl.classList.remove('hidden');
    return;
  }

  const btn = document.getElementById('btn-save-exam');
  btn.disabled = true;
  btn.querySelector('span').textContent = 'Salvando...';

  try {
    const body = { titulo, perguntas, linguagem, tempo };
    const exam = editingExamId
      ? await apiFetch(`/exams/${editingExamId}`, { method: 'PUT', body })
      : await apiFetch('/exams', { method: 'POST', body });

    if (!exam) return;
    showView('exam-detail');
    openExamDetail(exam.id);
  } catch (err) {
    errEl.textContent = err.message;
    errEl.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.querySelector('span').textContent = 'Salvar Prova';
  }
}

// ─── Detalhe da prova ─────────────────────────────────────────
async function openExamDetail(examId) {
  state.currentExamId = examId;

  try {
    const exam = await apiFetch(`/exams/${examId}`);
    if (!exam) return;

    document.getElementById('detail-titulo').textContent = exam.titulo;
    document.getElementById('detail-meta').textContent =
      `${exam.perguntas.length} questão(ões) · ${exam.linguagem.toUpperCase()}${exam.tempo ? ` · ${exam.tempo}min` : ''}`;

    // Botão pausar
    const pauseBtn = document.getElementById('btn-toggle-pause');
    if (exam.pausada) {
      pauseBtn.textContent = '▶ Retomar Prova';
      pauseBtn.classList.add('paused');
    } else {
      pauseBtn.textContent = '⏸ Pausar Prova';
      pauseBtn.classList.remove('paused');
    }

    renderTokens(exam);
    await loadSubmissions(examId);
    showView('exam-detail');
  } catch (err) {
    console.error('Erro ao abrir prova:', err);
  }
}

document.getElementById('back-from-detail').addEventListener('click', () => {
  showView('exams');
  loadExams();
});

// ─── Pausar/retomar ───────────────────────────────────────────
document.getElementById('btn-toggle-pause').addEventListener('click', async () => {
  const btn = document.getElementById('btn-toggle-pause');
  btn.disabled = true;

  try {
    const result = await apiFetch(`/exams/${state.currentExamId}/pause`, { method: 'PATCH' });
    if (!result) return;

    if (result.pausada) {
      btn.textContent = '▶ Retomar Prova';
      btn.classList.add('paused');
    } else {
      btn.textContent = '⏸ Pausar Prova';
      btn.classList.remove('paused');
    }
  } catch (err) {
    alert('Erro ao pausar/retomar: ' + err.message);
  } finally {
    btn.disabled = false;
  }
});

// ─── Tokens ───────────────────────────────────────────────────
function renderTokens(exam) {
  const list = document.getElementById('tokens-list');
  list.innerHTML = '';

  if (!exam.tokens || exam.tokens.length === 0) {
    list.innerHTML = '<div class="empty-state">Nenhum token gerado. Clique em "Gerar Token".</div>';
    return;
  }

  exam.tokens.forEach(t => {
    const item = document.createElement('div');
    item.className = `token-item${t.ativo ? '' : ' inativo'}`;

    item.innerHTML = `
      <div class="token-left">
        <span class="token-value" data-hidden="true">••••••</span>
        <span class="token-apelido">${escapeHtml(t.apelido || '—')}</span>
        ${!t.ativo ? '<span class="exam-meta-item" style="color:var(--danger)">revogado</span>' : ''}
      </div>
      <div class="token-actions">
        <button class="btn-token-eye" title="Mostrar/esconder">👁</button>
        ${t.ativo ? `<button class="btn-token-revoke" title="Revogar">✕</button>` : ''}
      </div>
    `;

    const valueEl = item.querySelector('.token-value');
    const eyeBtn = item.querySelector('.btn-token-eye');

    eyeBtn.addEventListener('click', () => {
      const hidden = valueEl.dataset.hidden === 'true';
      valueEl.textContent = hidden ? t.token : '••••••';
      valueEl.dataset.hidden = hidden ? 'false' : 'true';
      eyeBtn.textContent = hidden ? '🙈' : '👁';
    });

    const revokeBtn = item.querySelector('.btn-token-revoke');
    if (revokeBtn) {
      revokeBtn.addEventListener('click', async () => {
        if (!confirm('Revogar este token?')) return;
        try {
          await apiFetch(`/exams/${state.currentExamId}/tokens/${t.token}`, { method: 'DELETE' });
          openExamDetail(state.currentExamId);
        } catch (err) {
          alert('Erro ao revogar: ' + err.message);
        }
      });
    }

    list.appendChild(item);
  });
}

document.getElementById('btn-generate-token').addEventListener('click', () => {
  document.getElementById('token-apelido').value = '';
  document.getElementById('token-result').classList.add('hidden');
  document.getElementById('modal-token').classList.remove('hidden');
  document.getElementById('modal-token-confirm').querySelector('span').textContent = 'Gerar';
  document.getElementById('modal-token-confirm').disabled = false;
});

document.getElementById('modal-token-cancel').addEventListener('click', () => {
  document.getElementById('modal-token').classList.add('hidden');
  openExamDetail(state.currentExamId);
});

document.getElementById('modal-token-confirm').addEventListener('click', async () => {
  const apelido = document.getElementById('token-apelido').value.trim();
  const btn = document.getElementById('modal-token-confirm');
  btn.disabled = true;
  btn.querySelector('span').textContent = 'Gerando...';

  try {
    const result = await apiFetch(`/exams/${state.currentExamId}/tokens`, {
      method: 'POST',
      body: { apelido },
    });
    if (!result) return;

    const resultEl = document.getElementById('token-result');
    resultEl.classList.remove('hidden');
    resultEl.innerHTML = `
      <span class="token-result-value">${result.token}</span>
      <button class="token-result-copy">Copiar</button>
    `;
    resultEl.querySelector('.token-result-copy').addEventListener('click', () => {
      navigator.clipboard.writeText(result.token);
      resultEl.querySelector('.token-result-copy').textContent = 'Copiado!';
    });

    btn.querySelector('span').textContent = 'Gerar outro';
    btn.disabled = false;
  } catch (err) {
    alert('Erro ao gerar token: ' + err.message);
    btn.disabled = false;
    btn.querySelector('span').textContent = 'Gerar';
  }
});

// ─── Submissões ───────────────────────────────────────────────
async function loadSubmissions(examId) {
  const list = document.getElementById('submissions-list');
  list.innerHTML = '<div class="empty-state">Carregando...</div>';

  try {
    const submissions = await apiFetch(`/submissions/exam/${examId}`);
    if (!submissions) return;

    list.innerHTML = '';
    if (submissions.length === 0) {
      list.innerHTML = '<div class="empty-state">Nenhuma submissão ainda.</div>';
      return;
    }

    submissions.sort((a, b) => b.enviadoEm - a.enviadoEm).forEach(sub => {
      const item = document.createElement('div');
      item.className = 'submission-item';

      const score = sub.comportamento ? calcScore(sub.comportamento.events) : 0;
      const badgeClass = score === 0 ? 'ok' : score < 10 ? 'warn' : 'danger';
      const badgeLabel = score === 0 ? '✓ Normal' : score < 10 ? `⚠ ${score}` : `🚨 ${score}`;
      const date = new Date(sub.enviadoEm).toLocaleString('pt-BR');

      item.innerHTML = `
        <div class="submission-left">
          <div class="submission-nome">${escapeHtml(sub.nome)}</div>
          <div class="submission-meta">
            ${escapeHtml(sub.turma)} · ${date}
            ${sub.forçado ? ' · <span style="color:var(--warning)">Tempo esgotado</span>' : ''}
          </div>
        </div>
        <div class="submission-right">
          <span class="score-badge ${badgeClass}">${badgeLabel}</span>
        </div>
      `;

      item.addEventListener('click', () => openReview(sub.id));
      list.appendChild(item);
    });
  } catch {
    list.innerHTML = '<div class="empty-state">Erro ao carregar submissões.</div>';
  }
}

function calcScore(events = {}) {
  return (
    (events.copy_attempt || 0) * 3 +
    (events.paste_attempt || 0) * 3 +
    (events.devtools_attempt || 0) * 5 +
    (events.tab_switch || 0) * 4 +
    (events.right_click || 0) * 1 +
    (events.focus_lost || 0) * 2 +
    (events.idle || 0) * 1
  );
}

// ─── Revisão individual ───────────────────────────────────────
async function openReview(submissionId) {
  state.currentSubmissionId = submissionId;
  state.reviewEditors = {};

  try {
    const sub = await apiFetch(`/submissions/${submissionId}`);
    if (!sub) return;

    document.getElementById('review-aluno-nome').textContent = sub.nome;
    document.getElementById('review-aluno-meta').textContent =
      `${sub.turma} · ${new Date(sub.enviadoEm).toLocaleString('pt-BR')}${sub.forçado ? ' · Tempo esgotado' : ''}`;

    const score = sub.comportamento ? calcScore(sub.comportamento.events) : 0;
    const badge = document.getElementById('review-behavior-badge');
    if (score === 0) {
      badge.textContent = '✓ Comportamento normal';
      badge.style.cssText = 'background:var(--success-bg);color:var(--success)';
    } else if (score < 10) {
      badge.textContent = `⚠ Suspeito — score ${score}`;
      badge.style.cssText = 'background:var(--warning-bg);color:var(--warning)';
    } else {
      badge.textContent = `🚨 Muito suspeito — score ${score}`;
      badge.style.cssText = 'background:var(--danger-bg);color:var(--danger)';
    }

    renderBehaviorPanel(sub.comportamento);

    const container = document.getElementById('review-answers-container');
    container.innerHTML = '';

    const perguntas = sub.exam?.perguntas || [];

    require.config({ paths: { vs: 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.45.0/min/vs' } });
    require(['vs/editor/editor.main'], () => {
      perguntas.forEach((p, i) => {
        const resposta = sub.respostas?.find(r => r.perguntaId === p.id);
        const block = buildReviewBlock(p, i, resposta, sub.exam?.linguagem || 'c');
        container.appendChild(block);
      });
    });

    showView('review');
  } catch (err) {
    console.error('Erro ao abrir revisão:', err);
  }
}

document.getElementById('back-from-review').addEventListener('click', async () => {
  showView('exam-detail');
  await openExamDetail(state.currentExamId);
});

function renderBehaviorPanel(beh) {
  const panel = document.getElementById('review-behavior-panel');
  const eventLabels = {
    copy_attempt: 'Tentativas de cópia',
    paste_attempt: 'Tentativas de cole',
    devtools_attempt: 'DevTools/F12',
    tab_switch: 'Trocas de aba',
    right_click: 'Clique direito',
    focus_lost: 'Foco perdido',
    idle: 'Idle (3min+)',
  };

  panel.innerHTML = '';
  if (!beh) {
    panel.innerHTML = '<div class="empty-state">Nenhum dado de comportamento.</div>';
    return;
  }

  Object.entries(eventLabels).forEach(([key, label]) => {
    const count = beh.events?.[key] || 0;
    const colorClass = count === 0 ? 'zero' : count < 3 ? 'low' : 'high';
    const item = document.createElement('div');
    item.className = 'behavior-item';
    item.innerHTML = `
      <div class="behavior-event-name">${label}</div>
      <div class="behavior-event-count ${colorClass}">${count}</div>
    `;
    panel.appendChild(item);
  });
}

function buildReviewBlock(pergunta, index, resposta, linguagem) {
  const div = document.createElement('div');
  div.className = 'review-answer-block';
  const semResposta = !resposta || !resposta.codigo?.trim();

  div.innerHTML = `
    <div class="review-answer-header">
      <span class="question-number">Questão ${index + 1}</span>
      <span class="question-title">${escapeHtml(pergunta.titulo)}</span>
    </div>
    ${pergunta.descricao ? `<pre class="question-description">${escapeHtml(pergunta.descricao)}</pre>` : ''}
    ${semResposta
      ? '<div class="review-answer-empty">⚠ Nenhuma resposta enviada nesta questão.</div>'
      : `
        <div class="editor-wrap">
          <div class="editor-toolbar">
            <span class="editor-lang-tag">● ${linguagem.toUpperCase()} — somente leitura</span>
            <button class="btn-run" id="rev-run-${pergunta.id}">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
              Executar
            </button>
          </div>
          <div class="monaco-container" id="rev-editor-${pergunta.id}"></div>
          <div class="terminal-wrap">
            <div class="terminal-header">
              <span class="terminal-label">Terminal</span>
            </div>
            <div class="terminal-inputs">
              <label>Entradas (uma por linha)</label>
              <textarea id="rev-input-${pergunta.id}" placeholder="ex: 10&#10;20">${escapeHtml(resposta?.entradas || '')}</textarea>
            </div>
            <div class="terminal-output" id="rev-output-${pergunta.id}">
              <span class="out-info">Execute para ver a saída.</span>
            </div>
          </div>
        </div>
      `
    }
  `;

  if (!semResposta) {
    // Double rAF garante que o DOM está pintado antes de inicializar o Monaco
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const theme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'vs-dark' : 'vs';
        const editor = monaco.editor.create(
          document.getElementById(`rev-editor-${pergunta.id}`),
          {
            value: resposta.codigo,
            language: linguagem === 'c' ? 'c' : linguagem,
            theme,
            fontSize: 13,
            fontFamily: "'JetBrains Mono', monospace",
            minimap: { enabled: false },
            readOnly: true,
            scrollBeyondLastLine: false,
            automaticLayout: true,
          }
        );
        state.reviewEditors[pergunta.id] = editor;

        div.querySelector(`#rev-run-${pergunta.id}`).addEventListener('click', () => {
          runReviewCode(pergunta.id, linguagem);
        });
      });
    });
  }

  return div;
}

async function runReviewCode(perguntaId, linguagem) {
  const editor = state.reviewEditors[perguntaId];
  if (!editor) return;

  const codigo = editor.getValue();
  const entradasRaw = document.getElementById(`rev-input-${perguntaId}`).value;
  const entradas = entradasRaw.split('\n').map(s => s.trim()).filter(Boolean);
  const outputEl = document.getElementById(`rev-output-${perguntaId}`);
  const btnRun = document.getElementById(`rev-run-${perguntaId}`);

  btnRun.disabled = true;
  outputEl.innerHTML = '<span class="out-info">Compilando e executando...</span>';

  try {
    const result = await apiFetch('/compiler/run', {
      method: 'POST',
      body: { codigo, entradas, linguagem },
    });

    if (!result.sucesso) {
      if (result.tipo === 'timeout') {
        outputEl.innerHTML = `<span class="out-timeout">⚠ ${escapeHtml(result.saida)}</span>`;
      } else {
        outputEl.innerHTML = `<span class="out-error">Erro de compilação:\n${escapeHtml(result.saida)}</span>`;
      }
    } else {
      outputEl.innerHTML = `<span class="out-success">${escapeHtml(result.saida)}</span>`;
      if (result.erros) {
        outputEl.innerHTML += `\n<span class="out-error">${escapeHtml(result.erros)}</span>`;
      }
    }
  } catch (err) {
    outputEl.innerHTML = `<span class="out-error">Erro: ${escapeHtml(err.message)}</span>`;
  } finally {
    btnRun.disabled = false;
  }
}

// ─── Helpers ──────────────────────────────────────────────────
function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ─── Init ─────────────────────────────────────────────────────
initTheme();

if (restoreSession()) {
  enterApp();
} else {
  showScreen('screen-auth');
}