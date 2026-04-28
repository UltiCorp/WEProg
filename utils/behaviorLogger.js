const { query } = require('./db');

const VALID_EVENTS = [
  'copy_attempt',
  'paste_attempt',
  'devtools_attempt',
  'tab_switch',
  'right_click',
  'focus_lost',
  'idle',
];

async function logEvent(sessionId, eventType) {
  if (!VALID_EVENTS.includes(eventType)) return;

  const now = Date.now();

  // Upsert — cria se não existe, incrementa se existe
  await query(`
    INSERT INTO behavior (session_id, ${eventType}, last_activity, created_at)
    VALUES ($1, 1, $2, $2)
    ON CONFLICT (session_id)
    DO UPDATE SET
      ${eventType} = behavior.${eventType} + 1,
      last_activity = $2
  `, [sessionId, now]);
}

async function getBySession(sessionId) {
  const res = await query(
    'SELECT * FROM behavior WHERE session_id = $1',
    [sessionId]
  );
  return res.rows[0] || null;
}

function suspicionScore(beh) {
  if (!beh) return 0;
  return (
    (beh.copy_attempt || 0) * 3 +
    (beh.paste_attempt || 0) * 3 +
    (beh.devtools_attempt || 0) * 5 +
    (beh.tab_switch || 0) * 4 +
    (beh.right_click || 0) * 1 +
    (beh.focus_lost || 0) * 2 +
    (beh.idle || 0) * 1
  );
}

module.exports = { logEvent, getBySession, suspicionScore, VALID_EVENTS };