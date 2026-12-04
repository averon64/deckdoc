import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test, type TestContext } from 'node:test';
import { CommanderError } from 'commander';
import { createProgram } from './cli.ts';

/** Runs the CLI in-process, capturing what it prints and its exit code. */
function deckdoc(...args: string[]) {
  let stdout = '';
  let stderr = '';
  const program = createProgram({ out: (text) => (stdout += text), err: (text) => (stderr += text) });
  for (const command of [program, ...program.commands]) command.exitOverride();
  let exitCode = 0;
  try {
    program.parse(args, { from: 'user' });
  } catch (error) {
    if (!(error instanceof CommanderError)) throw error;
    exitCode = error.exitCode;
  }
  return { stdout, stderr, exitCode };
}

/** Writes talk.md to a temporary folder that's removed after the test. */
function deckFile(t: TestContext, markdown = '# One\n\n---\n\n# Two\n'): string {
  const dir = mkdtempSync(path.join(tmpdir(), 'deckdoc-test-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const file = path.join(dir, 'talk.md');
  writeFileSync(file, markdown);
  return file;
}

test('build writes <name>.html next to the input', (t) => {
  const input = deckFile(t);
  const result = deckdoc('build', input);

  const output = path.join(path.dirname(input), 'talk.html');
  assert.equal(result.exitCode, 0);
  assert.equal(result.stdout, `Wrote 2 slides to ${output}\n`);
  assert.match(readFileSync(output, 'utf8'), /<section class="slide" id="slide-2">/);
});

test('--out chooses the output file and creates its folder', (t) => {
  const input = deckFile(t);
  const output = path.join(path.dirname(input), 'site', 'index.html');
  const result = deckdoc('build', input, '--out', output);

  assert.equal(result.exitCode, 0);
  assert.equal(result.stdout, `Wrote 2 slides to ${output}\n`);
  assert.ok(existsSync(output));
  assert.ok(!existsSync(path.join(path.dirname(input), 'talk.html')));
});

test('a missing input file is a clear error with exit code 1', (t) => {
  const missing = path.join(path.dirname(deckFile(t)), 'missing.md');
  const result = deckdoc('build', missing);

  assert.equal(result.exitCode, 1);
  assert.equal(result.stderr, `error: can't read ${missing}: not found\n`);
});

test('refuses to overwrite the input file', (t) => {
  const input = deckFile(t, '# Keep me\n');
  const result = deckdoc('build', input, '--out', input);

  assert.equal(result.exitCode, 1);
  assert.match(result.stderr, /would overwrite the input/);
  assert.equal(readFileSync(input, 'utf8'), '# Keep me\n');
});

test('--version and --help', () => {
  const version = deckdoc('--version');
  assert.equal(version.exitCode, 0);
  assert.match(version.stdout, /^\d+\.\d+\.\d+\n$/);

  const help = deckdoc('build', '--help');
  assert.equal(help.exitCode, 0);
  assert.match(help.stdout, /^Usage: deckdoc build \[options\] <input>/);
});
