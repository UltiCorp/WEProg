/* ═══════════════════════════════════════════════════════════════
   WEBPROG — STUDENT.JS
   Lógica completa da interface do aluno
═══════════════════════════════════════════════════════════════ */

// ─── Estado global ────────────────────────────────────────────
const state = {
  token: null,
  examId: null,
  examData: null,
  sessionId: null,
  nome: null,
  turma: null,
  timerInterval: null,
  tempoRestante: null,  // em segundos
  editors: {},          // { perguntaId: monacoInstance }
  examStarted: false,
};

// ─── Utilitários ──────────────────────────────────────────────
const API = '/api';

async function apiFetch(path, options = {}) {
  const res = await fetch(API + path, {
    headers: { 'Content-Type': 'application/json', ...options.headers },
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Erro desconhecido');
  return data;
}

function generateSessionId() {
  return 'sess_' + Date.now() + '_' + Math.random().toString(36).slice(2, 9);
}

function showScreen(id) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
}

function showError(elementId, msg) {
  const el = document.getElementById(elementId);
  el.textContent = msg;
  el.classList.remove('hidden');
}

function hideError(elementId) {
  document.getElementById(elementId).classList.add('hidden');
}

function setLoading(btn, loading) {
  btn.disabled = loading;
  const span = btn.querySelector('span');
  if (span) span.textContent = loading ? 'Aguarde...' : btn.dataset.label || span.textContent;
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

document.getElementById('theme-toggle').addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme');
  setTheme(current === 'dark' ? 'light' : 'dark');
});

// ─── Navegação ────────────────────────────────────────────────
document.getElementById('btn-join').addEventListener('click', () => {
  showScreen('screen-token');
  document.getElementById('input-token').focus();
});

document.getElementById('back-from-token').addEventListener('click', () => {
  showScreen('screen-home');
});

document.getElementById('back-from-identify').addEventListener('click', () => {
  showScreen('screen-token');
});

// ─── Validar token ────────────────────────────────────────────
document.getElementById('input-token').addEventListener('input', function () {
  this.value = this.value.toUpperCase().replace(/[^A-Z0-9]/g, '');
});

document.getElementById('btn-validate-token').addEventListener('click', validateToken);
document.getElementById('input-token').addEventListener('keydown', e => {
  if (e.key === 'Enter') validateToken();
});

async function validateToken() {
  hideError('token-error');
  const token = document.getElementById('input-token').value.trim();

  if (token.length < 4) {
    showError('token-error', 'Token inválido. Verifique e tente novamente.');
    return;
  }

  const btn = document.getElementById('btn-validate-token');
  setLoading(btn, true);

  try {
    const data = await apiFetch('/exams/join', {
      method: 'POST',
      body: { token },
    });

    state.token = token;
    state.examId = data.examId;
    state.examData = data;

    document.getElementById('exam-title-display').textContent = `Prova: ${data.titulo}`;
    showScreen('screen-identify');
    document.getElementById('input-nome').focus();
  } catch (err) {
    showError('token-error', err.message);
  } finally {
    setLoading(btn, false);
  }
}

// ─── Iniciar prova ────────────────────────────────────────────
document.getElementById('btn-start-exam').addEventListener('click', startExam);

async function startExam() {
  hideError('identify-error');
  const nome = document.getElementById('input-nome').value.trim();
  const turma = document.getElementById('input-turma').value.trim();

  if (!nome || !turma) {
    showError('identify-error', 'Preencha seu nome completo e turma.');
    return;
  }

  state.nome = nome;
  state.turma = turma;
  state.sessionId = generateSessionId();
  state.examStarted = true;

  // Busca questões completas
  try {
    const examFull = await apiFetch(`/exams/${state.examId}/questions?token=${state.token}`);
    state.examData = { ...state.examData, ...examFull };
  } catch {
    // Se não houver rota separada de questões ainda, usa o que temos
  }

  renderExam();
  showScreen('screen-exam');
  initSecurity();
  if (state.examData.tempo) initTimer(state.examData.tempo * 60);
}

