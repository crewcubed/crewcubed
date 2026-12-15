import { handle } from '../../lib/router'

const respond = (req: Request) => handle(req, process.env)

export const GET = respond
export const POST = respond
export const PATCH = respond
export const DELETE = respond
