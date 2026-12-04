import { readFileSync } from 'node:fs';
import MarkdownIt, { type Env, type Token } from 'markdown-it';

const md = new MarkdownIt({ html: true, linkify: true, typographer: true });

// Read once at load time. The build copies styles.css next to the compiled render.js.
const styles = readFileSync(new URL('./styles.css', import.meta.url), 'utf8');

// A line containing only `---` (trailing whitespace allowed) separates slides.
const SEPARATOR = /^---[ \t]*$/;

/** What a table of contents needs to know about one slide. */
export interface SlideMeta {
  /** Position in the deck, starting at 1. */
  index: number;
  /** Text of the slide's first h1–h3 heading, or "Slide N" if it has none. */
  title: string;
  /** Level of that heading, or null if the slide has no h1–h3 heading. */
  level: 1 | 2 | 3 | null;
  /** The title in URL form, e.g. "whats-next". Slides with the same title share a slug. */
  slug: string;
  /** The id of the slide's `<section>`, e.g. "slide-3". Unique within the deck. */
  id: string;
}

export interface RenderedDeck {
  /** The complete HTML document. */
  html: string;
  /** One entry per slide, in order. */
  slides: SlideMeta[];
}

/**
 * Renders a Markdown deck as a standalone HTML document, and describes each slide.
 *
 * - Slides are separated by lines containing only `---`. A `---` inside a fenced
 *   code block doesn't count, and slides that render to nothing are dropped.
 * - Link reference definitions work across slides.
 * - The page title is the text of the first `# heading` in the deck.
 *
 * Raw HTML in the Markdown is passed through unchanged, so only render trusted input.
 */
export function renderDeck(markdown: string): RenderedDeck {
  const source = markdown.replace(/\r\n?/g, '\n');

  // One pass over the whole deck finds the fenced code blocks and the title, and
  // collects link reference definitions into `env` for every slide to use.
  const env: Env = {};
  const tokens = md.parse(source, env);

  const slides: SlideMeta[] = [];
  const sections: string[] = [];
  for (const slideSource of splitSlides(source, tokens)) {
    const slideTokens = md.parse(slideSource, env);
    const html = md.renderer.render(slideTokens, md.options, env);
    if (html.trim() === '') continue;

    const slide = describeSlide(slideTokens, slides.length + 1);
    slides.push(slide);
    sections.push(`<section class="slide" id="${slide.id}">\n${html}</section>`);
  }

  const title = findHeading(tokens, 1)?.text || 'Untitled deck';
  return { html: htmlDocument(title, sections.join('\n')), slides };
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

function describeSlide(tokens: Token[], index: number): SlideMeta {
  const heading = findHeading(tokens, 3);
  const title = heading?.text || `Slide ${index}`;

  return {
    index,
    title,
    level: heading ? (heading.level as 1 | 2 | 3) : null,
    // A title made only of punctuation or emoji has no slug of its own.
    slug: slugify(title) || `slide-${index}`,
    id: `slide-${index}`,
  };
}

/** The first heading from h1 down to h`maxLevel`, with its plain text. */
function findHeading(tokens: Token[], maxLevel: number): { level: number; text: string } | undefined {
  for (const [i, token] of tokens.entries()) {
    if (token.type !== 'heading_open') continue;
    const level = Number(token.tag.slice(1));
    if (level <= maxLevel) return { level, text: plainText(tokens[i + 1]) };
  }
  return undefined;
}

/** The text of an inline token, without Markdown or HTML markup. */
function plainText(inline: Token | undefined): string {
  return (inline?.children ?? [])
    .map((child) => {
      if (child.type === 'text' || child.type === 'code_inline') return child.content;
      if (child.type === 'softbreak') return ' ';
      return '';
    })
    .join('')
    .trim();
}

/** Lowercases, drops punctuation and symbols, and joins words with single hyphens. */
function slugify(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\s-]/gu, '')
    .replace(/[\s-]+/g, '-')
    .replace(/^-|-$/g, '');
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
