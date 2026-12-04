import { readFileSync } from 'node:fs';
import { Command } from 'commander';

interface PackageJson {
  version: string;
  description: string;
}

// The compiled file lives in dist/, one level below package.json.
const pkg = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
) as PackageJson;

export function createProgram(): Command {
  const program = new Command();

  program
    .name('deckdoc')
    .description(pkg.description)
    .version(pkg.version);

  // No commands yet. Show help rather than exiting silently.
  program.action(() => {
    program.help();
  });

  return program;
}

export async function run(argv: readonly string[] = process.argv): Promise<void> {
  await createProgram().parseAsync(argv);
}
