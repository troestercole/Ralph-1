#!/usr/bin/env node

const { spawn } = require('child_process');
const { readFileSync, readdirSync, existsSync, writeFileSync } = require('fs');
const { resolve, join, relative } = require('path');
const readline = require('readline');

const ITERATIONS = parseInt(process.argv[2] || '10', 10);
const PRD_DIR = resolve(__dirname, 'prd/backlog');

// ANSI colors
const dim = (s) => `\x1b[2m${s}\x1b[0m`;
const bold = (s) => `\x1b[1m${s}\x1b[0m`;
const cyan = (s) => `\x1b[36m${s}\x1b[0m`;
const green = (s) => `\x1b[32m${s}\x1b[0m`;
const yellow = (s) => `\x1b[33m${s}\x1b[0m`;
const magenta = (s) => `\x1b[35m${s}\x1b[0m`;
const red = (s) => `\x1b[31m${s}\x1b[0m`;
const blue = (s) => `\x1b[34m${s}\x1b[0m`;

function discoverProjects() {
  if (!existsSync(PRD_DIR)) return [];
  return readdirSync(PRD_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .filter((d) => existsSync(join(PRD_DIR, d.name, 'project.md')))
    .map((d) => ({
      name: d.name,
      dir: join(PRD_DIR, d.name),
      projectFile: join(PRD_DIR, d.name, 'project.md'),
      progressFile: join(PRD_DIR, d.name, 'progress.md'),
    }));
}

function selectProject(projects) {
  return new Promise((res) => {
    let selected = 0;

    function render() {
      // Move cursor up to overwrite previous render (except first time)
      if (render.drawn) {
        process.stdout.write(`\x1b[${projects.length}A`);
      }
      for (let i = 0; i < projects.length; i++) {
        const marker = i === selected ? cyan('❯') : ' ';
        const label =
          i === selected ? bold(projects[i].name) : dim(projects[i].name);
        process.stdout.write(`\x1b[2K  ${marker} ${label}\n`);
      }
      render.drawn = true;
    }

    console.log(bold('\nSelect a project:\n'));
    render();

    process.stdin.setRawMode(true);
    process.stdin.resume();

    process.stdin.on('data', (key) => {
      // Ctrl-C
      if (key[0] === 3) {
        process.stdin.setRawMode(false);
        console.log();
        process.exit(0);
      }

      // Enter
      if (key[0] === 13) {
        process.stdin.setRawMode(false);
        process.stdin.pause();
        process.stdin.removeAllListeners('data');
        console.log();
        res(projects[selected]);
        return;
      }

      // Arrow keys: escape sequences \x1b[A (up) and \x1b[B (down)
      if (key[0] === 27 && key[1] === 91) {
        if (key[2] === 65)
          selected = (selected - 1 + projects.length) % projects.length; // up
        if (key[2] === 66) selected = (selected + 1) % projects.length; // down
        render();
      }

      // j/k vim-style
      if (key[0] === 107) {
        selected = (selected - 1 + projects.length) % projects.length;
        render();
      } // k
      if (key[0] === 106) {
        selected = (selected + 1) % projects.length;
        render();
      } // j
    });
  });
}

function ensureProgressFile(project) {
  if (!existsSync(project.progressFile)) {
    writeFileSync(project.progressFile, '', 'utf-8');
  }
}

function buildPrompt(project) {
  const projectRel = relative(__dirname, project.projectFile);
  const progressRel = relative(__dirname, project.progressFile);

  return [
    '# Agent instructions',
    '',
    `- Find the highest-priority task in @${projectRel} and implement it.`,
    `- Append your progress to @${progressRel} and check off the completed task in @${projectRel}.`,
    '- Commit and push your changes.',
    '',
    '# Guidelines',
    '',
    '- Only work on a single task.',
    '- If every task in the Project is checked off, output <promise>COMPLETE</promise> on a line by itself. Never write that tag anywhere else, not even when quoting it.',
  ].join('\n');
}

// The signal only counts on a line of its own, so an agent that quotes it
// (e.g. "added a check for the <promise>COMPLETE</promise> signal") doesn't end the run.
function hasCompleteSignal(text) {
  return text
    .split('\n')
    .some((line) => line.trim() === '<promise>COMPLETE</promise>');
}

// project.md is the source of truth: count tasks still marked "- [ ]".
function countOpenTasks(project) {
  const md = readFileSync(project.projectFile, 'utf-8');
  return (md.match(/^\s*[-*] \[ \]/gm) || []).length;
}

function runIteration(iteration, prompt) {
  return new Promise((resolve, reject) => {
    const child = spawn(
      'claude',
      ['-p', '--output-format', 'stream-json', '--verbose', prompt],
      {
        env: { ...process.env, CLAUDECODE: undefined },
        stdio: ['ignore', 'pipe', 'pipe'],
      },
    );

    let finalResult = null;
    let buffer = '';

    child.stdout.on('data', (chunk) => {
      buffer += chunk.toString();
      const lines = buffer.split('\n');
      buffer = lines.pop(); // keep incomplete line in buffer

      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const msg = JSON.parse(line);
          handleMessage(msg);
          if (msg.type === 'result') {
            finalResult = msg;
          }
        } catch {
          // not valid JSON, skip
        }
      }
    });

    child.stderr.on('data', (chunk) => {
      process.stderr.write(dim(chunk.toString()));
    });

    child.on('close', (code) => {
      // flush remaining buffer
      if (buffer.trim()) {
        try {
          const msg = JSON.parse(buffer);
          handleMessage(msg);
          if (msg.type === 'result') finalResult = msg;
        } catch {}
      }

      if (code !== 0 && !finalResult) {
        reject(new Error(`claude exited with code ${code}`));
      } else {
        resolve(finalResult);
      }
    });
  });
}

