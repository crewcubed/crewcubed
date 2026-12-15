// For spike S2 only (docs/crew-cubed/chief-powers.md, "Token"): makes one token for one workspace and prints
// the Redis command that stores it. It writes nothing itself; run the command in the Upstash console.
// Usage: node scripts/chief-token.mjs <workspaceId>
import { createHash, randomBytes } from 'node:crypto'

const workspaceId = Number(process.argv[2])
if (!Number.isInteger(workspaceId) || workspaceId <= 0) {
    console.error('Usage: node scripts/chief-token.mjs <workspaceId>')
    process.exit(1)
}
const token = randomBytes(32).toString('base64url')
const key = `chieftok:v1:${createHash('sha256').update(token).digest('hex')}`
console.log(`Token (goes in Chief's Vault as part of the URL, nowhere else):\n  ${token}`)
console.log(`URL:\n  https://service.crewcubed.com/mcp/v1/${token}`)
console.log(`Redis command:\n  SET ${key} '{"workspaceId":${workspaceId}}'`)
