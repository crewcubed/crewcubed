import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

import { actionIdIn, actionResultOf, discoverActionId, encodeArgs, HUB_ACTIONS } from './hub-actions.js'

const REPO = resolve(__dirname, '../../..')
const rerunFile = (path: string) => readFileSync(resolve(REPO, path), 'utf8')

// Copied from the hub's public script on 2026-12-15 (app.crewcubed.com, chunk 0dbzhpe6b3f2-.js).
const LIVE_SCRIPT = 'let ay=(0,p.createServerReference)("605109da0e11e6be18bf15ef45e5396e42ddc16178",p.callServer,void 0,p.findSourceMapURL,"markServiceAuthorizedAction"),ak=(0,p.createServerReference)("60d38aa",p.callServer,void 0,p.findSourceMapURL,"other")'

describe("Rerun's side still matches what the service calls", () => {
    it('defines each action with the arguments and answer the service uses', () => {
        const source = rerunFile(HUB_ACTIONS.markServiceAuthorized.source)
        expect(source.startsWith("'use server'")).toBe(true)
        expect(source).toMatch(/export async function markServiceAuthorizedAction\(agentId: string, key: string\): Promise<\{ success: boolean \}>/)
        const vault = rerunFile(HUB_ACTIONS.markVaultEntryAuthorized.source)
        expect(vault.startsWith("'use server'")).toBe(true)
        expect(vault).toMatch(/export async function markVaultEntryAuthorizedAction\(itemId: string\): Promise<Result<VaultItemSummary>>/)
        expect(vault).toMatch(/type Result<T> = \{ ok: true; result: T \} \| ActionFailure/)
        expect(source).toMatch(/export async function getServiceDetailsAction\(agentId: string, key: string\): Promise<ServiceDetails \| null>/)
        expect(rerunFile('apps/ui/lib/services/types.ts')).toMatch(/oauth\?: OAuthTarget[\s\S]*export type OAuthTarget = \{ serverName: string; url: string \}|export type OAuthTarget = \{ serverName: string; url: string \}/)
        expect(rerunFile('apps/ui/components/services/service-setup-driver.tsx')).toContain('getServiceDetailsAction')
        const share = rerunFile(HUB_ACTIONS.createAgentShare.source)
        expect(share.startsWith("'use server'")).toBe(true)
        expect(share).toMatch(/export async function createAgentShareAction\(input: unknown\): Promise<ActionResult<AgentShareLink>>/)
        expect(rerunFile('packages/contracts/src/agent-share.ts')).toMatch(/agentShareLinkSchema = z\.object\(\{[\s\S]*?url: z\.[\s\S]*?warnings: z\.array\(z\.string\(\)\)[\s\S]*?reused: z\.boolean\(\)/)
        const contract = rerunFile('packages/contracts/src/agent-share.ts')
        expect(share + contract).toMatch(/createInputSchema = z\.object\(\{ agentId: z\.string\(\)\.uuid\(\), include: agentShareIncludeSchema \}\)|teamShareLinkRequestSchema = z\.object\(\{ agentIds: z\.array\(z\.uuid\(\)\)\.min\(1\)[^\n]*include: agentShareIncludeSchema \}\)/)
        expect(share).toMatch(/export async function getSharedAgentAction\(token: string\): Promise<(AgentSharePreview|SharedCoworkers) \| null>/)
        expect(share).toMatch(/No session at all: the token is the capability/)
        expect(share).toContain('const installInputSchema = z.object({\n    token: z.string().min(1).max(64),\n    spaceId: z.string().uuid(),')
        expect(share).toMatch(/export type InstallSharedAgentResult = \(\{ ok: true; agents: IsoAgent\[\] \} & AgentShareInstallOutcome\) \| ActionFailure/)
        expect(rerunFile('apps/ui/lib/agents/share-install.ts')).toMatch(/export type AgentShareInstallOutcome = \{ (agentId: string; agentName: string; inactive: boolean|agentIds: string\[\]; names: string\[\]; inactive: number); /)
        expect(rerunFile('apps/ui/lib/agents/share-read.ts')).toMatch(/sourceAgentId: string \| null|coworkers: \{ agentId: string \| null; name: string \}\[\]/)
        expect(share).toMatch(/export async function listAgentSharesAction\(\): Promise<ActionResult<\{ shares: WorkspaceShare\[\] \}>>/)
        expect(share).toMatch(/export async function revokeAgentShareAction\(shareId: string\): Promise<ActionResult<object>>/)
        expect(rerunFile('packages/contracts/src/agent-share.ts')).toMatch(/memories: z\.boolean\(\)\.default\(false\),\s*database: z\.boolean\(\)\.default\(false\),\s*files: z\.boolean\(\)\.default\(true\),/)
    })

    it('uploads and takes off a picture of a Crew Member as the web page does', () => {
        const pictures = rerunFile(HUB_ACTIONS.uploadCoworkerImage.source)
        expect(pictures.startsWith("'use server'")).toBe(true)
        expect(pictures).toMatch(/type LookResult = \{ ok: true; look: CoworkerLook \| null \} \| ActionFailure/)
        expect(pictures).toMatch(/export async function uploadCoworkerImageAction\(agentId: string, form: FormData\): Promise<LookResult>/)
        expect(pictures).toContain("form.get('image')")
        expect(pictures).toMatch(/export async function wearCoworkerImageAction\(agentId: string, imageId: string \| null\): Promise<LookResult>/)
        expect(pictures.match(/assertPermissionOnAgent\(agentId, 'coworkers\.edit'\)/g)).toHaveLength(2)
    })

    it('saves the name, picture and time zone of a workspace as Settings, General does', () => {
        const source = rerunFile(HUB_ACTIONS.updateWorkspace.source)
        expect(source.startsWith("'use server'")).toBe(true)
        expect(source).toMatch(/export async function updateWorkspaceAction\(formData: FormData\): Promise<ActionResult>/)
        expect(source).toContain("requirePermission('workspace.settings', 'adminOnlySettings')")
        expect(source.match(/formData\.get\('(\w+)'\)/g)).toEqual(expect.arrayContaining(["formData.get('name')", "formData.get('timezone')"]))
        expect(source).toMatch(/if \(timezone\) await applyAgentTimezone/)
        expect(source).toContain('readWorkspaceLogo(formData, workspace.id)')
        expect(rerunFile('apps/ui/lib/workspace/read-logo.ts')).toContain("formData.get('logoFile')")
    })

    it("reads the person's bearer token and workspace header in a server action, as for an API route", () => {
        const server = rerunFile('apps/ui/supabase/server.ts')
        expect(server).toMatch(/export async function getRequestAccessToken[\s\S]*?get\('authorization'\)/)
        expect(server).toMatch(/export async function getRequestWorkspaceId/)
    })

    it('runs on the Next.js major the id and answer formats were read from', () => {
        const next = (JSON.parse(rerunFile('apps/ui/package.json')) as { dependencies: Record<string, string> }).dependencies.next
        expect(next?.replace(/^[^\d]*/, '').split('.')[0]).toBe('16')
    })
})

describe('the arguments of an action', () => {
    it('writes plain values as JSON, and a form as the fields React reads back', () => {
        expect(encodeArgs(['$a', { b: null }])).toBe('["$$a",{"b":null}]')
        const form = new FormData()
        form.append('image', new Blob(['x'], { type: 'image/png' }), 'cube.png')
        const body = encodeArgs(['member', form]) as FormData
        expect(body.get('0')).toBe('["member","$K1"]')
        expect((body.get('_1_image') as File).name).toBe('cube.png')
    })
})

// The reader the hub itself runs, out of the Next.js its web app installs: only that proves a form arrives.
const NEXT = resolve(REPO, 'apps/ui/node_modules/next/dist/compiled')
const READ_AS_THE_HUB = `
const { decodeReplyFromBusboy } = require('${NEXT}/react-server-dom-turbopack/server.node')
const busboy = require('${NEXT}/busboy')({ headers: { 'content-type': process.argv[1] } })
const reply = decodeReplyFromBusboy(busboy, {})
process.stdin.pipe(busboy)
reply.then(async ([member, form]) => {
    const image = form.get('image')
    console.log(JSON.stringify({ member, isFile: image instanceof File, name: image?.name, type: image?.type, text: await image?.text() }))
})`

describe.skipIf(!existsSync(NEXT))('a form read by the hub', () => {
    it('arrives with its picture', async () => {
        const form = new FormData()
        form.append('image', new Blob(['the picture'], { type: 'image/png' }), 'cube.png')
        const sent = new Response(encodeArgs(['member', form]) as FormData)
        const read = spawnSync(process.execPath, ['--conditions=react-server', '-e', READ_AS_THE_HUB, sent.headers.get('content-type') as string], { input: Buffer.from(await sent.arrayBuffer()), encoding: 'utf8' })
        expect(read.stderr).toBe('')
        expect(JSON.parse(read.stdout)).toEqual({ member: 'member', isFile: true, name: 'cube.png', type: 'image/png', text: 'the picture' })
    })
})

describe('finding an action in the hub', () => {
    it("reads the id the web app's script references by name", () => {
        expect(actionIdIn(LIVE_SCRIPT, 'markServiceAuthorizedAction')).toBe('605109da0e11e6be18bf15ef45e5396e42ddc16178')
        expect(actionIdIn(LIVE_SCRIPT, 'markService')).toBeNull()
        expect(actionIdIn('nothing here', 'markServiceAuthorizedAction')).toBeNull()
    })

    it("searches every script the hub's page lists, and refuses none or two ids", async () => {
        const hub = (scripts: Record<string, string>) =>
            (async (input: URL | RequestInfo) => {
                const url = new URL(String(input))
                if (url.pathname === '/') return new Response(Object.keys(scripts).map(src => `<script src="${src}"></script>`).join(''))
                return scripts[url.pathname] === undefined ? new Response('', { status: 404 }) : new Response(scripts[url.pathname])
            }) as typeof fetch
        expect(await discoverActionId('https://hub.test', 'markServiceAuthorizedAction', hub({ '/_next/static/chunks/a.js': 'x', '/_next/static/chunks/b.js': LIVE_SCRIPT }))).toBe('605109da0e11e6be18bf15ef45e5396e42ddc16178')
        await expect(discoverActionId('https://hub.test', 'markServiceAuthorizedAction', hub({ '/_next/static/chunks/a.js': 'x' }))).rejects.toMatchObject({ code: 'hubChanged' })
        await expect(discoverActionId('https://hub.test', 'markServiceAuthorizedAction', hub({ '/_next/static/chunks/a.js': LIVE_SCRIPT, '/_next/static/chunks/b.js': LIVE_SCRIPT.replace('605109', '999999') }))).rejects.toMatchObject({ code: 'hubChanged' })
    })
})

describe("reading the action's answer", () => {
    it('follows row 0 to the row that holds the value', () => {
        expect(actionResultOf('0:{"a":"$@1","f":"","b":"build"}\n1:{"success":true}\n')).toEqual({ success: true })
    })

    it('refuses a stream it cannot read', () => {
        expect(() => actionResultOf('<html>')).toThrow()
        expect(() => actionResultOf('0:{"b":"build"}\n')).toThrow()
    })

    it("sends the arguments as React's reply encoding", () => {
        expect(encodeArgs(['c1', 'notion@k3x9ab'])).toBe('["c1","notion@k3x9ab"]')
        expect(encodeArgs(['$x'])).toBe('["$$x"]')
        expect(encodeArgs([{ agentId: '$a', include: { files: false }, list: ['$b', 1, null] }])).toBe('[{"agentId":"$$a","include":{"files":false},"list":["$$b",1,null]}]')
    })
})
