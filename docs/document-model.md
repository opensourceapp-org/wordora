# Document model

`WordoraDocument` is the canonical document. Importers produce it, exporters consume it, the layout engine paginates it, and agents propose operations against it. The editor is a projection.

Schema version is `1`. Unknown files fail validation with a readable error instead of being forced into the editor.

## Top level

- `metadata` — title, creator, description, subject, keywords, language, timestamps, revision.
- `theme` — heading colour and font families. Themes rewrite style colours; they do not repaint runs that already carry an explicit colour.
- `styles` — paragraph styles with `basedOn` inheritance. Built-in styles are Normal, Title, Subtitle, and Heading 1 through Heading 6.
- `numbering` — list definitions (bullet and decimal) with per-level indents.
- `sections` — at least one. Each section owns page setup, column setup, header and footer stories, and a block list.
- `footnotes` and `endnotes` — note stories referenced from the body.
- `comments` — threads anchored to a block id and a quote, with replies and a resolved flag.
- `bookmarks` — named anchors to a block.
- `compatibility` — the latest import or export report, when one exists.

## Blocks

| Type | Role |
| --- | --- |
| `paragraph` | Styled paragraph of inline nodes. Optional numbering points at a definition and a level. |
| `table` | Rows of cells. A row may be marked as a header so layout can repeat it. Cells hold blocks, column span, and row span. |
| `image` | A figure with alt text, dimensions, wrapping mode, and an optional caption. |
| `pageBreak` | An explicit page break. |
| `sectionBreak` | Closes the current section. Properties of each section live on the section, not on the break. |

## Inlines

Text runs carry `RunProperties`: bold, italic, underline, strike, superscript, subscript, font family, font size, colour, highlight, and character spacing. Hyperlinks wrap text runs. Tabs, line breaks, footnote references, and fields (page number, page count, date, title) are inline nodes of their own.

Character offsets used by operations and selections are offsets into the paragraph's plain text. Footnote references do not consume an offset. A replacement that would delete a footnote reference is allowed only together with a warning, so the loss is visible.

## Style resolution

Resolution walks `basedOn` from the named style, then applies paragraph properties, then run properties. Later layers win. Layout, HTML export, and the editor CSS all start from that resolved style. An empty run property means "inherit", not "turn off", except where a boolean is explicitly `false`.

Lengths are `{ value, unit }` with units `px`, `pt`, `in`, `cm`, `mm`, and `twip`. Conversion to screen pixels uses 96 px per inch.

## Operations

Programmatic edits are data, not callbacks.

- `replace-text` and `insert-text` on a paragraph, by character offset.
- `format-text` on a character range.
- `insert-blocks` and `replace-block`.
- `add-comment`.
- `update-section` for page setup.

`applyOperations` returns the next document and any warnings. Agent accept uses this function. Typing in the editor does not. Typing projects the whole editor document back onto the model, which keeps mixed formatting the user applied with the toolbar.

## What is deliberately not in the model yet

Tracked-change revisions, content controls, mail-merge fields, equations, citations, indexes, and drawingML shapes do not have a structured home yet. Importers report those constructs. They are not stored as silent dropped text, and they are not stored as executable markup.

## Identity

Block, inline, comment, and section ids are opaque strings. The editor preserves block ids in node attributes so a layout hint and a comment anchor still point at the same paragraph after an edit.
