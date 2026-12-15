import { CREW_CUBED_SERVICE_STATUS, type CrewCubedServiceErrorCode } from '@rerun/contracts'

export class ServiceError extends Error {
    constructor(
        readonly code: CrewCubedServiceErrorCode,
        message: string,
    ) {
        super(message)
    }
}

const NO_STORE = { 'cache-control': 'no-store' }

export function errorResponse(err: unknown): Response {
    if (err instanceof ServiceError) return Response.json({ error: { code: err.code, message: err.message } }, { status: CREW_CUBED_SERVICE_STATUS[err.code], headers: NO_STORE })
    console.error('[crew-cubed-service] unexpected', err instanceof Error ? err.message : 'unknown')
    return Response.json({ error: { code: 'hubUnavailable', message: 'Crew Cubed could not reach your workspace. Try again in a moment.' } }, { status: 503, headers: NO_STORE })
}

export const jsonResponse = (body: unknown, status = 200): Response => (body === undefined ? new Response(null, { status: 204, headers: NO_STORE }) : Response.json(body, { status, headers: NO_STORE }))
