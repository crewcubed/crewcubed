// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Home's "+": a new Crew Member, as Rerun's button does, or a new Dept. (Jason, 2026-12-15). The Dept.
// is made as Crew HQ's sign makes one: by the Chief of Staff where there is one, else through the Crew
// Cubed service for an admin.
import { router } from 'expo-router'
import { useTranslations } from 'use-intl'

import { setPendingAsk } from '@/chat/pending-ask'
import { LAST_CONVERSATION } from '@/components/chat/conversation-pages'
import { startNewDept, type DeptActionTexts } from '@/components/hq/deptActions'
import { useDeptService } from '@/components/hq/useDeptService'
import { showActionSheet } from '@/components/ui/system-dialogs'

export function useAddMenu(reload: () => void, chiefOfStaff: boolean): () => void {
    const t = useTranslations('mobileHq.hq')
    const tCommon = useTranslations('mobileCommon')
    const service = useDeptService(reload)
    const texts: DeptActionTexts = {
        title: t('newDept'),
        newDept: t('newDept'),
        rename: t('rename'),
        delete: t('delete'),
        cancel: tCommon('actions.cancel'),
        newDeptPrompt: t('newDeptPrompt'),
        renamePrompt: '',
        create: t('create'),
        save: t('save'),
        deleteTitle: '',
        deleteBody: '',
        askCreate: name => t('askCreate', { name }),
        askRename: () => '',
        askDelete: '',
        noChiefOfStaff: t('noChiefOfStaff'),
        onlyAdmin: t('onlyAdmin'),
        ok: t('ok'),
    }
    const ask = (text: string) => {
        setPendingAsk(text)
        router.push({ pathname: '/chat/[id]', params: { id: LAST_CONVERSATION } })
    }
    return () =>
        showActionSheet({ title: t('addMenu'), options: [t('newCrewMember'), t('newDept'), texts.cancel], cancelButtonIndex: 2 }, index => {
            if (index === 0) router.push('/new-coworker')
            if (index === 1) startNewDept({ texts, chiefOfStaff, ask, service })
        })
}
