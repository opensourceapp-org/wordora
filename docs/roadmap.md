# Implementation roadmap

Each phase ships something that can be used and tested. Status below is the state of this repository, not a promise about later work.

## Phase 1 — Shell and design system

**In this build.** Turborepo and pnpm workspaces. Design tokens, primitives, and the workspace shell: sidebar, document list, folders, command palette, light and dark chrome, and settings. The document canvas is the visual priority. The page stays paper-coloured in both themes.

## Phase 2 — Core editor

**In this build.** Tiptap editor with character formatting, paragraph alignment and spacing, styles, lists, tables (including column resize, merge, and split), images with alt text and captions, links, page breaks, find and replace, comments, word count, and undo. Controls that do not have an implementation are not in the toolbar.

## Phase 3 — Model, layout, pagination

**In this build.** Canonical model with style inheritance. Layout engine for A4, Letter, and Legal; margins; orientation; columns; headers and footers; different first page and odd/even headers; page numbers; watermarks; page borders; table header repetition; footnote placement when the note fits. Print preview renders the layout boxes.

Not in this engine yet: widow and orphan control, balanced columns, nested tables, and drawing anchors.

## Phase 4 — DOCX and PDF

**Partial, tested.** DOCX import and export for the supported subset, with a compatibility report. PDF export draws the layout pages. HTML, Markdown, and plain text import or export as documented in the feature tracker. OpenDocument is not started. This is not full Microsoft Word compatibility.

## Phase 5 — Local persistence

**Partial.** IndexedDB library with create, rename, duplicate, star, folders, trash and restore, search, autosave, version history, and recovery from the last snapshot. Browser Open and Download cover `.wordora.json`, DOCX, Markdown, and text. The Tauri desktop shell, SQLite, and native dialogs are not started.

## Phase 6 — Accounts and sync

**Not started.** NestJS, PostgreSQL, Prisma, object storage, and sync stay ahead. The repository interface is the seam.

## Phase 7 — Collaboration

**Not started.** Yjs over WebSockets, presence, and sharing will project the same canonical model. The product does not show a fake share button.

## Phase 8 — Agent runtime

**In this build for local agents.** SDK, permission gateway, proposals, audit log, and the built-in rule-based agents. MCP and REST connectors are specified and rejected in the renderer so credentials never land in the page.

## Phase 9 — Marketplace

**Not started.** Users can register a custom manifest locally. There is no marketplace, signing, or billing.

## Phase 10 — Hardening

**Started.** Import limits, macro stripping, secret rejection, escaped exporters, accessibility of the shell, and unit tests around the model, layout, DOCX, permissions, and agents. A full penetration pass, performance lab, and Playwright suite are still ahead.

## Working agreement

Do not mark a row in `docs/feature-tracker.md` complete because a control exists. Update the row when the behaviour works and the limitation is still true.
