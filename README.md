# Wordora

Words deserve a better space.

Wordora is a document workspace: a paginated editor, a local library, Office-file interchange for a tested subset, and an agent host that can propose changes without becoming required.

This repository is the first working increment. It is not a Microsoft Word replacement, and it does not claim one.

## What you can do

- Write in a page with styles, fonts, lists, tables, images, links, comments, and page breaks.
- See page count from the layout engine, and open a print preview drawn from the same boxes.
- Export DOCX, ODT, PDF, HTML, Markdown, and plain text. Import the formats the registry marks as readable: DOCX and its template and macro-enabled packages, an OpenDocument text subset, HTML, Markdown, text, and Wordora JSON. DOC, PDF, RTF, and EPUB are refused with a reason.
- Keep documents in this browser: search, star, duplicate, trash, restore, and restore a saved version.
- Run on-device agents that propose edits. Accept, reject, or undo. Remote agents can be registered and are not called from the page.

There is no account, no share button, and no field for an AI key. Documents in this build are not encrypted at rest.

## Run

```bash
pnpm install
pnpm dev
```

The app is served at `http://127.0.0.1:5173`. The official site is a second app:

```bash
pnpm --filter @wordora/website dev
```

It is served at `http://127.0.0.1:5174`. Download pages read `releases/manifest.json`. This channel has no signed desktop installer, so those pages do not link to a file.

```bash
pnpm typecheck
pnpm test
```

## Layout

`apps/web` is the editor. `apps/website` is the official site. Packages under `packages/` own the document model, pagination, the format registry, DOCX, OpenDocument, PDF, import and export, the editor bridge, permissions, and the agent host. The editor is a projection of the document. Agents and exporters use the document, not the editor’s internal nodes.

Read `docs/architecture.md` before changing a boundary. `docs/feature-tracker.md` is the status of each feature, including what the tests do not cover.

## Not in this build

Real-time collaboration, cloud sync, authentication, a signed desktop shell, an agent marketplace, and the rest of the professional feature list (track changes, mail merge, equations, charts, grammar, full OpenDocument). Those are sequenced in `docs/roadmap.md`. Platform targets and the rule against unsigned releases are in `docs/platforms.md` and `docs/releases.md`.
