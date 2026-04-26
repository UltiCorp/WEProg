const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const { generateId } = require('../utils/tokenGenerator');

const TIMEOUT_MS = 5000; // 5s máximo de execução
const TEMP_DIR = path.join(__dirname, '..', 'temp');

exports.run = async (req, res) => {
  const { codigo, entradas, linguagem } = req.body;

  if (!codigo) return res.status(400).json({ error: 'Código obrigatório' });
  if (linguagem !== 'c') return res.status(400).json({ error: 'Linguagem não suportada' });

  const id = generateId();
  const srcFile = path.join(TEMP_DIR, `${id}.c`);
  const binFile = path.join(TEMP_DIR, id);

  try {
    fs.writeFileSync(srcFile, codigo);

    // ─── Compilação ────────────────────────────────────────────────────────────
    const compileError = await new Promise((resolve) => {
      const gcc = spawn('gcc', [srcFile, '-o', binFile, '-Wall', '-lm']);
      let stderr = '';
      gcc.stderr.on('data', (d) => (stderr += d.toString()));
      gcc.on('close', (code) => resolve(code !== 0 ? stderr : null));
    });

    if (compileError) {
      return res.json({ sucesso: false, tipo: 'compile_error', saida: compileError });
    }

    // ─── Execução ──────────────────────────────────────────────────────────────
    const inputStr = Array.isArray(entradas)
      ? entradas.join('\n') + '\n'
      : (entradas || '');

    const { stdout, stderr, timedOut } = await new Promise((resolve) => {
      const proc = spawn(binFile, [], { timeout: TIMEOUT_MS });
      let stdout = '';
      let stderr = '';

      proc.stdout.on('data', (d) => (stdout += d.toString()));
      proc.stderr.on('data', (d) => (stderr += d.toString()));

      const timer = setTimeout(() => {
        proc.kill('SIGKILL');
        resolve({ stdout, stderr, timedOut: true });
      }, TIMEOUT_MS);

      proc.on('close', () => {
        clearTimeout(timer);
        resolve({ stdout, stderr, timedOut: false });
      });

      if (inputStr) {
        proc.stdin.write(inputStr);
        proc.stdin.end();
      }
    });

    if (timedOut) {
      return res.json({ sucesso: false, tipo: 'timeout', saida: 'Tempo limite excedido (5s)' });
    }

    res.json({
      sucesso: true,
      saida: stdout || '(sem saída)',
      erros: stderr || null,
    });

  } catch (err) {
    res.status(500).json({ error: 'Erro ao compilar/executar' });
  } finally {
    // Limpa arquivos temporários
    try { fs.unlinkSync(srcFile); } catch {}
    try { fs.unlinkSync(binFile); } catch {}
  }
};