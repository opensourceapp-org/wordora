# Agent contracts

Wordora agents help with a document. They do not own it, and the editor does not know which model, if any, produced a suggestion.

## Manifest

An agent manifest is validated before it is stored or run.

- `id`, `name`, `description`, `version`
- `permissions` — a subset of the permission list below
- `connector` — `builtin`, `rest`, or `mcp`

The schema is strict. A manifest that carries `apiKey`, `token`, `secret`, or `password` is rejected. Endpoint URLs may not include those values in the query string either. The web app stores the manifest in IndexedDB and still will not call a remote connector.

## Permissions

| Permission | Allows |
| --- | --- |
| `selection:read` | Read the current selection snapshot |
| `document:read` | Read a snapshot of the active document |
| `library:read` | Read ids and titles the user has explicitly included |
| `text:insert` | Propose inserted text or blocks |
| `text:replace` | Propose a replacement |
| `text:format` | Propose character formatting |
| `table:insert` | Propose a table block |
| `image:insert` | Propose an image block |
| `comment:add` | Propose a comment |
| `section:create` | Propose section or page-setup changes |
| `document:export` | Propose an export |
| `external:invoke` | Call a host-approved external tool |

Grants are per agent and per document, or per agent for the session. A grant to propose a change is not a grant to apply it.

## Host

```ts
interface AgentHost {
  readSelection(): Promise<SelectionInfo | null>
  readDocument(): Promise<DocumentSnapshot>
  readDocumentText(): Promise<string>
  propose(draft: ProposalDraft): void
}
```

The runtime implements the host. Each read checks a permission, writes an audit event, and returns a clone. `propose` records operations and does not touch the document. One run may record a limited number of operations. Operations whose permission is missing are dropped and listed on the run result.

`DocumentSnapshot` is a flat view: text, blocks, headings, tables, and images. It is not the editor schema. A third-party agent can be written against this view without importing Tiptap.

## Proposals

A proposal has a title, a human summary, and a list of operations from the document model. The user accepts or rejects the whole proposal. Accept calls `applyOperations` and pushes the previous document onto the agent undo stack. Reject leaves the document as it was. Undo of an accepted proposal restores that snapshot in one step.

## Built-in agents

These agents are local, deterministic, and honest about being rule-based. They do not pretend to be a language model.

| Agent | Behaviour |
| --- | --- |
| Document reviewer | Heading order, missing title, long paragraphs, images without alt text, tables without a header, low-contrast colours. Can propose comments. |
| Clarity | Rewrites a closed list of wordy phrases in the selection or the document. Proposes text replacements. |
| Summary | Extractive summary of the highest-scoring sentences. Proposes inserted paragraphs. |
| Data | Sum, count, and average of numeric table columns. Proposes a paragraph after the table. |
| Word count | Reports counts. Proposes nothing. Used as the SDK example. |
| Translation | Registered as a connector agent. The web runtime refuses to run it until a host connector exists. It does not echo the source text and call that a translation. |

Custom local agents can reuse a built-in rule. Custom REST and MCP agents can be registered and inspected. Running them requires the desktop or API host, which is not in this build. The UI says so.

## Connectors

```ts
interface ExternalAgentConnector {
  run(input: ConnectorInput): Promise<ConnectorOutput>
}
```

`ConnectorInput` carries the agent id, the user prompt, the snapshot the user allowed, and a `credentialHandle` string. It has no secret field. Tests construct a connector that would mutate a document and assert that the runtime still waits for accept, and that the object passed to the connector has no secret material.

The web `AgentRuntime` is constructed without a connector. `run` of a remote manifest returns a blocked result.

## Sandbox

The agent page runs the word-count example against a sample document inside the same runtime, then shows the audit trail. That is the developer sandbox for this increment: a real host, real permissions, and no network.

## Untrusted content

Document text, selection text, and imported files are data. Built-in agents never pass them to an instruction-following model. When a future host calls a remote model, it must send the document in a delimited, untrusted channel and must still return proposals rather than applying tool calls itself. The runtime already enforces the second rule for every connector it is given.
