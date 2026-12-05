import type {
  AgentRunResult,
  ConnectorInput,
  ExternalAgentConnector,
  ProposalDraft,
  SelectionInfo,
  WordoraAgent,
} from '@wordora/agent-sdk'
import { applyOperations, cloneDocument, type ApplyResult, type DocumentOperation, type WordoraDocument } from '@wordora/document-model'
import { PermissionRegistry, type Permission } from '@wordora/permissions'
import { createId, WordoraError } from '@wordora/shared'
import { snapshotFrom } from './agents'

export interface AuditEvent {
  id: string
  at: string
  agentId: string
  action: string
  detail: string
  documentId?: string
}

export interface StoredProposal {
  id: string
  agentId: string
  documentId: string
  title: string
  summary: string
  operations: DocumentOperation[]
  status: 'pending' | 'accepted' | 'rejected'
  createdAt: string
}

export interface RunOutcome extends AgentRunResult {
  status: 'completed' | 'blocked'
  proposal?: StoredProposal
  dropped: string[]
}

const MAX_OPERATIONS = 30

export class AgentRuntime {
  readonly audit: AuditEvent[] = []
  private readonly proposals = new Map<string, StoredProposal>()
  private readonly undo = new Map<string, WordoraDocument[]>()

  constructor(
    private readonly permissions: PermissionRegistry,
    private readonly agents: WordoraAgent[],
    private readonly connector?: ExternalAgentConnector,
  ) {}

  listAgents(): WordoraAgent[] {
    return this.agents
  }

  register(agent: WordoraAgent): void {
    if (this.agents.some((item) => item.manifest.id === agent.manifest.id)) return
    this.agents.push(agent)
  }

  async run(options: {
    agentId: string
    document: WordoraDocument
    selection: SelectionInfo | null
    prompt: string
  }): Promise<RunOutcome> {
    const agent = this.agents.find((item) => item.manifest.id === options.agentId)
    if (!agent) throw new WordoraError('unknown-agent', 'That agent is not registered.')
    if (agent.manifest.connector.kind !== 'builtin') {
      if (!this.connector) {
        this.record(agent.manifest.id, 'blocked', 'Remote connectors are not available in the browser.', options.document.id)
        return {
          status: 'blocked',
          message: `${agent.manifest.name} needs the desktop or API host. The page does not call external agents, so credentials never enter the browser.`,
          dropped: [],
        }
      }
      return this.runConnector(agent, options)
    }
    const dropped: string[] = []
    const pending: { draft: ProposalDraft | null } = { draft: null }
    const host = {
      allows: (permission: Permission) => this.permissions.has(agent.manifest.id, options.document.id, permission),
      readSelection: async () => {
        this.assert(agent.manifest.id, options.document.id, 'selection:read')
        this.record(agent.manifest.id, 'read-selection', 'Read the current selection.', options.document.id)
        return options.selection ? cloneDocument(options.selection) : null
      },
      readDocument: async () => {
        this.assert(agent.manifest.id, options.document.id, 'document:read')
        this.record(agent.manifest.id, 'read-document', 'Read the active document.', options.document.id)
        return snapshotFrom(options.document)
      },
      readDocumentText: async () => {
        this.assert(agent.manifest.id, options.document.id, 'document:read')
        this.record(agent.manifest.id, 'read-document', 'Read the document text.', options.document.id)
        return snapshotFrom(options.document).text
      },
      propose: (next: ProposalDraft) => {
        pending.draft = next
      },
    }
    const result = await agent.run({ prompt: options.prompt, documentId: options.document.id }, host)
    const draft = pending.draft
    if (!draft) return { ...result, status: 'completed', dropped }
    const proposal = this.storeProposal(agent.manifest.id, options.document.id, draft, dropped)
    return { ...result, status: 'completed', proposal, dropped }
  }

  accept(proposalId: string, document: WordoraDocument): ApplyResult {
    const proposal = this.proposals.get(proposalId)
    if (!proposal || proposal.status !== 'pending') throw new WordoraError('proposal-missing', 'That suggestion is no longer available.')
    const stack = this.undo.get(proposal.documentId) ?? []
    stack.push(cloneDocument(document))
    this.undo.set(proposal.documentId, stack.slice(-20))
    const applied = applyOperations(document, proposal.operations)
    proposal.status = 'accepted'
    this.record(proposal.agentId, 'accept', proposal.title, proposal.documentId)
    return applied
  }

