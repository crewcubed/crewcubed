// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A long press on a Crew Member of Home's list or on a pinned cube: the desktop's menu (Jason,
// 2026-12-15), in its order, as the system's context menu with icons and Move to Dept. as a submenu. On
// Android a row of the list keeps an action sheet: its menu cannot wrap a row that takes its own touches.
// Rename and Delete call the hub; Move to Dept. and Save as Template go through the Crew Cubed service,
// which only an admin (a Move, Switch On / Off) or the organization's own team (a template) gets past. Duplicate and Share
// have no route the phone or the service can call yet, so they stay on the desktop.
import { router } from 'expo-router'
import { useEffect, useState, type ReactElement, type ReactNode } from 'react'
import { Alert, Platform, View } from 'react-native'
import { useTranslations } from 'use-intl'

import { deleteCoworker, renameCoworker } from '@/api/coworker'
import { useAuth } from '@/auth/AuthProvider'
import { NEW_THREAD, threadHref } from '@/components/chat/threads/thread-navigation'
import { usePaneSize } from '@/components/layout/PaneSize'
import { LongPressMenu, MenuItem, SubMenu, type MenuIcon } from '@/components/ui/NativeMenu'
import { promptText, showActionSheet } from '@/components/ui/system-dialogs'
import { SERVICE_ORIGIN } from '@/config/crew-cubed-service'
import { fetchServiceAbilities, listDepts, moveCrewMember, saveCrewMemberAsTemplate, switchCrewMember } from '@/data/crew-cubed-service'

import type { HomeCoworker } from './board'

type MenuEntry = { key: string; label: string; icon: MenuIcon; run: () => void; destructive?: boolean }

export type MenuAction = { label: string; run: () => void }
export type CrewMemberMenuInput = { coworker: HomeCoworker; chief: boolean; pin: (MenuAction & { pinned: boolean }) | null; editPins?: MenuAction | null }
type DeptChoice = { id: string; name: string | null }
export type CrewMemberMenu = { open: (input: CrewMemberMenuInput) => void; items: (input: CrewMemberMenuInput) => ReactNode; rowLongPress: (input: CrewMemberMenuInput) => (() => void) | undefined }

