// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A Dept. sign's actions on the phone (docs/crew-cubed/crew-hq.md, answer 9): New Dept., Rename and
// Delete go to Rerun's Chief of Staff as an exact instruction (his server tools `create_boxes`,
// `rename_box`, `delete_box` do the change), and his chat opens on his reply; the board reloads on the
// change. Delete asks first. Where the workspace has no Chief of Staff, a sign says to change Depts. in
// the Crew Cubed desktop app: customers never go to the web app (Jason, 2026-12-15, answer 17).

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
    ok: string
}

type Options = { texts: DeptActionTexts; deptId: string; currentName: string; chiefOfStaff: boolean; ask: (text: string) => void }

const named = (run: (name: string) => void) => (text: string) => {
    const name = text.trim()
    if (name) run(name)
}

const sayNoChiefOfStaff = (texts: DeptActionTexts) => Alert.alert(texts.title, texts.noChiefOfStaff, [{ text: texts.ok }])

export function startNewDept({ texts, chiefOfStaff, ask }: Pick<Options, 'texts' | 'chiefOfStaff' | 'ask'>) {
    if (!chiefOfStaff) return sayNoChiefOfStaff(texts)
    promptText({ title: texts.newDept, message: texts.newDeptPrompt, submitLabel: texts.create, cancelLabel: texts.cancel, onSubmit: named(name => ask(texts.askCreate(name))) })
}

export function showDeptActions(options: Options) {
    const { texts, currentName, chiefOfStaff, ask } = options
    if (!chiefOfStaff) return sayNoChiefOfStaff(texts)
    const actions: (() => void)[] = [
        () => startNewDept(options),
        () => promptText({ title: texts.renamePrompt, defaultValue: currentName, submitLabel: texts.save, cancelLabel: texts.cancel, onSubmit: named(name => name !== currentName && ask(texts.askRename(name))) }),
        () => Alert.alert(texts.deleteTitle, texts.deleteBody, [{ text: texts.cancel, style: 'cancel' }, { text: texts.delete, style: 'destructive', onPress: () => ask(texts.askDelete) }]),
    ]
    showActionSheet({ title: texts.title, options: [texts.newDept, texts.rename, texts.delete, texts.cancel], cancelButtonIndex: 3, destructiveButtonIndex: 2 }, index => actions[index]?.())
}
