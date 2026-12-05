# Office engine evaluation

Wordora needs to open legacy and high-fidelity office files without rebuilding every historical format by hand, and without handing the product to another editor.

This note records the comparison used for the current architecture. It is an evaluation, not an integration.

## What Wordora keeps

The editor, the canonical document, the library, the agent host, and the website stay Wordora’s. A conversion engine can sit behind a file adapter. It must not become the workspace.

The adapter shape is the one in `docs/architecture.md`:

```text
file adapter -> import -> compatibility report -> WordoraDocument -> editor and layout -> export adapter
```

## Options

| Engine | Licence pressure | Deployment | Compatibility | API | Customisation |
| --- | --- | --- | --- | --- | --- |
| ONLYOFFICE Docs | AGPL, or a commercial licence for many embeddings | Document server plus a web editor | Strong OOXML | A document server and editor component meant to be the UI | Theming the ONLYOFFICE editor, not replacing it |
| Collabora Online | MPL for the core, with Collabora’s own branding and support terms for the product build | A server that renders documents in the browser | LibreOffice’s filters, including binary DOC | WOPI-style integration. The editing surface is Collabora | Limited if Wordora wants its own page |
| LibreOffice | MPL | A headless process (`soffice`) on a machine Wordora controls | The same filters as Collabora, including DOC, RTF, and older packages | Conversion between formats. Not an embeddable editor | Wordora keeps its UI and treats LibreOffice as a converter |

## Decision for this build

Do not embed ONLYOFFICE or Collabora as the Wordora editor. Both are capable office surfaces. Using either as the product would split the document model and give away the workspace, the library, and the agent host.

Do not write a from-scratch parser for binary DOC, SXW, or full OOXML. Those formats are refused until a conversion adapter exists.

The adapter to design next is a headless LibreOffice or Collabora conversion step, run outside the renderer:

1. The desktop host or a future API receives the original bytes.
2. The converter emits a format Wordora already imports, or a documented intermediate.
3. The importer builds a `WordoraDocument` and a compatibility report that names what the converter and the importer each dropped.
4. Export back through the converter only when a round-trip test says the result is acceptable.

That process is not implemented. The format registry says so for DOC and the other refused types. PDF stays on its own track: Wordora can write a PDF from layout pages, and it does not treat an imported PDF as rich text.

## What would change the decision

A requirement that Wordora edit OOXML with Word-level fidelity inside the browser, without a conversion service, would reopen the ONLYOFFICE comparison. That requirement is not the current product. The current product is one Wordora document, one editor, and honest limits.