export function useCrewMemberMenu(reload: () => void, depts: DeptChoice[]): CrewMemberMenu {
    const t = useTranslations('mobileHq.member')
    const tCommon = useTranslations('mobileCommon')
    const { session, me } = useAuth()
    const accessToken = session?.access_token
    const caller = accessToken && me ? { accessToken, workspaceId: me.workspace.id } : null
    const admin = me?.workspace.role === 'admin'
    const [orgTeam, setOrgTeam] = useState(false)

    useEffect(() => {
        if (!SERVICE_ORIGIN || !caller) return
        let live = true
        fetchServiceAbilities(caller).then(
            abilities => live && setOrgTeam(abilities.orgTeam),
            () => live && setOrgTeam(false)
        )
        return () => {
            live = false
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [caller?.accessToken, caller?.workspaceId])

    const fail = (err: unknown) => Alert.alert(t('failed'), err instanceof Error ? err.message : undefined)
    const adminOnly = (run: () => void) => () => (admin ? run() : Alert.alert(t('onlyAdmin'), undefined, [{ text: t('ok') }]))

    const rename = (coworker: HomeCoworker) => {
        if (!caller) return
        promptText({
            title: t('renameTitle', { name: coworker.name }),
            defaultValue: coworker.name,
            cancelLabel: tCommon('actions.cancel'),
            submitLabel: t('save'),
            onSubmit: value => {
                const next = value.trim()
                if (next && next !== coworker.name) renameCoworker(caller, coworker.id, next).then(reload, fail)
            },
        })
    }

    const moveTo = (coworker: HomeCoworker, deptId: string) => {
        if (caller) moveCrewMember(caller, coworker.id, deptId).then(reload, fail)
    }

    const move = (coworker: HomeCoworker) => {
        if (!caller) return
        listDepts(caller).then(depts => {
            const others = depts.filter(dept => dept.id !== coworker.spaceId)
            if (others.length === 0) return Alert.alert(t('noOtherDept'), undefined, [{ text: t('ok') }])
            showActionSheet({ title: t('moveTitle', { name: coworker.name }), options: [...others.map(dept => dept.name), tCommon('actions.cancel')], cancelButtonIndex: others.length }, index => {
                const dept = others[index]
                if (dept) moveTo(coworker, dept.id)
            })
        }, fail)
    }

    // Jason, 2026-12-15: "we need to be able to switch a crew member on by phone too". A switch-on that the
    // plan has no slot for is refused by the service in words the alert shows.
    const switchTo = (coworker: HomeCoworker, on: boolean) => {
        if (caller) switchCrewMember(caller, coworker.id, on).then(reload, fail)
    }

    const saveAsTemplate = (coworker: HomeCoworker) => {
        if (!caller) return
        promptText({
            title: t('templateTitle'),
            defaultValue: coworker.name,
            cancelLabel: tCommon('actions.cancel'),
            submitLabel: t('save'),
            onSubmit: value => {
                const name = value.trim()
                if (name) saveCrewMemberAsTemplate(caller, coworker.id, name).then(saved => Alert.alert(t('templateSaved'), t('templateSavedBody', { name: saved.name }), [{ text: t('ok') }]), fail)
            },
        })
    }

    const remove = (coworker: HomeCoworker) => {
        if (!caller) return
        Alert.alert(t('deleteTitle', { name: coworker.name }), t('deleteBody'), [
            { text: tCommon('actions.cancel'), style: 'cancel' },
            { text: t('delete'), style: 'destructive', onPress: () => void deleteCoworker(caller, coworker.id).then(reload, fail) },
        ])
    }

    const entriesFor = ({ coworker, chief, pin, editPins }: CrewMemberMenuInput): MenuEntry[] => {
        const entries: MenuEntry[] = [
            { key: 'new', label: t('newConversation'), icon: 'plus', run: () => router.push(threadHref(coworker.id, NEW_THREAD)) },
            { key: 'card', label: t('card'), icon: 'info', run: () => router.push({ pathname: '/coworker/[id]', params: { id: coworker.id, name: coworker.name } }) },
        ]
        if (pin) entries.push({ key: 'pin', label: pin.label, icon: pin.pinned ? 'pin-off' : 'pin', run: pin.run })
        if (editPins) entries.push({ key: 'edit', label: editPins.label, icon: 'arrow-up-down', run: editPins.run })
        if (!chief) {
            entries.push({ key: 'rename', label: t('rename'), icon: 'pencil', run: () => rename(coworker) })
            if (SERVICE_ORIGIN) entries.push({ key: 'move', label: t('moveToDept'), icon: 'building', run: adminOnly(() => move(coworker)) })
            if (SERVICE_ORIGIN) entries.push(coworker.paused ? { key: 'switch', label: t('switchOn'), icon: 'check', run: adminOnly(() => switchTo(coworker, true)) } : { key: 'switch', label: t('switchOff'), icon: 'x', run: adminOnly(() => switchTo(coworker, false)) })
            if (SERVICE_ORIGIN && orgTeam) entries.push({ key: 'template', label: t('saveAsTemplate'), icon: 'layers', run: () => saveAsTemplate(coworker) })
            entries.push({ key: 'delete', label: t('delete'), icon: 'trash', run: () => remove(coworker), destructive: true })
        }
        return entries
    }

    const open = (input: CrewMemberMenuInput) => {
        const entries = entriesFor(input)
        const destructive = entries.findIndex(entry => entry.destructive)
        showActionSheet(
            { title: input.coworker.name, options: [...entries.map(entry => entry.label), tCommon('actions.cancel')], cancelButtonIndex: entries.length, ...(destructive >= 0 ? { destructiveButtonIndex: destructive } : {}) },
            index => entries[index]?.run()
        )
    }

    const items = (input: CrewMemberMenuInput) => {
        const others = depts.filter(dept => dept.id !== input.coworker.spaceId)
        return entriesFor(input).map(entry =>
            entry.key === 'move' && admin && others.length > 0 ? (
                <SubMenu key={entry.key} label={entry.label} icon={entry.icon}>
                    {others.map(dept => (
                        <MenuItem key={dept.id} label={dept.name ?? t('untitledDept')} onPress={() => moveTo(input.coworker, dept.id)} />
                    ))}
                </SubMenu>
            ) : (
                <MenuItem key={entry.key} label={entry.label} icon={entry.icon} destructive={entry.destructive} onPress={entry.run} />
            )
        )
    }

    // On iOS the row sits in the system's context menu (CrewMemberRowMenu), which takes the long press: the
    // action sheet too would open a second menu over it.
    const rowLongPress = (input: CrewMemberMenuInput) => (Platform.OS === 'ios' ? undefined : () => open(input))

    return { open, items, rowLongPress }
}

// A row of Home's list inside the system's context menu (iOS): Jason, 2026-12-15, "I would much rather
// prefer" the pinned cubes' menu. The menu takes the row's touches, so a tap opens the chat through it and
// the row's own swipe to pin gives way to Pin to Top in the menu. Elsewhere the row is left as it is.
export function CrewMemberRowMenu({ items, label, onPress, children }: { items: ReactNode; label: string; onPress: () => void; children: ReactElement }) {
    const { width } = usePaneSize()
    if (Platform.OS !== 'ios') return children
    return (
        <LongPressMenu onPress={onPress} label={label} items={items}>
            <View style={{ width }}>{children}</View>
        </LongPressMenu>
    )
}
