import type { DocumentOperation, WordoraDocument } from '@wordora/document-model'
import { PERMISSIONS, type Permission } from '@wordora/permissions'
import { z } from 'zod'

export const permissionSchema = z.enum(PERMISSIONS)

export const agentManifestSchema = z
  .object({
    id: z.string().min(1).max(80).regex(/^[a-z0-9._-]+$/),
    name: z.string().min(1).max(80),
    description: z.string().max(500),
    version: z.string().min(1).max(20),
    permissions: z.array(permissionSchema).max(12),
    connector: z.discriminatedUnion('kind', [
      z.object({ kind: z.literal('builtin') }),
      z.object({ kind: z.literal('rest'), endpoint: z.string().url() }),
      z.object({ kind: z.literal('mcp'), endpoint: z.string().url() }),
    ]),
  })
  .strict()

export type AgentManifest = z.infer<typeof agentManifestSchema>

export function parseAgentManifest(input: unknown): AgentManifest {
  return agentManifestSchema.parse(input)
}

export interface BlockSnapshot {
  id: string
  type: string
  text: string
  styleId?: string
}

export interface DocumentSnapshot {
  id: string
  title: string
  text: string
  blocks: BlockSnapshot[]
  headings: Array<{ id: string; level: number; text: string }>
  tables: Array<{ id: string; rows: string[][] }>
  images: Array<{ id: string; alt: string }>
}

export interface SelectionRange {
  blockId: string
  from: number
  to: number
  text: string
}

export interface SelectionInfo {
  text: string
  anchorBlockId: string | null
  ranges: SelectionRange[]
}

export interface ProposalDraft {
  title: string
  summary: string
  operations: DocumentOperation[]
}

export interface AgentRunInput {
  prompt: string
  documentId: string
}

export interface Finding {
  severity: 'suggestion' | 'warning'
  code: string
  message: string
  blockId?: string
}

export interface AgentRunResult {
  message: string
  findings?: Finding[]
}

export interface AgentHost {
  allows(permission: Permission): boolean
  readSelection(): Promise<SelectionInfo | null>
  readDocument(): Promise<DocumentSnapshot>
  readDocumentText(): Promise<string>
  propose(draft: ProposalDraft): void
}

export interface WordoraAgent {
  manifest: AgentManifest
  run(input: AgentRunInput, host: AgentHost): Promise<AgentRunResult>
}

export function defineAgent(agent: WordoraAgent): WordoraAgent {
  parseAgentManifest(agent.manifest)
  return agent
}

export interface ConnectorInput {
  agentId: string
  prompt: string
  documentId: string
  snapshot: DocumentSnapshot | null
  selection: SelectionInfo | null
  credentialHandle?: string
}

export interface ConnectorOutput {
  message: string
  operations: DocumentOperation[]
}

export interface ExternalAgentConnector {
  run(input: ConnectorInput): Promise<ConnectorOutput>
}

export type { DocumentOperation, Permission, WordoraDocument }
