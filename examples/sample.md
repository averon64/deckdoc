# deckdoc sample deck

One Markdown file in, one HTML page out: slides that people scroll through and read at their own pace.

Build this deck with `npm run dev` in the deckdoc repository, or with `deckdoc build examples/sample.md`.

---

## Writing a deck

- Separate slides with a line containing only `---`.
- Each slide's first heading (`#`, `##` or `###`) becomes its entry in the sidebar.
- Everything else is ordinary Markdown, including raw HTML such as <kbd>Ctrl</kbd>.

---

## Reading a deck

- The sidebar lists every slide and highlights the one you're reading.
- The search box filters the slides and highlights matches. Enter jumps to the first one.
- The address bar follows the current slide, so you can copy it to share an exact place.
- Printing (<kbd>Ctrl</kbd>+<kbd>P</kbd>) puts each slide on its own page.

---

## Code

Fenced code keeps its formatting, and a `---` inside it doesn't start a new slide:

```yaml
---
title: Quarterly review
audience: everyone
---
```

---

## Tables

| Section  | Slides | Reading time |
| -------- | -----: | -----------: |
| Context  |      3 |        2 min |
| Proposal |      5 |        4 min |
| Risks    |      2 |        1 min |

---

## Quotes and links

> Write each slide so it makes sense without a presenter.

Links can be written inline, or as references defined anywhere in the deck, like this one to the [CommonMark spec][commonmark]. Bare URLs such as https://commonmark.org become links too.

---

This slide has no heading, so the sidebar lists it by its number instead.

---

## Thanks

[commonmark]: https://spec.commonmark.org/
