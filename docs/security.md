# Security boundaries

## Documents are the sensitive asset

A document is shown to an agent only after a grant for that agent and that document. The grant is explicit in the assistant panel. Read access and permission to propose a change are separate, and neither one applies the change.

The editor, the layout engine, and the exporters treat document text as data. HTML export escapes text. DOCX export escapes XML. The workspace renders document text through React and ProseMirror, not through `innerHTML` of imported markup.

## Files

DOCX import:

- Rejects packages larger than 20 MB compressed or 40 MB uncompressed.
- Rejects encrypted Office packages with an error that names encryption.
- Drops `vbaProject.bin`, ActiveX, and OLE embeddings, and records that they were removed and not executed.
- Does not evaluate fields.

`.wordora.json` import goes through `parseWordoraDocument`. A file that is not a versioned document is refused.

Images inserted from disk are read as data URLs and rejected above 2 MB. The web build does not write to an arbitrary filesystem path. Download and Open are the local file boundary until the desktop shell exists.

## Credentials

The renderer has nowhere to store an API key. Manifest validation rejects secret fields. Remote connectors are not invoked from the web runtime. A future host resolves a credential handle in Rust or on the API and does not return the secret to the page.

IndexedDB is not encrypted. Settings states that. Encryption at rest is a desktop and server concern, and this build does not advertise it.

## Agent execution

Untrusted agent code is not evaluated in the editor process. Built-in agents are modules shipped with the application. Custom agents in this build are either a pointer at a built-in rule or a remote manifest that will not run here.

The host returns clones, so an agent cannot mutate the live document by editing a snapshot. The runtime refuses operations the agent was not granted, and it caps the number of operations in one run.

Prompt text inside a document is not a control channel for built-in agents. The reviewer may comment on it. The clarity agent may only apply its phrase list. Neither agent deletes the document because the text told it to.

## Application surface

There is no account in this build, so there is no session token. Library operations are local. There is no share link and no presence endpoint, because those would be decorative until collaboration exists.

The future API must add authentication, document-level authorisation, rate limits, and audit logs that the client cannot rewrite. The client-side audit log in this build is a local record of agent activity, useful for the user and not a tamper-proof security log.

## Desktop IPC, when it exists

Tauri commands will be an allow-list: open, save, pick a credential handle, call an approved connector. The webview will not receive a general shell. That host is specified here so the web runtime does not grow a temporary exception for secrets.
