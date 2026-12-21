export type Role = 'developer' | 'counselor' | 'user'

export type Permission =
  | 'dashboard:read'
  | 'questionnaires:read'
  | 'questionnaires:write'
  | 'assignments:read'
  | 'assignments:write'
  | 'responses:write'
  | 'reports:read'
  | 'reports:write'
  | 'messages:read'
  | 'messages:write'
  | 'feedback:read'
  | 'feedback:write'
  | 'admin:read'
  | 'audit:read'

export const ROLE_LABELS: Record<Role, string> = {
  developer: '开发者',
  counselor: '心理咨询师',
  user: '用户',
}

export const ROLE_PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  developer: new Set<Permission>([
    'dashboard:read',
    'questionnaires:read',
    'questionnaires:write',
    'assignments:read',
    'assignments:write',
    'responses:write',
    'reports:read',
    'reports:write',
    'messages:read',
    'messages:write',
    'feedback:read',
    'feedback:write',
    'admin:read',
    'audit:read',
  ]),
  counselor: new Set<Permission>([
    'dashboard:read',
    'questionnaires:read',
    'questionnaires:write',
    'assignments:read',
    'assignments:write',
    'reports:read',
    'reports:write',
    'messages:read',
    'messages:write',
    'feedback:read',
    'feedback:write',
  ]),
  user: new Set<Permission>([
    'dashboard:read',
    'questionnaires:read',
    'responses:write',
    'reports:read',
    'messages:read',
    'messages:write',
    'feedback:write',
  ]),
}

export function hasPermission(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].has(permission)
}
