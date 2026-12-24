import { Acl, Table, StringColumn, ScheduledScript } from '@servicenow/sdk/core'

export const x_sample_luxassess_snapshot = Table({
    name: 'x_sample_luxassess_snapshot',
    label: 'Lux navigation snapshot',
    accessibleFrom: 'package_private',
    basePolicy: 'private',
    allowWebServiceAccess: false,
    createAccessControls: false,
    schema: {
        portal_id: StringColumn({ maxLength: 32, mandatory: true, unique: true }),
        failed_at: StringColumn({ maxLength: 32 }),
        payload: StringColumn({ maxLength: 65000 }),
    },
})

ScheduledScript({
    $id: Now.ID['navigation-refresh'],
    name: 'Lux navigation refresh',
    frequency: 'periodically',
    executionInterval: { hours: 1 },
    executionStart: '2026-01-01 00:00:00',
    active: true,
    script: Now.include('./refresh.js'),
})

Acl({
    $id: Now.ID['snapshot-read'],
    type: 'record',
    table: 'x_sample_luxassess_snapshot',
    operation: 'read',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['snapshot-write'],
    type: 'record',
    table: 'x_sample_luxassess_snapshot',
    operation: 'write',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['snapshot-create'],
    type: 'record',
    table: 'x_sample_luxassess_snapshot',
    operation: 'create',
    roles: ['admin'],
})

Acl({
    $id: Now.ID['snapshot-delete'],
    type: 'record',
    table: 'x_sample_luxassess_snapshot',
    operation: 'delete',
    roles: ['admin'],
})
