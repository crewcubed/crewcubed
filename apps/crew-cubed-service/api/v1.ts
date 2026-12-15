import { handle } from '../lib/router.js'

const respond = (req: Request) => handle(req, process.env)

export const GET = respond
export const POST = respond
export const PUT = respond
export const PATCH = respond
export const DELETE = respond