// ─── Render das questões ──────────────────────────────────────
function renderExam() {
  const header_nome = document.getElementById('header-nome');
  const header_titulo = document.getElementById('header-titulo');
  header_nome.textContent = state.nome;
  header_titulo.textContent = state.examData.titulo || 'Prova';

  const container = document.getElementById('exam-questions-container');
  container.innerHTML = '';

  const perguntas = state.examData.perguntas || [];

  // Monaco precisa estar carregado
  require.config({ paths: { vs: 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.45.0/min/vs' } });
  require(['vs/editor/editor.main'], () => {
    perguntas.forEach((p, i) => {
      const block = createQuestionBlock(p, i);
      container.appendChild(block);

      // Inicializa editor Monaco
      const editorEl = document.getElementById(`editor-${p.id}`);
      const theme = document.documentElement.getAttribute('data-theme') === 'dark'
        ? 'vs-dark' : 'vs';

      const editor = monaco.editor.create(editorEl, {
        value: `#include <stdio.h>\n\nint main() {\n    \n    return 0;\n}\n`,
        language: 'c',
        theme,
        fontSize: 14,
        fontFamily: "'JetBrains Mono', monospace",
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        lineNumbers: 'on',
        roundedSelection: true,
        automaticLayout: true,
        tabSize: 4,
      });

      state.editors[p.id] = editor;
    });

    // Sincroniza tema do editor com toggle
    const observer = new MutationObserver(() => {
      const t = document.documentElement.getAttribute('data-theme') === 'dark' ? 'vs-dark' : 'vs';
      monaco.editor.setTheme(t);
    });
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  });
}

function createQuestionBlock(pergunta, index) {
  const div = document.createElement('div');
  div.className = 'question-block';
  div.style.animationDelay = `${index * 0.08}s`;

  div.innerHTML = `
    <div class="question-header">
      <span class="question-number">Questão ${index + 1}</span>
      <span class="question-title">${escapeHtml(pergunta.titulo)}</span>
    </div>
    ${pergunta.descricao ? `<pre class="question-description">${escapeHtml(pergunta.descricao)}</pre>` : ''}
    <div class="editor-wrap">
      <div class="editor-toolbar">
        <span class="editor-lang-tag">● linguagem C</span>
        <button class="btn-run" data-pergunta-id="${pergunta.id}" id="run-${pergunta.id}">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
          Executar
        </button>
      </div>
      <div class="monaco-container" id="editor-${pergunta.id}"></div>
      <div class="terminal-wrap">
        <div class="terminal-header">
          <span class="terminal-label">Terminal</span>
        </div>
        <div class="terminal-inputs">
          <label>Entradas (uma por linha)</label>
          <textarea id="input-${pergunta.id}" placeholder="ex: 10&#10;20&#10;hello"></textarea>
        </div>
        <div class="terminal-output" id="output-${pergunta.id}">
          <span class="out-info">Execute o código para ver a saída.</span>
        </div>
      </div>
    </div>
  `;

  // Botão executar
  div.querySelector(`#run-${pergunta.id}`).addEventListener('click', () => {
    runCode(pergunta.id);
  });

  return div;
}

// ─── Executar código ──────────────────────────────────────────
async function runCode(perguntaId) {
  const editor = state.editors[perguntaId];
  if (!editor) return;

  const codigo = editor.getValue();
  const entradasRaw = document.getElementById(`input-${perguntaId}`).value;
  const entradas = entradasRaw.split('\n').map(s => s.trim()).filter(Boolean);
  const outputEl = document.getElementById(`output-${perguntaId}`);
  const btnRun = document.getElementById(`run-${perguntaId}`);

  btnRun.disabled = true;
  outputEl.innerHTML = '<span class="out-info">Compilando e executando...</span>';

  try {
    const result = await apiFetch('/compiler/run', {
      method: 'POST',
      body: { codigo, entradas, linguagem: 'c' },
    });

    if (!result.sucesso) {
      if (result.tipo === 'timeout') {
        outputEl.innerHTML = `<span class="out-timeout">⚠ ${escapeHtml(result.saida)}</span>`;
      } else {
        outputEl.innerHTML = `<span class="out-error">Erro de compilação:\n${escapeHtml(result.saida)}</span>`;
      }
    } else {
      let html = `<span class="out-success">${escapeHtml(result.saida)}</span>`;
      if (result.erros) html += `\n<span class="out-error">${escapeHtml(result.erros)}</span>`;
      outputEl.innerHTML = html;
    }
  } catch (err) {
    outputEl.innerHTML = `<span class="out-error">Erro ao executar: ${escapeHtml(err.message)}</span>`;
  } finally {
    btnRun.disabled = false;
  }
}

// ─── Timer ────────────────────────────────────────────────────
function initTimer(segundos) {
  state.tempoRestante = segundos;
  const wrap = document.getElementById('timer-wrap');
  const display = document.getElementById('timer-display');
  wrap.classList.remove('hidden');

  state.timerInterval = setInterval(() => {
    state.tempoRestante--;
    const m = Math.floor(state.tempoRestante / 60).toString().padStart(2, '0');
    const s = (state.tempoRestante % 60).toString().padStart(2, '0');
    display.textContent = `${m}:${s}`;

    if (state.tempoRestante <= 300) display.classList.add('urgent');

    if (state.tempoRestante <= 0) {
      clearInterval(state.timerInterval);
      submitExam(true); // forçado por tempo
    }
  }, 1000);
}

// ─── Envio da prova ───────────────────────────────────────────
document.getElementById('btn-submit-exam').addEventListener('click', () => {
  const respostas = getRespostas();
  const vazias = respostas.filter(r => !r.codigo.trim() || r.codigo.trim() === getDefaultCode());

  if (vazias.length > 0) {
    showModal(
      'Questões em branco',
      `${vazias.length} questão(ões) está(ão) sem resposta. Deseja enviar assim mesmo?`,
      () => submitExam(false)
    );
  } else {
    submitExam(false);
  }
});

function getDefaultCode() {
  return `#include <stdio.h>\n\nint main() {\n    \n    return 0;\n}\n`;
}

function getRespostas() {
  return Object.entries(state.editors).map(([perguntaId, editor]) => ({
    perguntaId,
    codigo: editor.getValue(),
    entradas: document.getElementById(`input-${perguntaId}`)?.value || '',
  }));
}

async function submitExam(forcado = false) {
  closeModal();
  if (state.timerInterval) clearInterval(state.timerInterval);

  try {
    await apiFetch('/submissions', {
      method: 'POST',
      body: {
        examId: state.examId,
        sessionId: state.sessionId,
        nome: state.nome,
        turma: state.turma,
        respostas: getRespostas(),
        forçado: forcado,
      },
    });

    document.getElementById('confirm-aluno').textContent =
      `${state.nome} · ${state.turma}`;
    showScreen('screen-confirm');
    removeSecurity();
  } catch (err) {
    alert('Erro ao enviar a prova: ' + err.message);
  }
}

// ─── Modal ────────────────────────────────────────────────────
let modalCallback = null;

function showModal(title, body, onConfirm) {
  document.getElementById('modal-title').textContent = title;
  document.getElementById('modal-body').textContent = body;
  document.getElementById('modal-overlay').classList.remove('hidden');
  modalCallback = onConfirm;
}

function closeModal() {
  document.getElementById('modal-overlay').classList.add('hidden');
  modalCallback = null;
}

document.getElementById('modal-cancel').addEventListener('click', closeModal);
document.getElementById('modal-confirm').addEventListener('click', () => {
  if (modalCallback) modalCallback();
  closeModal();
});

// ─── Segurança ────────────────────────────────────────────────
let behaviorInterval = null;
const pendingEvents = {};

function logBehavior(evento) {
  if (!state.sessionId || !state.examStarted) return;
  pendingEvents[evento] = (pendingEvents[evento] || 0) + 1;
}

function flushBehavior() {
  if (!state.sessionId) return;
  for (const [evento, count] of Object.entries(pendingEvents)) {
    for (let i = 0; i < count; i++) {
      fetch('/api/behavior/log', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sessionId: state.sessionId, evento }),
      }).catch(() => {});
    }
    delete pendingEvents[evento];
  }
}

