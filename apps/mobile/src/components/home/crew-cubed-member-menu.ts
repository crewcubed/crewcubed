// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A long press on a Crew Member of Home's list: the desktop's menu (Jason, 2026-12-15), in its order.
// Rename and Delete call the hub; Move to Dept. and Save as Template go through the Crew Cubed service,
// which only an admin (a Move) or the organization's own team (a template) gets past. Duplicate and Share
// have no route the phone or the service can call yet, so they stay on the desktop.
import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { Alert } from 'react-native'
import { useTranslations } from 'use-intl'

import { deleteCoworker, renameCoworker } from '@/api/coworker'
import { useAuth } from '@/auth/AuthProvider'
import { NEW_THREAD, threadHref } from '@/components/chat/threads/thread-navigation'
import { promptText, showActionSheet } from '@/components/ui/system-dialogs'
import { SERVICE_ORIGIN } from '@/config/crew-cubed-service'
import { fetchServiceAbilities, listDepts, moveCrewMember, saveCrewMemberAsTemplate } from '@/data/crew-cubed-service'

import type { HomeCoworker } from './board'

type MenuEntry = { label: string; run: () => void; destructive?: boolean }

export type CrewMemberMenuInput = { coworker: HomeCoworker; chief: boolean; pin: { label: string; run: () => void } | null }

export function useCrewMemberMenu(reload: () => void): (input: CrewMemberMenuInput) => void {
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

    const move = (coworker: HomeCoworker) => {
        if (!caller) return
        listDepts(caller).then(depts => {
            const others = depts.filter(dept => dept.id !== coworker.spaceId)
            if (others.length === 0) return Alert.alert(t('noOtherDept'), undefined, [{ text: t('ok') }])
            showActionSheet({ title: t('moveTitle', { name: coworker.name }), options: [...others.map(dept => dept.name), tCommon('actions.cancel')], cancelButtonIndex: others.length }, index => {
                const dept = others[index]
                if (dept) moveCrewMember(caller, coworker.id, dept.id).then(reload, fail)
            })
        }, fail)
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

    return ({ coworker, chief, pin }) => {
        const entries: MenuEntry[] = [
            { label: t('newConversation'), run: () => router.push(threadHref(coworker.id, NEW_THREAD)) },
            { label: t('card'), run: () => router.push({ pathname: '/coworker/[id]', params: { id: coworker.id, name: coworker.name } }) },
        ]
        if (pin) entries.push(pin)
        if (!chief) {
            entries.push({ label: t('rename'), run: () => rename(coworker) })
            if (SERVICE_ORIGIN) entries.push({ label: t('moveToDept'), run: adminOnly(() => move(coworker)) })
            if (SERVICE_ORIGIN && orgTeam) entries.push({ label: t('saveAsTemplate'), run: () => saveAsTemplate(coworker) })
            entries.push({ label: t('delete'), run: () => remove(coworker), destructive: true })
        }
        const destructive = entries.findIndex(entry => entry.destructive)
        showActionSheet(
            { title: coworker.name, options: [...entries.map(entry => entry.label), tCommon('actions.cancel')], cancelButtonIndex: entries.length, ...(destructive >= 0 ? { destructiveButtonIndex: destructive } : {}) },
            index => entries[index]?.run()
        )
    }
}
