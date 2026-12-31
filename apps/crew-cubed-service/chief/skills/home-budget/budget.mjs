#!/usr/bin/env node
// [CREW-CUBED] The household budget book a Home Crew Member keeps (docs/crew-cubed/home-budget.md). It runs the
// open-source Actual Budget server (MIT) as it is published, on the workspace's own machine, and talks to it with
// Actual's own API. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Run from the Crew Member's files folder: node budget.mjs <command>. Everything it keeps is in ./budget.
import { execFileSync, spawn } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { chmodSync, existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

// Both packages are released together: one version for the two.
const ACTUAL_VERSION = '26.12.0'
const PORT = 5006
const SERVER = `http://127.0.0.1:${PORT}`
const BOOK = 'Household'
const STARTING_CATEGORIES = ['Housing', 'Utilities', 'Groceries', 'Eating out', 'Transport', 'Health', 'Kids', 'Subscriptions', 'Fun', 'Savings', 'Other']

export const toCents = text => {
    const amount = Number(String(text).replace(/[,$\s]/g, ''))
    if (!Number.isFinite(amount)) throw new Error(`"${text}" is not an amount.`)
    return Math.round(amount * 100)
}
export const money = cents => `${cents < 0 ? '-' : ''}${(Math.abs(cents) / 100).toFixed(2)}`
const isMonth = text => /^\d{4}-(0[1-9]|1[0-2])$/.test(text ?? '')
const isDay = text => /^\d{4}-\d{2}-\d{2}$/.test(text ?? '')

// Rows of a CSV file with a header line, keyed by its lowercased column names. Quoted cells may hold commas.
export function parseCsv(text) {
    const rows = []
    let [row, cell, quoted] = [[], '', false]
    for (let at = 0; at < text.length; at++) {
        const char = text[at]
        if (quoted) {
            if (char === '"' && text[at + 1] === '"') [cell, at] = [cell + '"', at + 1]
            else if (char === '"') quoted = false
            else cell += char
        } else if (char === '"') quoted = true
        else if (char === ',') [row, cell] = [[...row, cell], '']
        else if (char === '\n') {
            rows.push([...row, cell])
            ;[row, cell] = [[], '']
        } else if (char !== '\r') cell += char
    }
    if (cell || row.length) rows.push([...row, cell])
    const [header, ...lines] = rows.filter(cells => cells.some(value => value.trim()))
    if (!header) return []
    const names = header.map(name => name.trim().toLowerCase())
    return lines.map(cells => Object.fromEntries(names.map((name, at) => [name, (cells[at] ?? '').trim()])))
}

// What a month came to, from its transactions: every total is added here, never by whoever reads it out.
export function monthSummary(month, transactions, categories, budgeted = {}) {
    const byId = Object.fromEntries(categories.map(category => [category.id, category]))
    const spent = {}
    let [income, uncategorized] = [0, 0]
    // What an account held on its first day is not this month's income, and a move between accounts is neither in nor out.
    for (const { amount, category, transfer_id: transfer, starting_balance_flag: opening } of transactions) {
        if (transfer || opening) continue
        const known = byId[category]
        if (known?.is_income || (!known && amount > 0)) income += amount
        else if (!known) uncategorized += amount
        else spent[known.name] = (spent[known.name] ?? 0) + amount
    }
    const names = [...new Set([...Object.keys(spent), ...Object.keys(budgeted)])]
    const lines = names
        .map(name => ({ category: name, spent: 0 - (spent[name] ?? 0), budget: budgeted[name] ?? null }))
        .sort((a, b) => b.spent - a.spent)
    if (uncategorized) lines.push({ category: 'Not sorted yet', spent: 0 - uncategorized, budget: null })
    const totalSpent = lines.reduce((sum, line) => sum + line.spent, 0)
    return { month, income, totalSpent, left: income - totalSpent, lines }
}

const escapeHtml = text => String(text).replace(/[&<>"']/g, char => `&#${char.charCodeAt(0)};`)

export function reportHtml(summary, accounts) {
    const widest = Math.max(1, ...summary.lines.map(line => Math.max(line.spent, line.budget ?? 0)))
    const rows = summary.lines
        .map(line => {
            const over = line.budget !== null && line.spent > line.budget
            const bar = `<div class="bar${over ? ' over' : ''}" style="width:${Math.max(0, Math.round((line.spent / widest) * 100))}%"></div>`
            return `<tr><td>${escapeHtml(line.category)}</td><td class="n">${money(line.spent)}</td><td class="n">${line.budget === null ? '' : money(line.budget)}</td><td class="b">${bar}</td></tr>`
        })
        .join('')
    const balances = accounts.map(account => `<tr><td>${escapeHtml(account.name)}</td><td class="n">${money(account.balance)}</td></tr>`).join('')
    return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Budget ${summary.month}</title><style>
body{font:16px/1.5 system-ui,sans-serif;margin:0;padding:24px;background:#f7f5f0;color:#1d1d1f}main{max-width:720px;margin:auto}h1{font-size:24px;margin:0 0 4px}p.sub{color:#666;margin:0 0 20px}
.tiles{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px;margin-bottom:24px}.tile{background:#fff;border-radius:14px;padding:14px}.tile b{display:block;font-size:22px}.tile span{color:#666;font-size:13px}
table{width:100%;border-collapse:collapse;background:#fff;border-radius:14px;overflow:hidden;margin-bottom:24px}th,td{text-align:left;padding:10px 12px;border-bottom:1px solid #eee;font-size:15px}th{font-size:12px;color:#666;text-transform:none}
td.n,th.n{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}td.b{width:35%}.bar{height:10px;border-radius:5px;background:#2b8cf0;min-width:2px}.bar.over{background:#d92b2b}
@media(max-width:520px){td.b,th.b{display:none}body{padding:14px}}
</style></head><body><main><h1>Budget for ${summary.month}</h1><p class="sub">From your household budget book.</p>
<div class="tiles"><div class="tile"><span>Money in</span><b>${money(summary.income)}</b></div><div class="tile"><span>Money out</span><b>${money(summary.totalSpent)}</b></div><div class="tile"><span>Left over</span><b>${money(summary.left)}</b></div></div>
<table><thead><tr><th>Category</th><th class="n">Spent</th><th class="n">Budget</th><th class="b"></th></tr></thead><tbody>${rows || '<tr><td colspan="4">Nothing recorded this month yet.</td></tr>'}</tbody></table>
<table><thead><tr><th>Account</th><th class="n">Balance</th></tr></thead><tbody>${balances}</tbody></table></main></body></html>`
}

const home = () => resolve(process.env.BUDGET_HOME ?? 'budget')
const answers = async () => {
    try {
        return (await fetch(`${SERVER}/info`, { signal: AbortSignal.timeout(2000) })).ok
    } catch {
        return false
    }
}

// The machine keeps no background services, so the server is started whenever it is not answering.
async function start() {
    if (await answers()) return 'already running'
    const dir = home()
    const log = openSync(join(dir, 'server.log'), 'a')
    const child = spawn(process.execPath, ['build/app.js'], {
        cwd: join(dir, 'node_modules/@actual-app/sync-server'),
        env: { ...process.env, PORT: String(PORT), ACTUAL_DATA_DIR: join(dir, 'data') },
        detached: true,
        stdio: ['ignore', log, log],
    })
    child.unref()
    for (let tries = 0; tries < 40; tries++) {
        if (await answers()) return 'started'
        await new Promise(done => setTimeout(done, 250))
    }
    throw new Error('The budget server did not start. See budget/server.log.')
}

const password = () => readFileSync(join(home(), '.password'), 'utf8').trim()

async function book(work) {
    if (!existsSync(join(home(), '.password'))) throw new Error('The budget book is not set up yet. Run: node budget.mjs setup')
    await start()
    mkdirSync(join(home(), 'cache'), { recursive: true })
    const api = createRequire(join(home(), 'package.json'))('@actual-app/api')
    await api.init({ dataDir: join(home(), 'cache'), serverURL: SERVER, password: password() })
    try {
        const local = async () => (await api.getBudgets()).find(budget => budget.id && budget.name === BOOK)
        if (!(await local())) {
            const remote = (await api.getBudgets()).find(budget => budget.state === 'remote' && budget.name === BOOK)
            if (remote) await api.downloadBudget(remote.groupId)
            else await api.internal.send('create-budget', { budgetName: BOOK, avoidUpload: false })
        }
        await api.loadBudget((await local()).id)
        await api.sync()
        const result = await work(api)
        await api.sync()
        return result
    } finally {
        await api.shutdown()
    }
}

const named = (list, name, what) => {
    const found = list.find(item => item.name.toLowerCase() === String(name ?? '').toLowerCase())
    if (!found) throw new Error(`No ${what} named "${name}". There ${list.length === 1 ? 'is' : 'are'}: ${list.map(item => item.name).join(', ') || 'none yet'}.`)
    return found
}

async function addCategory(api, name) {
    const groups = await api.getCategoryGroups()
    const group = groups.find(one => one.name === BOOK)?.id ?? (await api.createCategoryGroup({ name: BOOK, is_income: false }))
    return api.createCategory({ name, group_id: group, is_income: false })
}

async function monthOf(api, month) {
    const [accounts, categories] = [await api.getAccounts(), await api.getCategories()]
    const transactions = (await Promise.all(accounts.filter(account => !account.closed).map(account => api.getTransactions(account.id, `${month}-01`, `${month}-31`)))).flat()
    const budgeted = {}
    try {
        for (const group of (await api.getBudgetMonth(month)).categoryGroups ?? []) for (const category of group.categories ?? []) if (category.budgeted) budgeted[category.name] = category.budgeted
    } catch {
        // A month nobody set a budget for has none to read.
    }
    const balances = await Promise.all(accounts.filter(account => !account.closed).map(async account => ({ name: account.name, balance: await api.getAccountBalance(account.id) })))
    return { summary: monthSummary(month, transactions, categories, budgeted), accounts: balances }
}

const flags = args => Object.fromEntries(args.flatMap((arg, at) => (arg.startsWith('--') ? [[arg.slice(2), args[at + 1]]] : [])))

const COMMANDS = {
    async setup() {
        const dir = home()
        mkdirSync(join(dir, 'data'), { recursive: true })
        if (!existsSync(join(dir, 'package.json'))) writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'budget-book', private: true }))
        if (!existsSync(join(dir, 'node_modules/@actual-app/api')))
            execFileSync('npm', ['install', '--no-audit', '--no-fund', '--omit=dev', `@actual-app/sync-server@${ACTUAL_VERSION}`, `@actual-app/api@${ACTUAL_VERSION}`], { cwd: dir, stdio: 'inherit' })
        await start()
        if (!existsSync(join(dir, '.password'))) {
            const secret = randomBytes(16).toString('hex')
            const made = await fetch(`${SERVER}/account/bootstrap`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ password: secret }) })
            if (!made.ok) throw new Error(`The budget server refused its password (${made.status}).`)
            writeFileSync(join(dir, '.password'), secret, { mode: 0o600 })
            chmodSync(join(dir, '.password'), 0o600)
        }
        return book(async api => {
            const have = new Set((await api.getCategories()).map(category => category.name))
            for (const name of STARTING_CATEGORIES) if (!have.has(name)) await addCategory(api, name)
            return { ready: true, book: BOOK, categories: (await api.getCategories()).filter(category => !category.is_income).map(category => category.name) }
        })
    },
    status: async () => ({ setUp: existsSync(join(home(), '.password')), running: await answers() }),
    start: async () => ({ server: await start() }),
    accounts: () => book(async api => Promise.all((await api.getAccounts()).filter(account => !account.closed).map(async account => ({ name: account.name, balance: money(await api.getAccountBalance(account.id)) })))),
    'add-account': ([name, balance = '0']) => book(async api => ({ added: name, id: await api.createAccount({ name, type: 'checking', offbudget: false }, toCents(balance)) })),
    categories: () => book(async api => (await api.getCategories()).map(category => ({ name: category.name, for: category.is_income ? 'money in' : 'money out' }))),
    'add-category': ([name]) => book(async api => ({ added: name, id: await addCategory(api, name) })),
    add: args =>
        book(async api => {
            const { account, date, amount, payee, category, notes } = flags(args)
            if (!isDay(date)) throw new Error('--date is YYYY-MM-DD.')
            const into = named(await api.getAccounts(), account, 'account')
            const categories = await api.getCategories()
            // Money in with no category is income: filed under a spending category it would read as money spent.
            const sorted = category ? named(categories, category, 'category') : toCents(amount) > 0 ? categories.find(one => one.is_income) : undefined
            await api.addTransactions(into.id, [{ account: into.id, date, amount: toCents(amount), payee_name: payee, category: sorted?.id, notes }], { learnCategories: false, runTransfers: false })
            return { added: { account: into.name, date, amount: money(toCents(amount)), payee, category: sorted?.name ?? null } }
        }),
    import: ([account, file]) =>
        book(async api => {
            const into = named(await api.getAccounts(), account, 'account')
            const categories = await api.getCategories()
            const rows = parseCsv(readFileSync(resolve(file), 'utf8'))
            const unknown = [...new Set(rows.map(row => row.category).filter(name => name && !categories.some(category => category.name.toLowerCase() === name.toLowerCase())))]
            const transactions = rows.map(row => {
                if (!isDay(row.date)) throw new Error(`A row has the date "${row.date}": dates are YYYY-MM-DD.`)
                const sorted = categories.find(category => category.name.toLowerCase() === (row.category ?? '').toLowerCase())?.id
                // The same row read twice is the same transaction: Actual skips one it already holds.
                const imported_id = createHash('sha256').update([into.id, row.date, row.amount, row.payee, row.notes].join('|')).digest('hex').slice(0, 32)
                return { account: into.id, date: row.date, amount: toCents(row.amount), payee_name: row.payee || undefined, category: sorted, notes: row.notes || undefined, imported_id }
            })
            const { added = [], updated = [] } = (await api.importTransactions(into.id, transactions)) ?? {}
            return { read: rows.length, added: added.length, alreadyThere: rows.length - added.length - updated.length, categoriesNotFound: unknown }
        }),
    transactions: ([month]) =>
        book(async api => {
            if (!isMonth(month)) throw new Error('The month is YYYY-MM.')
            const [accounts, categories, payees] = [await api.getAccounts(), await api.getCategories(), await api.getPayees()]
            const nameOf = list => Object.fromEntries(list.map(item => [item.id, item.name]))
            const [category, payee] = [nameOf(categories), nameOf(payees)]
            const rows = await Promise.all(accounts.filter(account => !account.closed).map(async account => (await api.getTransactions(account.id, `${month}-01`, `${month}-31`)).map(row => ({ id: row.id, account: account.name, date: row.date, amount: money(row.amount), payee: payee[row.payee] ?? null, category: category[row.category] ?? null, notes: row.notes ?? null }))))
            return rows.flat().sort((a, b) => a.date.localeCompare(b.date))
        }),
    'set-category': ([id, category]) =>
        book(async api => {
            const sorted = named(await api.getCategories(), category, 'category')
            await api.updateTransaction(id, { category: sorted.id })
            return { changed: id, category: sorted.name }
        }),
    remove: ([id]) =>
        book(async api => {
            await api.deleteTransaction(id)
            return { removed: id }
        }),
    'set-budget': ([month, category, amount]) =>
        book(async api => {
            if (!isMonth(month)) throw new Error('The month is YYYY-MM.')
            const sorted = named(await api.getCategories(), category, 'category')
            await api.setBudgetAmount(month, sorted.id, toCents(amount))
            return { month, category: sorted.name, budget: money(toCents(amount)) }
        }),
    month: ([month]) =>
        book(async api => {
            if (!isMonth(month)) throw new Error('The month is YYYY-MM.')
            const { summary, accounts } = await monthOf(api, month)
            const show = line => ({ ...line, spent: money(line.spent), budget: line.budget === null ? null : money(line.budget) })
            return { month, moneyIn: money(summary.income), moneyOut: money(summary.totalSpent), leftOver: money(summary.left), categories: summary.lines.map(show), accounts: accounts.map(account => ({ ...account, balance: money(account.balance) })) }
        }),
    report: ([month]) =>
        book(async api => {
            if (!isMonth(month)) throw new Error('The month is YYYY-MM.')
            const { summary, accounts } = await monthOf(api, month)
            mkdirSync(resolve('published'), { recursive: true })
            const file = join('published', `budget-${month}.html`)
            writeFileSync(resolve(file), reportHtml(summary, accounts))
            return { page: file, moneyIn: money(summary.income), moneyOut: money(summary.totalSpent), leftOver: money(summary.left) }
        }),
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
    const [command, ...args] = process.argv.slice(2)
    const run = COMMANDS[command]
    if (!run) {
        console.error(`Commands: ${Object.keys(COMMANDS).join(', ')}`)
        process.exit(2)
    }
    run(args).then(
        result => console.log(JSON.stringify(result, null, 2)),
        err => {
            console.error(`Could not do it: ${err instanceof Error ? err.message : err}`)
            process.exit(1)
        },
    )
}
