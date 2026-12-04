import { mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Command } from 'commander';
import { renderDeck, type RenderedDeck } from './render.ts';

interface PackageJson {
  version: string;
  description: string;
}

// The compiled file lives in dist/, one level below package.json.
const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as PackageJson;

/** Where the CLI writes its messages. Tests pass their own. */
export interface Output {
  out(text: string): void;
  err(text: string): void;
}

const consoleOutput: Output = {
  out: (text) => process.stdout.write(text),
  err: (text) => process.stderr.write(text),
};

export function createProgram(output: Output = consoleOutput): Command {
  const program = new Command()
    .name('deckdoc')
    .description(pkg.description)
    .version(pkg.version)
    .configureOutput({ writeOut: output.out, writeErr: output.err });

  program
    .command('build')
    .description('render a Markdown deck to a standalone HTML file')
    .argument('<input>', 'the Markdown file to render')
    .option('-o, --out <file>', 'where to write the HTML (default: next to the input, as <name>.html)')
    .action((input: string, options: { out?: string }, command: Command) => {
      try {
        const { outputPath, slideCount } = build(input, options.out);
        output.out(`Wrote ${slideCount} ${slideCount === 1 ? 'slide' : 'slides'} to ${displayPath(outputPath)}\n`);
      } catch (error) {
        command.error(`error: ${error instanceof Error ? error.message : String(error)}`);
      }
    });

  return program;
}

export async function run(argv: readonly string[] = process.argv): Promise<void> {
  await createProgram().parseAsync(argv);
}

/**
 * Renders the Markdown file `input` and writes the HTML to `out`, or by default next
 * to the input as <name>.html. Failures throw an Error with a message for the reader.
 */
function build(input: string, out?: string): { outputPath: string; slideCount: number } {
  const inputPath = path.resolve(input);
  const { dir, name } = path.parse(inputPath);
  const outputPath = path.resolve(out ?? path.join(dir, `${name}.html`));
  if (isSameFile(inputPath, outputPath)) {
    throw new Error(`writing ${displayPath(outputPath)} would overwrite the input; choose another --out`);
  }

  let markdown: string;
  try {
    markdown = readFileSync(inputPath, 'utf8');
  } catch (error) {
    throw new Error(`can't read ${displayPath(inputPath)}: ${reason(error)}`);
  }

  let deck: RenderedDeck;
  try {
    deck = renderDeck(markdown);
  } catch (error) {
    throw new Error(`can't render ${displayPath(inputPath)}: ${reason(error)}`);
  }

  try {
    mkdirSync(path.dirname(outputPath), { recursive: true });
    writeFileSync(outputPath, deck.html);
  } catch (error) {
    throw new Error(`can't write ${displayPath(outputPath)}: ${reason(error)}`);
  }

  return { outputPath, slideCount: deck.slides.length };
}

/** Whether both paths name the same existing file, whatever their case or links. */
function isSameFile(a: string, b: string): boolean {
  try {
    const statA = statSync(a, { bigint: true });
    const statB = statSync(b, { bigint: true });
    return statA.dev === statB.dev && statA.ino === statB.ino;
  } catch {
    return false; // at least one doesn't exist yet
  }
}

/** A short, readable reason for an error, such as "not found". */
function reason(error: unknown): string {
  switch ((error as NodeJS.ErrnoException | null)?.code) {
    case 'ENOENT':
      return 'not found';
    case 'EISDIR':
      return "it's a folder, not a file";
    case 'EACCES':
    case 'EPERM':
      return 'permission denied';
    default:
      return error instanceof Error ? error.message : String(error);
  }
}

/** `file` relative to the working directory when it's inside it, otherwise absolute. */
function displayPath(file: string): string {
  const relative = path.relative(process.cwd(), file);
  return relative && !relative.startsWith('..') && !path.isAbsolute(relative) ? relative : file;
}
