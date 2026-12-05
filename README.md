# Wordora

Words deserve a better space.

Wordora is a document workspace: a paginated editor, a local library, Office-file interchange for a tested subset, and an agent host that can propose changes without becoming required.

This repository is the first working increment. It is not a Microsoft Word replacement, and it does not claim one.

## What you can do

- Write in a page with styles, fonts, lists, tables, images, links, comments, and page breaks.
- See page count from the layout engine, and open a print preview drawn from the same boxes.
- Export DOCX, PDF, HTML, Markdown, and plain text. Import DOCX, Markdown, text, and Wordora JSON.
- Keep documents in this browser: search, star, duplicate, trash, restore, and restore a saved version.
- Run on-device agents that propose edits. Accept, reject, or undo. Remote agents can be registered and are not called from the page.

There is no account, no share button, and no field for an AI key. Documents in this build are not encrypted at rest.

## Run

```bash
pnpm install
pnpm dev
```

The app is served at `http://127.0.0.1:5173`.

```bash
pnpm typecheck
pnpm test
```

## Layout

`apps/web` is the React application. Packages under `packages/` own the document model, pagination, DOCX, PDF, import and export, the editor bridge, permissions, and the agent host. The editor is a projection of the document. Agents and exporters use the document, not the editor’s internal nodes.

Read `docs/architecture.md` before changing a boundary. `docs/feature-tracker.md` is the status of each feature, including what the tests do not cover.

## Not in this build

Real-time collaboration, cloud sync, authentication, a desktop shell, an agent marketplace, and the rest of the professional feature list (track changes, mail merge, equations, charts, grammar, OpenDocument). Those are sequenced in `docs/roadmap.md`.
