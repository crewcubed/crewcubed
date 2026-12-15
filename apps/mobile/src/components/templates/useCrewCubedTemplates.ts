// [CREW-CUBED] The library read once per app run and shared by its screens: the detail page opens on
// what the list already holds. A pull on the list reads it again (`reload`). It is read again when the
// person or the workspace changes, since the scope (docs/crew-cubed/phone-template-library.md) follows both.
import { useCallback, useEffect, useRef, useState } from 'react'

import { useAuth } from '@/auth/AuthProvider'
import { fetchPhoneTemplates, type PhoneTemplate, type TemplateViewer } from '@/data/crew-cubed-templates'

type LibraryState = { state: 'loading' } | { state: 'error' } | { state: 'ready'; templates: PhoneTemplate[] }

let kept: { key: string; templates: PhoneTemplate[] } | null = null

const keyOf = (viewer: TemplateViewer) => `${viewer.userId}:${viewer.workspaceId}:${viewer.rerunTemplatesFeature !== false}`

export function useCrewCubedTemplates(): LibraryState & { reload: () => void; refreshing: boolean } {
    const { session, me } = useAuth()
    const userId = session?.user?.id ?? null
    const workspaceId = me?.workspace.id ?? null
    const rerunTemplatesFeature = me?.workspace.features?.rerunTemplates
    const viewer = userId && workspaceId ? { userId, workspaceId, rerunTemplatesFeature } : null
    const key = viewer ? keyOf(viewer) : null
    const keptHere = kept && kept.key === key ? kept.templates : null

    const [library, setLibrary] = useState<LibraryState>(() => (keptHere ? { state: 'ready', templates: keptHere } : { state: 'loading' }))
    const [attempt, setAttempt] = useState(0)
    const [refreshing, setRefreshing] = useState(false)
    const shownKey = useRef(key)

    useEffect(() => {
        if (!viewer || !key) return
        if (shownKey.current !== key) {
            shownKey.current = key
            setLibrary({ state: 'loading' })
        }
        if (kept?.key === key && attempt === 0) {
            const templates = kept.templates
            setLibrary(previous => (previous.state === 'ready' && previous.templates === templates ? previous : { state: 'ready', templates }))
            return
        }
        let current = true
        fetchPhoneTemplates(viewer)
            .then(({ templates }) => {
                kept = { key, templates }
                if (current) setLibrary({ state: 'ready', templates })
            })
            .catch(() => {
                if (current) setLibrary(previous => (previous.state === 'ready' ? previous : { state: 'error' }))
            })
            .finally(() => {
                if (current) setRefreshing(false)
            })
        return () => {
            current = false
        }
        // `viewer` is rebuilt on every render; `key` says when it changed.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key, attempt])

    const reload = useCallback(() => {
        setRefreshing(true)
        setLibrary(previous => (previous.state === 'ready' ? previous : { state: 'loading' }))
        setAttempt(value => value + 1)
    }, [])
    return { ...library, reload, refreshing }
}