  reject(proposalId: string): void {
    const proposal = this.proposals.get(proposalId)
    if (!proposal || proposal.status !== 'pending') return
    proposal.status = 'rejected'
    this.record(proposal.agentId, 'reject', proposal.title, proposal.documentId)
  }

  undoAgentChange(documentId: string): WordoraDocument | null {
    const stack = this.undo.get(documentId)
    return stack?.pop() ?? null
  }

  private async runConnector(agent: WordoraAgent, options: { document: WordoraDocument; selection: SelectionInfo | null; prompt: string }): Promise<RunOutcome> {
    const connector = this.connector
    if (!connector) return { status: 'blocked', message: 'No connector is configured.', dropped: [] }
    const canRead = this.permissions.has(agent.manifest.id, options.document.id, 'document:read')
    const input: ConnectorInput = {
      agentId: agent.manifest.id,
      prompt: options.prompt,
      documentId: options.document.id,
      snapshot: canRead ? snapshotFrom(options.document) : null,
      selection: this.permissions.has(agent.manifest.id, options.document.id, 'selection:read') && options.selection ? cloneDocument(options.selection) : null,
      credentialHandle: `handle:${agent.manifest.id}`,
    }
    this.assertNoSecret(input)
    const output = await connector.run(input)
    const dropped: string[] = []
    const proposal = this.storeProposal(
      agent.manifest.id,
      options.document.id,
      { title: agent.manifest.name, summary: output.message, operations: output.operations },
      dropped,
    )
    return { status: 'completed', message: output.message, proposal, dropped }
  }

  private storeProposal(agentId: string, documentId: string, draft: ProposalDraft, dropped: string[]): StoredProposal {
    const allowed: DocumentOperation[] = []
    for (const operation of draft.operations.slice(0, MAX_OPERATIONS)) {
      const permission = permissionFor(operation)
      if (!this.permissions.has(agentId, documentId, permission)) {
        dropped.push(`${operation.type} needs ${permission}`)
        continue
      }
      allowed.push(operation)
    }
    if (draft.operations.length > MAX_OPERATIONS) dropped.push(`Stopped after ${MAX_OPERATIONS} operations.`)
    const proposal: StoredProposal = {
      id: createId('proposal'),
      agentId,
      documentId,
      title: draft.title,
      summary: draft.summary,
      operations: allowed,
      status: 'pending',
      createdAt: new Date().toISOString(),
    }
    this.proposals.set(proposal.id, proposal)
    this.record(agentId, 'propose', draft.title, documentId)
    return proposal
  }

  private assert(agentId: string, documentId: string, permission: Permission) {
    if (!this.permissions.has(agentId, documentId, permission)) {
      throw new WordoraError('permission-denied', `${agentId} is not allowed to ${permission}.`)
    }
  }

  private assertNoSecret(input: ConnectorInput) {
    const serialized = JSON.stringify(input)
    if (/"apiKey"|"token"|"secret"|"password"/.test(serialized)) {
      throw new WordoraError('secret-leak', 'A connector request included secret material and was refused.')
    }
  }

  private record(agentId: string, action: string, detail: string, documentId?: string) {
    this.audit.push({ id: createId('audit'), at: new Date().toISOString(), agentId, action, detail, documentId })
  }
}

function permissionFor(operation: DocumentOperation): Permission {
  switch (operation.type) {
    case 'replace-text':
      return 'text:replace'
    case 'insert-text':
      return 'text:insert'
    case 'format-text':
      return 'text:format'
    case 'add-comment':
      return 'comment:add'
    case 'update-section':
      return 'section:create'
    case 'insert-blocks':
    case 'replace-block':
      if (operation.blocks.some((block) => block.type === 'table')) return 'table:insert'
      if (operation.blocks.some((block) => block.type === 'image')) return 'image:insert'
      return 'text:insert'
    default: {
      const exhaustive: never = operation
      return exhaustive
    }
  }
}
