# deckdoc

Markdown in, scrollable HTML slides out: decks built for people to read on their own time, not for someone to present live.

> **Status:** pre-alpha.

## Usage

```sh
deckdoc build talk.md                         # writes talk.html next to talk.md
deckdoc build talk.md --out site/index.html   # or anywhere else
```

The result is a single HTML file with its styles and script inlined, so it can be emailed, attached or hosted as it is.

## Writing a deck

Separate slides with a line containing only `---`. Each slide's first heading becomes its entry in the sidebar, and everything else is ordinary Markdown. See [examples/sample.md](examples/sample.md).

## Development

Requires Node.js 22.12 or later.

```sh
npm install
npm run dev     # build, then render examples/sample.md to examples/sample.html
npm test        # run the unit tests
npm run watch   # recompile the TypeScript as you edit
```

Tests run the TypeScript in `src/` directly using Node's built-in type stripping (Node 22.18 or later), with no build step. For that to work, source files import each other with `.ts` extensions; the build rewrites them to `.js`.

## License

[MIT](LICENSE)
