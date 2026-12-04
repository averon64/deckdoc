# deckdoc

Markdown in, scrollable HTML slides out: decks built for people to read on their own time, not for someone to present live.

> **Status:** pre-alpha. The Markdown-to-HTML renderer works, but the CLI doesn't use it yet.

## Development

Requires Node.js 22.12 or later.

```sh
npm install
npm run build          # compile src/ to dist/
npm test               # run the unit tests
node bin/deckdoc.js --help
```

Tests run the TypeScript in `src/` directly using Node's built-in type stripping (Node 22.18 or later), with no build step. For that to work, source files import each other with `.ts` extensions; the build rewrites them to `.js`.

## License

[MIT](LICENSE)
