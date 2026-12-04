import assert from 'node:assert/strict';
import { test } from 'node:test';
import { renderDeck } from './render.ts';

/** The ids of the rendered slide sections, in order. */
function slideIds(html: string): string[] {
  return [...html.matchAll(/<section class="slide" id="([^"]+)">/g)].map((match) => match[1]);
}

test('splits slides on --- lines and numbers them from 1', () => {
  const { html } = renderDeck('# One\n\n---\n\n# Two\n\nA paragraph\n---\n# Three\n');

  assert.deepEqual(slideIds(html), ['slide-1', 'slide-2', 'slide-3']);
  // A `---` right after a paragraph separates slides; it doesn't turn the paragraph into a heading.
  assert.match(html, /<section class="slide" id="slide-2">\n<h1>Two<\/h1>\n<p>A paragraph<\/p>\n<\/section>/);
});

test('ignores --- inside fenced code blocks', () => {
  const { html } = renderDeck('```yaml\n---\nkey: value\n```\n\n---\n\n# Next\n');

  assert.deepEqual(slideIds(html), ['slide-1', 'slide-2']);
  assert.match(html, /<code class="language-yaml">---\nkey: value\n<\/code>/);
});

test('handles CRLF line endings and drops empty slides', () => {
  const { html, slides } = renderDeck('---\r\n# One\r\n---\r\n\r\n---\r\n# Two\r\n---\r\n');

  assert.deepEqual(slideIds(html), ['slide-1', 'slide-2']);
  assert.deepEqual(slides.map((slide) => slide.title), ['One', 'Two']);
});

test('ignores a byte order mark at the start of the file', () => {
  const { slides } = renderDeck('﻿# Title\r\n\r\nText\r\n');

  assert.deepEqual(slides.map((slide) => slide.title), ['Title']);
});

test('resolves link references defined on another slide', () => {
  const { html } = renderDeck('See [the docs][docs].\n\n---\n\n[docs]: https://example.com/docs\n');

  // The definitions-only slide renders nothing, so it is dropped.
  assert.deepEqual(slideIds(html), ['slide-1']);
  assert.match(html, /<a href="https:\/\/example\.com\/docs">the docs<\/a>/);
});

test('enables raw HTML, linkify and typographer', () => {
  const { html } = renderDeck('Press <kbd>Esc</kbd> -- see https://example.com for "details".');

  assert.match(html, /<kbd>Esc<\/kbd>/);
  assert.match(html, /<a href="https:\/\/example\.com">https:\/\/example\.com<\/a>/);
  assert.match(html, /– see/); // en dash
  assert.match(html, /“details”/); // curly quotes
});

test('wraps slides in a standalone HTML5 document', () => {
  const { html } = renderDeck('# Q3 review & plans\n\nHello');

  assert.ok(html.startsWith('<!doctype html>\n<html lang="en">'));
  assert.match(html, /<title>Q3 review &amp; plans<\/title>/);
  assert.match(html, /<style>\n[^<]*max-width: 800px/);
  assert.match(
    html,
    /<body>\n<div class="layout">\n<nav class="toc"[\s\S]*<\/nav>\n<main>\n<section class="slide" id="slide-1">[\s\S]*<\/section>\n<\/main>\n<\/div>/,
  );
  assert.match(html, /<script>\n[\s\S]*IntersectionObserver[\s\S]*<\/script>\n<\/body>/);
  // client.js and the stylesheet rely on this structure.
  assert.match(html, /aria-controls="toc-panel"[^\n]*\n<div class="toc-panel" id="toc-panel">\n<ol class="toc-list">/);
});

test('describes each slide by its first h1–h3 heading', () => {
  const { html, slides } = renderDeck(
    [
      '# Welcome',
      '---',
      'Some context first.',
      '',
      '## Why *async* decks?',
      '',
      '### A later heading',
      '---',
      '#### Too deep to count',
    ].join('\n'),
  );

  assert.deepEqual(slides, [
    { index: 1, title: 'Welcome', level: 1, slug: 'welcome', id: 'slide-1' },
    { index: 2, title: 'Why async decks?', level: 2, slug: 'why-async-decks', id: 'slide-2' },
    { index: 3, title: 'Slide 3', level: null, slug: 'slide-3', id: 'slide-3' },
  ]);
  assert.deepEqual(slideIds(html), slides.map((slide) => slide.id));
});

test('builds slugs from letters and numbers in any script', () => {
  const { slides } = renderDeck(
    ["## What's next -- Q3 & beyond!", '---', '## Café naïve 日本語', '---', '## 🚀 !!!'].join('\n'),
  );

  assert.deepEqual(
    slides.map((slide) => slide.slug),
    ['whats-next-q3-beyond', 'café-naïve-日本語', 'slide-3'],
  );
});

test('lists one link per slide in the table of contents', () => {
  const { html } = renderDeck('# Intro\n\n## Agenda\n\n---\n\n## Q&A <3\n\n---\n\nNo heading on this one.');

  const nav = html.slice(html.indexOf('<nav'), html.indexOf('</nav>'));
  const links = [...nav.matchAll(/<a href="([^"]*)">([^<]*)<\/a>/g)].map(([, href, text]) => `${href} ${text}`);

  // Each slide's own heading only: the "Agenda" heading inside slide 1 isn't listed.
  assert.deepEqual(links, ['#slide-1 Intro', '#slide-2 Q&amp;A &lt;3', '#slide-3 Slide 3']);
});
