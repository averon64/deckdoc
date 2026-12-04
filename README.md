# deckdoc

[![CI](https://github.com/averon64/markdown-slide-generator/actions/workflows/ci.yml/badge.svg)](https://github.com/averon64/markdown-slide-generator/actions/workflows/ci.yml)

Markdown → scrollable HTML slide docs for async reading. For live talks, use [Marp](https://marp.app/).

**[See the live demo](https://averon64.github.io/markdown-slide-generator/)**: an RFC written as a deck, built from [examples/sample.md](examples/sample.md).

![A deckdoc deck in the browser: slide titles and a search box in a sidebar, with the slides as cards to the right](docs/screenshot.png)

## Install

```sh
npm i -g deckdoc
```

Requires Node.js 22.12 or later.

## Quickstart

Write your slides in Markdown, separated by lines containing only `---`:

```markdown
# Q3 planning

Where we are and what comes next.

---

## What shipped

- Webhooks beta
- New billing page
```

Then build the deck:

```sh
deckdoc build slides.md                        # writes slides.html next to slides.md
deckdoc build slides.md --out site/index.html  # or anywhere else
```

The result is a single HTML file you can email, attach to a ticket or host anywhere.

## Features

- **One self-contained file.** Styles and script are inlined, so there's nothing else to upload.
- **Table of contents.** Each slide's first heading goes in a sidebar that highlights the slide you're reading. On phones it folds into a menu.
- **Links to any slide.** The address bar follows along as you scroll (`#slide-7`), so a copied link opens at that slide.
- **Search** across every slide, with match counts in the sidebar and matches highlighted in the text.
- **Printing** starts each slide on a new page and leaves out the sidebar.
- **Plain Markdown.** Tables, code, quotes, images and raw HTML all work, and a `---` inside a code block doesn't split the slide.

## Why not Marp or Slidev?

[Marp](https://marp.app/) and [Slidev](https://sli.dev/) are built for presenting: fixed-size slides you click through in front of an audience. deckdoc is for decks that are read rather than presented, such as RFCs, onboarding guides and project updates. The slides become one scrolling page with navigation, search and printing built in, so readers can skim, jump around and link to a single slide. Giving a talk? Use Marp or Slidev.

## Development

```sh
npm install
npm run dev     # build, then render examples/sample.md to examples/sample.html
npm test        # unit tests; they run the TypeScript directly, so they need Node.js 22.18+
npm run watch   # recompile the TypeScript as you edit
```

Source files import each other with `.ts` extensions so the tests can run without a build step; the build rewrites them to `.js`.

## License

[MIT](LICENSE)