function handleMessage(msg) {
  switch (msg.type) {
    case 'system':
      if (msg.subtype === 'init') {
        console.log(dim(`  Session: ${msg.session_id}`));
        console.log(
          dim(`  Model: ${msg.model}  |  Tools: ${msg.tools?.length || 0}`),
        );
      }
      break;

    case 'assistant':
      handleAssistantMessage(msg);
      break;

    case 'user':
      handleUserMessage(msg);
      break;

    case 'result':
      handleResult(msg);
      break;
  }
}

function handleAssistantMessage(msg) {
  const contents = msg.message?.content || [];

  for (const block of contents) {
    switch (block.type) {
      case 'thinking':
        // Show a truncated preview of thinking
        const thought = block.thinking?.replace(/\n/g, ' ').slice(0, 200);
        if (thought) {
          console.log(
            dim(
              `  [thinking] ${thought}${block.thinking.length > 200 ? '...' : ''}`,
            ),
          );
        }
        break;

      case 'text':
        if (block.text) {
          console.log(`\n${cyan('  Claude:')} ${block.text}\n`);
        }
        break;

      case 'tool_use':
        printToolCall(block);
        break;
    }
  }
}

function printToolCall(block) {
  const name = block.name;
  const input = block.input || {};

  let detail = '';
  switch (name) {
    case 'Read':
      detail = input.file_path || '';
      break;
    case 'Write':
      detail = input.file_path || '';
      break;
    case 'Edit':
      detail = input.file_path || '';
      break;
    case 'Bash':
      detail = input.command || '';
      break;
    case 'Glob':
      detail = input.pattern || '';
      break;
    case 'Grep':
      detail = input.pattern || '';
      break;
    case 'WebFetch':
      detail = input.url || '';
      break;
    case 'WebSearch':
      detail = input.query || '';
      break;
    case 'Task':
      detail = input.description || '';
      break;
    default:
      detail = JSON.stringify(input).slice(0, 120);
  }

  console.log(`  ${yellow('tool')} ${bold(name)} ${dim(detail)}`);
}

function handleUserMessage(msg) {
  const contents = msg.message?.content || [];

  for (const block of contents) {
    if (block.type === 'tool_result') {
      const result = msg.tool_use_result;
      if (result) {
        const stdout = result.stdout || '';
        const stderr = result.stderr || '';
        const isError = block.is_error;

        if (isError) {
          const preview = (stderr || stdout).split('\n').slice(0, 3).join('\n');
          console.log(`  ${red('error')} ${preview}`);
        } else if (stdout) {
          const lines = stdout.split('\n');
          const preview = lines.slice(0, 5).join('\n    ');
          console.log(
            dim(
              `    ${preview}${lines.length > 5 ? `\n    ... (${lines.length - 5} more lines)` : ''}`,
            ),
          );
        }
      }
    }
  }
}

function handleResult(msg) {
  const cost = msg.total_cost_usd;
  const duration = msg.duration_ms;
  const turns = msg.num_turns;

  console.log(
    dim(
      `  Done: ${turns} turns, ${(duration / 1000).toFixed(1)}s, $${cost?.toFixed(4) || '?'}`,
    ),
  );
}

async function main() {
  const projects = discoverProjects();

  if (projects.length === 0) {
    console.log(red(`\nNo projects found in ${PRD_DIR}\n`));
    console.log(dim('  Add a directory with a project.md to prd/backlog/\n'));
    process.exit(1);
  }

  const project =
    projects.length === 1 ? projects[0] : await selectProject(projects);

  ensureProgressFile(project);
  const prompt = buildPrompt(project);

  console.log(bold(`\nRalph — ${project.name}`));
  console.log(dim(`  Running up to ${ITERATIONS} iterations\n`));

  for (let i = 1; i <= ITERATIONS; i++) {
    console.log(magenta(`\n--- Iteration ${i} of ${ITERATIONS} ---\n`));

    try {
      const result = await runIteration(i, prompt);
      const text = result?.result || '';

      if (hasCompleteSignal(text)) {
        const remaining = countOpenTasks(project);
        if (remaining === 0) {
          console.log(green(`\nAll tasks complete after ${i} iteration(s).\n`));
          process.exit(0);
        }
        console.log(
          yellow(
            `\n  Agent signalled COMPLETE but ${remaining} task(s) are still unchecked; continuing.\n`,
          ),
        );
      }
    } catch (err) {
      console.error(red(`\nError in iteration ${i}: ${err.message}\n`));
      process.exit(1);
    }
  }

  console.log(yellow(`\nReached max iterations (${ITERATIONS}).\n`));
}

main();
