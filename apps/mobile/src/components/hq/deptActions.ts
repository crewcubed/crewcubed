// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A Dept. sign's actions on the phone (docs/crew-cubed/crew-hq.md, answer 9): New Dept., Rename and
// Delete go to Rerun's Chief of Staff as an exact instruction (his server tools `create_boxes`,
// `rename_box`, `delete_box` do the change), and his chat opens on his reply; the board reloads on the
// change. Delete asks first. A workspace with no Chief of Staff (a Crew Cubed one) changes them through
// the Crew Cubed service (`service`, docs/crew-cubed/our-chief.md), for its admins only; with neither, a
// sign says to change Depts. in the Crew Cubed desktop app: customers never go to the web app (Jason,
// 2026-12-15, answer 17).

import { Alert } from 'react-native'

import { promptText, showActionSheet } from '@/components/ui/system-dialogs'

export type DeptActionTexts = {
    title: string
    newDept: string
    rename: string
    delete: string
    cancel: string
    newDeptPrompt: string
    renamePrompt: string
    create: string
    save: string
    deleteTitle: string
    deleteBody: string
    askCreate: (name: string) => string
    askRename: (newName: string) => string
    askDelete: string
    noChiefOfStaff: string
    onlyAdmin: string
    ok: string
}

// The Crew Cubed service's Dept. calls, already bound to the person and the board to reload.
export type DeptService = { admin: boolean; create: (name: string) => void; rename: (deptId: string, name: string) => void; remove: (deptId: string) => void }

type Options = { texts: DeptActionTexts; deptId: string; currentName: string; chiefOfStaff: boolean; ask: (text: string) => void; service?: DeptService | null }

const named = (run: (name: string) => void) => (text: string) => {
    const name = text.trim()
    if (name) run(name)
}

const say = (texts: DeptActionTexts, message: string) => Alert.alert(texts.title, message, [{ text: texts.ok }])

// Who makes the change, or why nobody can: the Chief of Staff first, then the service.
function blockedFor({ texts, chiefOfStaff, service }: Pick<Options, 'texts' | 'chiefOfStaff' | 'service'>): string | null {
    if (chiefOfStaff) return null
    if (!service) return texts.noChiefOfStaff
    return service.admin ? null : texts.onlyAdmin
}

export function startNewDept({ texts, chiefOfStaff, ask, service }: Pick<Options, 'texts' | 'chiefOfStaff' | 'ask' | 'service'>) {
    const blocked = blockedFor({ texts, chiefOfStaff, service })
    if (blocked) return say(texts, blocked)
    const create = chiefOfStaff || !service ? (name: string) => ask(texts.askCreate(name)) : service.create
    promptText({ title: texts.newDept, message: texts.newDeptPrompt, submitLabel: texts.create, cancelLabel: texts.cancel, onSubmit: named(create) })
}

export function showDeptActions(options: Options) {
    const { texts, deptId, currentName, chiefOfStaff, ask, service } = options
    const blocked = blockedFor(options)
    if (blocked) return say(texts, blocked)
    const byChief = chiefOfStaff || !service
    const rename = (name: string) => (byChief ? ask(texts.askRename(name)) : service.rename(deptId, name))
    const remove = () => (byChief ? ask(texts.askDelete) : service.remove(deptId))
    const actions: (() => void)[] = [
        () => startNewDept(options),
        () => promptText({ title: texts.renamePrompt, defaultValue: currentName, submitLabel: texts.save, cancelLabel: texts.cancel, onSubmit: named(name => name !== currentName && rename(name)) }),
        () => Alert.alert(texts.deleteTitle, texts.deleteBody, [{ text: texts.cancel, style: 'cancel' }, { text: texts.delete, style: 'destructive', onPress: remove }]),
    ]
    showActionSheet({ title: texts.title, options: [texts.newDept, texts.rename, texts.delete, texts.cancel], cancelButtonIndex: 3, destructiveButtonIndex: 2 }, index => actions[index]?.())
}
