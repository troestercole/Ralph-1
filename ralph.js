#!/usr/bin/env node
// Ralph loop with live, human-readable output.
//
// Usage:
//   node ralph.js [iterations]          run the loop (default 10 iterations)
//   node ralph.js --replay <file>       pretty-print a saved stream-json log (no claude call)
//
// Runs `claude -p "<PROMPT.md>" --output-format stream-json --verbose` and renders
// each JSON message as it arrives. Stops early when the result contains
// <promise>COMPLETE</promise>.

const { spawn } = require('node:child_process');
const fs = require('node:fs');
const readline = require('node:readline');

const COMPLETE_MARKER = '<promise>COMPLETE</promise>';
const MAX_RESULT_LINES = 8;
const MAX_LINE_WIDTH = 200;

// ---------- colors ----------
const useColor = process.stdout.isTTY && !process.env.NO_COLOR;
const ansi = (code) => (s) => (useColor ? `\x1b[${code}m${s}\x1b[0m` : String(s));
const c = {
  dim: ansi('2'),
  bold: ansi('1'),
  red: ansi('31'),
  green: ansi('32'),
  yellow: ansi('33'),
  blue: ansi('34'),
  magenta: ansi('35'),
  cyan: ansi('36'),
};

// ---------- helpers ----------
const truncate = (s, n = MAX_LINE_WIDTH) => {
  s = String(s ?? '');
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
};

const oneLine = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();

function indentFor(msg) {
  // Messages from subagents carry the parent's tool_use_id.
  return msg.parent_tool_use_id ? c.dim('  │ ') : '';
}

function print(prefix, text) {
  for (const line of String(text).split('\n')) console.log(prefix + line);
}

function summarizeToolInput(name, input = {}) {
  switch (name) {
    case 'Bash':
      return oneLine(input.command);
    case 'Read':
    case 'Write':
    case 'Edit':
    case 'NotebookEdit':
      return input.file_path || input.notebook_path || '';
    case 'Glob':
    case 'Grep':
      return input.path ? `${input.pattern} in ${input.path}` : input.pattern;
    case 'WebFetch':
      return input.url;
    case 'WebSearch':
      return input.query;
    case 'Task':
    case 'Agent':
      return `${input.subagent_type ? input.subagent_type + ': ' : ''}${input.description || ''}`;
    case 'Skill':
      return input.skill;
    case 'TodoWrite':
      return `${(input.todos || []).length} todos`;
    default: {
      const json = JSON.stringify(input);
      return json === '{}' ? '' : json;
    }
  }
}

function toolResultText(content) {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((b) => (b.type === 'text' ? b.text : b.type === 'image' ? '[image]' : `[${b.type}]`))
      .join('\n');
  }
  return content == null ? '' : JSON.stringify(content);
}

function formatDuration(ms) {
  if (ms == null) return '?';
  const s = ms / 1000;
  return s < 60 ? `${s.toFixed(1)}s` : `${Math.floor(s / 60)}m ${Math.round(s % 60)}s`;
}

