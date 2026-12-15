// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A Dept. sign's actions on the phone (docs/crew-cubed/crew-hq.md, answer 9): New Dept., Rename and
// Delete go to Rerun's Chief of Staff as an exact instruction (his server tools `create_boxes`,
// `rename_box`, `delete_box` do the change), and his chat opens on his reply; the board reloads on the
// change. Delete asks first. Where the workspace has no Chief of Staff, every action opens the web app
// at that Dept. (New Dept. at its start).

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
}

type Options = { texts: DeptActionTexts; deptId: string; currentName: string; chiefOfStaff: boolean; ask: (text: string) => void; openWebApp: (deptId: string | null) => void }

// The web app has no address for a Box, and Crew Cubed cannot add one to the hosted app: its board opens
// at a Box through one of its coworkers (`?agent=`, the link its emails use). An empty Dept., or none,
// opens the board at its start.
export function deptWebAppQuery(deptId: string | null, members: readonly { id: string; deptId: string | null }[]): { agent?: string } {
    const first = deptId ? members.find(member => member.deptId === deptId) : undefined
    return first ? { agent: first.id } : {}
}

const named = (run: (name: string) => void) => (text: string) => {
    const name = text.trim()
    if (name) run(name)
}

export function startNewDept({ texts, chiefOfStaff, ask, openWebApp }: Pick<Options, 'texts' | 'chiefOfStaff' | 'ask' | 'openWebApp'>) {
    if (!chiefOfStaff) return openWebApp(null)
    promptText({ title: texts.newDept, message: texts.newDeptPrompt, submitLabel: texts.create, cancelLabel: texts.cancel, onSubmit: named(name => ask(texts.askCreate(name))) })
}

export function showDeptActions(options: Options) {
    const { texts, deptId, currentName, chiefOfStaff, ask, openWebApp } = options
    const actions: (() => void)[] = [
        () => startNewDept(options),
        () => (chiefOfStaff ? promptText({ title: texts.renamePrompt, defaultValue: currentName, submitLabel: texts.save, cancelLabel: texts.cancel, onSubmit: named(name => name !== currentName && ask(texts.askRename(name))) }) : openWebApp(deptId)),
        () => (chiefOfStaff ? Alert.alert(texts.deleteTitle, texts.deleteBody, [{ text: texts.cancel, style: 'cancel' }, { text: texts.delete, style: 'destructive', onPress: () => ask(texts.askDelete) }]) : openWebApp(deptId)),
    ]
    showActionSheet({ title: texts.title, options: [texts.newDept, texts.rename, texts.delete, texts.cancel], cancelButtonIndex: 3, destructiveButtonIndex: 2 }, index => actions[index]?.())
}
