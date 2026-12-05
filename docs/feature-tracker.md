# Feature tracker

Status is based on code that runs and tests that pass. A control is listed only when the action changes the document, the library, or a real export. This build does not claim Microsoft Word compatibility.

| Feature | Description | Dependencies | Status | Test coverage | Known limitations |
| --- | --- | --- | --- | --- | --- |
| Document model | Schema version 1 with sections, styles, numbering, notes, and comments | `@wordora/shared` | Implemented | Unit | Not a full OOXML model. Drawings, fields, and content controls are types or reports, not a complete feature set |
| Style resolution | Normal, Title, Subtitle, Heading 1–6, inheritance, four themes | Document model | Implemented | Unit | Themes recolor heading styles. Explicit run colours stay as written |
| Document operations | Replace, insert, format, insert blocks, comments, section updates | Document model | Implemented | Unit | Offsets are paragraph plain text. A footnote inside a replaced range is removed and reported |
| Validation | Rejects non-documents and unknown schema versions | Document model | Implemented | Unit | Does not deeply validate every block |
| Pagination | A4, Letter, margins, headers, footers, page numbers, columns, table splits, images, footnotes, watermarks | Document model | Implemented | Unit | No widow/orphan control or column balancing. Square wrapping is partial. A long paragraph can meet the footnote band |
| Edit-mode page gaps | Shows a gap where a block starts a new page | Layout, editor | Partial | None in the browser yet | Mid-paragraph and mid-table breaks are accurate in preview and PDF, not as gaps in the editor |
| Text formatting | Bold, italic, underline, strike, super/sub, font, size, colour, highlight, clear | Tiptap, model bridge | Implemented | Unit for bold through the editor | Character spacing is in the model and extension, not a toolbar control |
| Paragraph formatting | Alignment, line spacing, indent, lists | Tiptap, model bridge | Implemented | Unit for numbered lists | Tabs, borders, and shading are not editing controls |
| Tables | Insert, add row/column, delete, merge, split, resize | Tiptap | Implemented | Unit round trip of a header cell, including a table that was nested in a list | Inserting a table from inside a list lifts the paragraph out of the list first. Nested tables, repeating header rows in the editor, and cell shading controls are not in the toolbar. Layout repeats a header row when a table splits |
| Images | PNG/JPEG figure with alt text, caption field, and layout on the model | Tiptap, model | Partial | DOCX round trip of a PNG | Crop, floating wrap, and replacement are not controls. PDF export reports images instead of embedding them |
| Links and page breaks | Insert a link and a page break | Tiptap | Implemented | Unit for page break insertion | Bookmarks and cross-references are not implemented |
| Find and replace | Replace every match in paragraph text | Document operations | Implemented | None | Does not search tables. Replaces through the model, then reloads the editor |
| Comments | Add, reply, resolve | Model bridge | Partial | Unit for adding a comment operation | The mark is stored. Replies are local. Comments are not written into DOCX |
| Page setup | Paper, orientation, columns, numbers, header, footer, watermark, border, margins | Layout | Implemented | Layout unit tests cover headers, numbers, columns, watermark, border | Setup applies to the first section. Odd/even headers are in the model, not this dialog |
| Print preview and PDF | Preview draws the same layout boxes. PDF uses those boxes | Layout, pdf-lib | Implemented | PDF unit test checks page count | Preview is on screen. PDF uses standard fonts and replaces characters outside WinAnsi. Images are not embedded |
| DOCX import and export | Paragraphs, styles, tables, images, hyperlinks, footnotes, headers, section size | fflate, xmldom | Partial | Round trip of that subset, plus macro and encryption cases | Not a byte-preserving round trip. Macros are reported and never run. Encrypted packages are refused. Endnotes, comments, watermarks, page borders, and numbering restarts are reported when they are not written |
| HTML, Markdown, text | Export all three. Import Markdown, text, and Wordora JSON | Document model | Implemented | Unit | Markdown does not carry page setup, comments, or footnotes. Markdown images become a reported placeholder |
| Local library | Create, rename, duplicate, star, search, trash, restore, delete, folders, versions | IndexedDB | Implemented | Unit for save, trash, search, and reading an edit that has not reached the database yet | This browser only. Not encrypted at rest. No account. The open document is remembered for the session, so leaving and reopening it shows the latest text |
| Autosave | Saves the open document and keeps recent snapshots | Library | Implemented | Library unit covers explicit save | Recovery is the version list, not a crash journal |
| Built-in agents | Word count, clarity, summary, review, data | Agent runtime | Implemented | Unit, including a document that tells the agent to delete itself | These are deterministic rules, not a language model. Clarity only rewrites a fixed phrase list |
| Remote agents | Register a REST manifest. The page refuses to call it | Agent SDK | Implemented | Unit rejects secret fields and blocks a connector-less runtime | No marketplace, no host process, no API key field |
| Agent permissions | Grant per document, accept or reject proposals, undo the last accepted change | Permissions, runtime | Implemented | Unit | Consequential changes wait for Accept. The assistant asks once for the agent’s declared permissions |
| Application shell | Home, starred, templates, trash, agents, settings, command palette | Web app | Implemented | Browser verification in this change | Sharing, presence, and cloud sign-in are absent on purpose |
| Collaboration | Yjs, presence, suggestions | — | Not started | — | Specified in the architecture. No fake share control |
| Cloud sync and accounts | NestJS, Postgres, object storage | — | Not started | — | Local documents work without an account |
| Desktop app | Tauri 2, native files, SQLite | — | Not started | — | The web app is the editing surface. A Tauri shell was not added because this environment cannot build the web view |
| Mail merge, track changes, equations, charts, grammar, ODT | Professional features from the product brief | — | Not started | — | No toolbar buttons for these |
