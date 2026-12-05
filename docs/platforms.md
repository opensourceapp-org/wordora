# Platforms and compatibility matrix

Wordora is one product. The browser application and a future desktop shell share the document model, the layout engine, the format adapters, the agent host, and the React workspace. A second editor per operating system is out of scope.

## Where it runs today

| Surface | Status | What a person can do |
| --- | --- | --- |
| Current Chrome, Edge, Firefox | The supported editing surface | Create, edit, open, download, autosave in IndexedDB |
| Safari | Not separately verified in this environment | Same code path. File System Access is not required; Open uses a file input |
| Tablet-width browser | The same app, with the outline hidden below 1400px and the toolbar wrapping | Editing works. A dedicated tablet pass is still ahead |
| Windows 10 and 11 | No installer | Use the web app |
| macOS Intel and Apple Silicon | No installer | Use the web app |
| Debian-based and RPM-based Linux | No installer | Use the web app |

The download centre lists the desktop packages that a later signed release will fill. An empty row is intentional. See `docs/releases.md`.

## Desktop, when it is built

Tauri 2 is the starting shell. It hosts `apps/web` and adds native dialogs, file associations, and a SQLite library. Electron is a fallback only if a required native integration cannot be done in Tauri.

Planned artefacts, none of which exist yet:

| Platform | Packages | Also required before publication |
| --- | --- | --- |
| Windows | EXE and MSI | Signature, file associations, uninstall, update feed |
| macOS | DMG for Intel and for Apple Silicon. PKG when a system install is actually needed | Developer signature, notarisation, file associations, update feed |
| Linux | AppImage, DEB, and RPM | Desktop entry, file associations, update feed, checksums |

## Rendering consistency

Pagination uses the shared layout engine. Preview and PDF consume the same boxes. The editor asks that engine where a block starts a new page.

Fonts are the remaining machine difference. The canvas measurer asks for a stack, not a single face:

- Georgia, Times, and Palatino fall through Liberation Serif and Nimbus Roman.
- Inter, Arial, and Calibri fall through Liberation Sans and Nimbus Sans.
- Courier falls through Liberation Mono.
- Any other family keeps its name and then the serif stack.

A machine with none of those faces can still break lines differently. The compatibility report does not yet name a missing font. Cross-platform screenshot tests on Windows, both Mac architectures, and Linux are part of the definition of done and are not automated here.

## Format matrix

The live table is `packages/format-registry`. The website renders it. Short form:

| Format | Import | Editing | Export | Round trip |
| --- | --- | --- | --- | --- |
| DOCX | Partial | Wordora model | Partial | Subset tested |
| DOCM, DOTX, DOTM | Partial | Wordora model | None | Not tested |
| DOC | None | None | None | Not tested |
| ODT | Partial | Wordora model | Partial | Subset tested for headings and paragraphs |
| OTT, FODT | Partial | Wordora model | None | Not tested |
| SXW, UOT, RTF, XML, EPUB | None | None | None | Not tested |
| TXT | Supported | Wordora model | Supported | Subset tested |
| HTML | Partial | Wordora model | Partial | Not tested |
| Markdown | Partial | Wordora model | Partial | Subset tested |
| PDF | None | None | Partial layout export | Not applicable |
| Wordora JSON | Supported | Wordora model | Supported | Schema 1 |

Round-trip coverage today is the DOCX subset test and the ODT heading-and-paragraph test. A corpus of tables, headers, images, sections, notes, lists, large files, and multilingual files is specified and not built. Until a fixture is in that corpus, the registry stays at `subset` or `not-tested`.

## Offline

Documents are stored in IndexedDB. Autosave writes the canonical document. The open document is also kept in memory so a same-session reopen is not older than the last edit. Version history is the recovery path after a crash.

The production build registers `/sw.js`, which caches the shell and same-origin GET responses. Development does not register it.

Background sync, conflict detection, and a rule that a sync must not overwrite a newer version are specified for the cloud phase. They are not implemented, and there is no control that pretends they are. Local saves compare timestamps only inside this browser: a stored document replaces the session copy only when its `updatedAt` is newer.
