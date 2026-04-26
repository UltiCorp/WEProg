const db = require('./db');
const { generateId } = require('./tokenGenerator');

// Eventos que o frontend do aluno envia
const VALID_EVENTS = [
  'copy_attempt',       // Ctrl+C
  'paste_attempt',      // Ctrl+V
  'devtools_attempt',   // F12, Ctrl+Shift+I, Ctrl+U
  'tab_switch',         // visibilitychange
  'right_click',        // contextmenu
  'idle',               // parado por muito tempo
  'focus_lost',         // janela perdeu foco
];

function logEvent(sessionId, eventType) {
  if (!VALID_EVENTS.includes(eventType)) return;

  const all = db.readAll('behavior');
  const existing = all.find((b) => b.sessionId === sessionId);

  if (existing) {
    if (!existing.events[eventType]) existing.events[eventType] = 0;
    existing.events[eventType]++;
    existing.lastActivity = Date.now();
    db.writeAll('behavior', all);
  } else {
    db.insert('behavior', {
      id: generateId(),
      sessionId,
      events: { [eventType]: 1 },
      lastActivity: Date.now(),
      createdAt: Date.now(),
    });
  }
}

function getBySession(sessionId) {
  const all = db.readAll('behavior');
  return all.find((b) => b.sessionId === sessionId) || null;
}

// Calcula score de suspeita (0 = tranquilo, quanto maior mais suspeito)
function suspicionScore(behaviorEntry) {
  if (!behaviorEntry) return 0;
  const e = behaviorEntry.events;
  const score =
    (e.copy_attempt || 0) * 3 +
    (e.paste_attempt || 0) * 3 +
    (e.devtools_attempt || 0) * 5 +
    (e.tab_switch || 0) * 4 +
    (e.right_click || 0) * 1 +
    (e.focus_lost || 0) * 2 +
    (e.idle || 0) * 1;
  return score;
}

module.exports = { logEvent, getBySession, suspicionScore, VALID_EVENTS };