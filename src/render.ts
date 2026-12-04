import { readFileSync } from 'node:fs';
import MarkdownIt, { type Env, type Token } from 'markdown-it';

const md = new MarkdownIt({ html: true, linkify: true, typographer: true });

// Read once at load time. The build copies styles.css next to the compiled render.js.
const styles = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');

// A line containing only `---` (trailing whitespace allowed) separates slides.
const SEPARATOR = /^---[ \t]*$/;

/**
 * Renders a Markdown deck as a standalone HTML document.
 *
 * - Slides are separated by lines containing only `---`. A `---` inside a fenced
 *   code block doesn't count, and slides that render to nothing are dropped.
 * - Link reference definitions work across slides.
 * - The page title is the text of the first `# heading` in the deck.
 *
 * Raw HTML in the Markdown is passed through unchanged, so only render trusted input.
 */
export function renderDeck(markdown: string): string {
  const source = markdown.replace(/\r\n?/g, '\n');

  // One pass over the whole deck finds the fenced code blocks and the title, and
  // collects link reference definitions into `env` for every slide to use.
  const env: Env = {};
  const tokens = md.parse(source, env);

  const sections = splitSlides(source, tokens)
    .map((slide) => md.render(slide, env))
    .filter((html) => html.trim() !== '')
    .map((html, i) => `<section class="slide" id="slide-${i + 1}">\n${html}</section>`);

  return htmlDocument(findTitle(tokens) ?? 'Untitled deck', sections.join('\n'));
}

function splitSlides(source: string, tokens: Token[]): string[] {
  const lines = source.split('\n');

  const inFence = new Array<boolean>(lines.length).fill(false);
  for (const token of tokens) {
    if (token.type === 'fence' && token.map) {
      inFence.fill(true, token.map[0], token.map[1]);
    }
  }

  const slides: string[] = [];
  let start = 0;
  for (const [i, line] of lines.entries()) {
    if (!inFence[i] && SEPARATOR.test(line)) {
      slides.push(lines.slice(start, i).join('\n'));
      start = i + 1;
    }
  }
  slides.push(lines.slice(start).join('\n'));

  return slides;
}

function findTitle(tokens: Token[]): string | undefined {
  const index = tokens.findIndex((token) => token.type === 'heading_open' && token.tag === 'h1');
  if (index === -1) return undefined;

  // The heading's inline token holds its parsed content; keep only the text.
  const text = (tokens[index + 1]?.children ?? [])
    .map((child) => {
      if (child.type === 'text' || child.type === 'code_inline') return child.content;
      if (child.type === 'softbreak') return ' ';
      return '';
    })
    .join('')
    .trim();

  return text || undefined;
}

function htmlDocument(title: string, body: string): string {
  return [
    '<!doctype html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<title>${md.utils.escapeHtml(title)}</title>`,
    `<style>\n${styles}</style>`,
    '</head>',
    '<body>',
    '<main>',
    body,
    '</main>',
    '</body>',
    '</html>',
    '',
  ].join('\n');
}
