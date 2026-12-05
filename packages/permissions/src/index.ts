export const PERMISSIONS = [
  'selection:read',
  'document:read',
  'library:read',
  'text:insert',
  'text:replace',
  'text:format',
  'table:insert',
  'image:insert',
  'comment:add',
  'section:create',
  'document:export',
  'external:invoke',
] as const

export type Permission = (typeof PERMISSIONS)[number]

export function isPermission(value: string): value is Permission {
  return (PERMISSIONS as readonly string[]).includes(value)
}

const CONSEQUENTIAL = new Set<Permission>([
  'text:insert',
  'text:replace',
  'text:format',
  'table:insert',
  'image:insert',
  'comment:add',
  'section:create',
  'document:export',
  'external:invoke',
])

export function isConsequential(permission: Permission): boolean {
  return CONSEQUENTIAL.has(permission)
}

export class PermissionRegistry {
  private readonly grants = new Map<string, Set<Permission>>()

  grant(agentId: string, documentId: string, permissions: Permission[]): void {
    const key = this.key(agentId, documentId)
    const existing = this.grants.get(key) ?? new Set<Permission>()
    for (const permission of permissions) existing.add(permission)
    this.grants.set(key, existing)
  }

  revoke(agentId: string, documentId: string, permission?: Permission): void {
    const key = this.key(agentId, documentId)
    if (!permission) {
      this.grants.delete(key)
      return
    }
    this.grants.get(key)?.delete(permission)
  }

  has(agentId: string, documentId: string, permission: Permission): boolean {
    return Boolean(this.grants.get(this.key(agentId, documentId))?.has(permission) || this.grants.get(this.key(agentId, '*'))?.has(permission))
  }

  granted(agentId: string, documentId: string): Permission[] {
    const specific = this.grants.get(this.key(agentId, documentId)) ?? new Set<Permission>()
    const global = this.grants.get(this.key(agentId, '*')) ?? new Set<Permission>()
    return [...new Set([...specific, ...global])]
  }

  private key(agentId: string, documentId: string): string {
    return `${agentId}::${documentId}`
  }
}
