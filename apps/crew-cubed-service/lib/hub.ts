// The only code that holds the organization key. Every call is an operation of the hub's organization
// API, and the app's endpoints may reach only the operations listed in APP_OPERATIONS.
import { ORGANIZATION_API_BASE, organizationApi } from '@rerun/contracts'

import { ServiceError } from './errors.js'

export type OrgOperation = keyof typeof organizationApi

export const APP_OPERATIONS = ['getWorkspace', 'listTemplates', 'installTemplates', 'listBoxes', 'createBoxes', 'renameBox', 'deleteBox', 'updateCoworker', 'createTemplate', 'listTeam', 'listCoworkerImages'] as const satisfies readonly OrgOperation[]
export type AppOperation = (typeof APP_OPERATIONS)[number]

export type HubConfig = { origin: string; orgKey: string; fetch?: typeof fetch }

type CallInput = { params?: Record<string, string | number>; query?: Record<string, string>; body?: unknown }

export type OrgCall = (operation: AppOperation, input?: CallInput) => Promise<unknown>

export function orgClient(config: HubConfig): OrgCall {
    const send = config.fetch ?? fetch
    return async (operation, input = {}) => {
        if (!(APP_OPERATIONS as readonly string[]).includes(operation)) throw new Error(`Operation not allowed: ${operation}`)
        const op = organizationApi[operation] as { method: string; path: string }
        const path = op.path.replace(/\{(\w+)\}/g, (_, name: string) => {
            const value = input.params?.[name]
            if (value === undefined) throw new Error(`Missing ${name}`)
            return encodeURIComponent(String(value))
        })
        const url = new URL(path.startsWith(ORGANIZATION_API_BASE) ? path : `${ORGANIZATION_API_BASE}${path}`, config.origin)
        for (const [name, value] of Object.entries(input.query ?? {})) url.searchParams.set(name, value)
        const res = await send(url, {
            method: op.method,
            headers: { authorization: `Bearer ${config.orgKey}`, ...(input.body === undefined ? {} : { 'content-type': 'application/json' }) },
            body: input.body === undefined ? undefined : JSON.stringify(input.body),
            signal: AbortSignal.timeout(20_000),
        })
        if (res.status === 204) return undefined
        const data: unknown = await res.json().catch(() => null)
        if (res.ok) return data
        if (res.status === 404) throw new HubNotFound(data)
        throw new ServiceError('hubUnavailable', hubMessage(data) ?? 'Crew Cubed could not reach your workspace. Try again in a moment.')
    }
}

export class HubNotFound extends Error {
    constructor(readonly answer: unknown) {
        super('Not found')
    }
}

export function hubMessage(data: unknown): string | undefined {
    if (data && typeof data === 'object' && 'error' in data) {
        const error = (data as { error: unknown }).error
        if (typeof error === 'string') return error
        if (error && typeof error === 'object' && 'message' in error && typeof error.message === 'string') return error.message
    }
    return undefined
}
