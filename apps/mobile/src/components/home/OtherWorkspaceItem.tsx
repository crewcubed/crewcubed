// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The line under the workspaces that turns on the plan's other one (docs/crew-cubed/crew-home-plan.md). Nothing is drawn
// when there is nothing to turn on: the switch is off, the person does not pay for the plan, or it is already there.
import { OTHER_WORKSPACE_NAMES, type CrewCubedOtherWorkspace } from '@rerun/contracts'
import { useEffect } from 'react'
import { Alert } from 'react-native'
import { useTranslations } from 'use-intl'

import { useAuth } from '@/auth/AuthProvider'
import { MenuItem } from '@/components/ui/NativeMenu'
import { promptText } from '@/components/ui/system-dialogs'
import { takeReadyNotice, useOtherWorkspace } from '@/data/crew-cubed-other-workspace'

type Texts = (key: string, values?: Record<string, string>) => string

// What the menu shows for an answer of the service, or null for nothing.
export function otherWorkspaceLine(other: CrewCubedOtherWorkspace | null, t: Texts): { label: string; subtitle?: string; disabled: boolean } | null {
    if (!other?.other || (other.state !== 'none' && other.state !== 'making')) return null
    const kind = t(`kinds.${other.other}`)
    if (other.state === 'making') return { label: t('menu.making', { kind }), disabled: true }
    return { label: t('menu.turnOn', { kind }), subtitle: t('menu.included'), disabled: false }
}

export function OtherWorkspaceItem({ onReady }: { onReady?: () => void }) {
    const { me, switchWorkspace } = useAuth()
    const t = useTranslations('mobileOtherWorkspace') as unknown as Texts
    const { other, turnOn } = useOtherWorkspace()
    const workspaceId = me?.workspace.id
    const state = other?.state

    // Told once, where it was turned on: the list is read again so the new one is in it.
    useEffect(() => {
        if (state !== 'ready' || workspaceId === undefined || !other?.other || !takeReadyNotice(workspaceId)) return
        onReady?.()
        const kind = t(`kinds.${other.other}`)
        const madeId = other.workspaceId
        Alert.alert(t('ready.title', { kind }), t('ready.body', { lead: other.lead ?? '', dept: other.dept ?? '' }), [
            { text: t('ready.later'), style: 'cancel' },
            ...(madeId === undefined ? [] : [{ text: t('ready.open'), onPress: () => void switchWorkspace(madeId) }]),
        ])
    }, [state, workspaceId, other, onReady, switchWorkspace, t])

    const line = otherWorkspaceLine(other, t)
    if (!line || !other?.other) return null
    const kind = t(`kinds.${other.other}`)
    const usual = OTHER_WORKSPACE_NAMES[other.other]
    // One dialog asks both: turn it on, and what to call it.
    const ask = () =>
        promptText({
            title: t('ask.title', { kind }),
            message: `${t(`ask.${other.other}`, { lead: other.lead ?? '' })}\n\n${t('ask.name', { usual })}`,
            cancelLabel: t('ask.cancel'),
            submitLabel: t('ask.confirm'),
            preferred: true,
            onSubmit: name => void turnOn(name).catch((err: unknown) => Alert.alert(t('ask.failed'), err instanceof Error ? err.message : undefined)),
        })
    return <MenuItem label={line.label} icon="plus" {...(line.subtitle ? { subtitle: line.subtitle } : {})} disabled={line.disabled} onPress={ask} />
}