function initSecurity() {
  // Flush a cada 10s pra não fazer uma requisição por evento
  behaviorInterval = setInterval(flushBehavior, 10000);

  document.addEventListener('keydown', handleKeydown);
  document.addEventListener('contextmenu', handleRightClick);
  document.addEventListener('visibilitychange', handleVisibility);
  window.addEventListener('blur', handleBlur);

  // Idle: 3 min sem atividade
  let idleTimer;
  const resetIdle = () => {
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => logBehavior('idle'), 3 * 60 * 1000);
  };
  ['mousemove', 'keydown', 'click'].forEach(e => document.addEventListener(e, resetIdle));
  resetIdle();
}

function removeSecurity() {
  clearInterval(behaviorInterval);
  flushBehavior();
  document.removeEventListener('keydown', handleKeydown);
  document.removeEventListener('contextmenu', handleRightClick);
  document.removeEventListener('visibilitychange', handleVisibility);
  window.removeEventListener('blur', handleBlur);
}

function handleKeydown(e) {
  // Bloqueia F12, DevTools
  if (e.key === 'F12') { e.preventDefault(); logBehavior('devtools_attempt'); return; }

  // Ctrl/Cmd combos
  if (e.ctrlKey || e.metaKey) {
    switch (e.key.toLowerCase()) {
      case 'u': e.preventDefault(); logBehavior('devtools_attempt'); break;
      case 'shift':
        if (e.shiftKey && e.key === 'I') { e.preventDefault(); logBehavior('devtools_attempt'); }
        break;
      case 'i': if (e.shiftKey) { e.preventDefault(); logBehavior('devtools_attempt'); } break;
      case 'j': if (e.shiftKey) { e.preventDefault(); logBehavior('devtools_attempt'); } break;
      case 's': e.preventDefault(); break; // bloqueia Ctrl+S (sem logar, só evita)
      // Ctrl+C e Ctrl+V são permitidos DENTRO do editor Monaco
      // Bloqueamos fora dele
    }
  }
}

function handleRightClick(e) {
  e.preventDefault();
  logBehavior('right_click');
}

function handleVisibility() {
  if (document.hidden) logBehavior('tab_switch');
}

function handleBlur() {
  logBehavior('focus_lost');
}

// Intercepta copy/paste fora do editor
document.addEventListener('copy', (e) => {
  if (!isInsideEditor(e.target)) {
    e.preventDefault();
    logBehavior('copy_attempt');
  }
});

document.addEventListener('paste', (e) => {
  if (!isInsideEditor(e.target)) {
    e.preventDefault();
    logBehavior('paste_attempt');
  }
});

function isInsideEditor(el) {
  return el?.closest?.('.monaco-container') !== null;
}

// ─── Helpers ──────────────────────────────────────────────────
function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ─── Init ─────────────────────────────────────────────────────
initTheme();