// ---------- renderer ----------
// Returns the final result text (if a result message was seen) so the loop can
// check for the completion marker.
function createRenderer() {
  const state = { resultText: null, assistantText: '' };

  function renderAssistant(msg) {
    const pre = indentFor(msg);
    for (const block of msg.message?.content || []) {
      if (block.type === 'text' && block.text) {
        if (!msg.parent_tool_use_id) state.assistantText += block.text + '\n';
        print(pre, msg.parent_tool_use_id ? c.dim(block.text) : block.text);
        console.log(pre);
      } else if (block.type === 'thinking') {
        if (block.thinking) print(pre + c.dim('✻ '), c.dim(block.thinking));
        else console.log(pre + c.dim('✻ thinking…'));
      } else if (block.type === 'tool_use') {
        const summary = truncate(summarizeToolInput(block.name, block.input));
        console.log(`${pre}${c.cyan('⏺')} ${c.bold(block.name)}${summary ? c.dim('(') + summary + c.dim(')') : ''}`);
        if (block.name === 'TodoWrite') {
          for (const t of block.input?.todos || []) {
            const mark = t.status === 'completed' ? c.green('☒') : t.status === 'in_progress' ? c.yellow('◐') : '☐';
            console.log(`${pre}    ${mark} ${t.content}`);
          }
        }
      }
    }
  }

  function renderUser(msg) {
    const pre = indentFor(msg);
    const content = msg.message?.content;
    if (!Array.isArray(content)) return;
    for (const block of content) {
      if (block.type !== 'tool_result') continue; // subagent prompts are shown via task_started
      const text = toolResultText(block.content).trimEnd();
      const lines = text ? text.split('\n') : ['(no output)'];
      const shown = lines.slice(0, MAX_RESULT_LINES).map((l) => truncate(l));
      const color = block.is_error ? c.red : c.dim;
      shown.forEach((l, i) => console.log(`${pre}  ${i === 0 ? '⎿' : ' '}  ${color(l)}`));
      if (lines.length > MAX_RESULT_LINES) {
        console.log(`${pre}     ${c.dim(`… +${lines.length - MAX_RESULT_LINES} lines`)}`);
      }
    }
  }

  function renderSystem(msg) {
    switch (msg.subtype) {
      case 'init':
        console.log(c.dim(`session ${msg.session_id} · ${msg.model} · ${msg.permissionMode} · ${msg.cwd}`));
        console.log();
        break;
      case 'task_started':
        console.log(`${c.magenta('▶ Agent started')} ${c.bold(msg.description || '')} ${c.dim(`(${msg.subagent_type || msg.task_type})`)}`);
        break;
      case 'task_notification': {
        const ok = msg.status === 'completed';
        const u = msg.usage || {};
        console.log(
          `${ok ? c.magenta('■ Agent finished') : c.red(`■ Agent ${msg.status}`)} ` +
            c.dim(`${u.tool_uses ?? 0} tool uses · ${u.total_tokens ?? '?'} tokens · ${formatDuration(u.duration_ms)}`),
        );
        break;
      }
      case 'permission_denied':
        console.log(`${indentFor(msg)}${c.yellow('⚠ Permission denied:')} ${msg.tool_name} ${c.dim(msg.message || '')}`);
        break;
      case 'thinking_tokens':
      case 'task_progress':
      case 'task_updated':
        break; // too noisy to show
      default:
        console.log(c.dim(`[system:${msg.subtype}]`));
    }
  }

  function renderResult(msg) {
    state.resultText = msg.result ?? '';
    const status = msg.is_error ? c.red(`✖ ${msg.subtype}`) : c.green('✔ done');
    const cost = msg.total_cost_usd != null ? `$${msg.total_cost_usd.toFixed(4)}` : '?';
    console.log(`${status} ${c.dim(`· ${msg.num_turns} turns · ${formatDuration(msg.duration_ms)} · ${cost}`)}`);
  }

  function handle(line) {
    if (!line.trim()) return;
    let msg;
    try {
      msg = JSON.parse(line);
    } catch {
      console.log(c.dim(line)); // not JSON — pass it through
      return;
    }
    switch (msg.type) {
      case 'system':
        return renderSystem(msg);
      case 'assistant':
        return renderAssistant(msg);
      case 'user':
        return renderUser(msg);
      case 'result':
        return renderResult(msg);
      case 'rate_limit_event':
        if (msg.rate_limit_info?.status !== 'allowed') {
          console.log(c.yellow(`⚠ Rate limit: ${msg.rate_limit_info?.status} (${msg.rate_limit_info?.rateLimitType})`));
        }
        return;
      default:
        console.log(c.dim(`[${msg.type}${msg.subtype ? ':' + msg.subtype : ''}]`));
    }
  }

  return { handle, finalText: () => state.resultText ?? state.assistantText };
}

// ---------- running ----------
function streamLines(input, onLine) {
  const rl = readline.createInterface({ input, crlfDelay: Infinity });
  rl.on('line', onLine);
  return new Promise((resolve) => rl.on('close', resolve));
}

let child = null;
process.on('SIGINT', () => {
  if (child) child.kill('SIGINT');
  console.log(c.yellow('\nInterrupted.'));
  process.exit(130);
});

async function runIteration(prompt) {
  const renderer = createRenderer();
  child = spawn('claude', ['-p', prompt, '--output-format', 'stream-json', '--verbose'], {
    stdio: ['ignore', 'pipe', 'inherit'],
  });
  const exited = new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', (code) => resolve(code));
  });
  await streamLines(child.stdout, renderer.handle);
  const code = await exited;
  child = null;
  return { code, text: renderer.finalText() };
}

async function main() {
  const args = process.argv.slice(2);

  if (args[0] === '--replay') {
    const renderer = createRenderer();
    await streamLines(fs.createReadStream(args[1]), renderer.handle);
    return;
  }

  const iterations = parseInt(args[0] ?? '10', 10);
  if (!Number.isInteger(iterations) || iterations < 1) {
    console.error('Usage: node ralph.js [iterations]');
    process.exit(1);
  }

  for (let i = 1; i <= iterations; i++) {
    console.log(c.bold(c.blue(`\n━━━ Iteration ${i} of ${iterations} ━━━`)));
    const prompt = fs.readFileSync('PROMPT.md', 'utf8');
    const { code, text } = await runIteration(prompt);

    if (code !== 0) {
      console.error(c.red(`claude exited with code ${code}`));
      process.exit(code ?? 1);
    }
    if (text.includes(COMPLETE_MARKER)) {
      console.log(c.green(`\nAll tasks complete after ${i} iterations.`));
      return;
    }
  }
  console.log(c.yellow(`\nReached max iterations (${iterations}).`));
}

main().catch((err) => {
  console.error(c.red(err.stack || err));
  process.exit(1);
});
