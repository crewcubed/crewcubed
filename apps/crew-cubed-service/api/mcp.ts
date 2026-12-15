import { handleMcp } from '../lib/mcp.js'

// Chief's tools: /mcp/v1/<token> is rewritten here (vercel.json).
const respond = (req: Request) => handleMcp(req, process.env)

export const POST = respond
export const GET = respond
export const DELETE = respond
