// [CREW-CUBED] The library read once per app run and shared by its screens: the detail page opens on
// what the list already holds. A pull on the list reads it again (`reload`).
import { useCallback, useEffect, useState } from 'react'

import { fetchPhoneTemplates, type PhoneTemplate } from '@/data/crew-cubed-templates'

type LibraryState = { state: 'loading' } | { state: 'error' } | { state: 'ready'; templates: PhoneTemplate[] }

let kept: PhoneTemplate[] | null = null

export function useCrewCubedTemplates(): LibraryState & { reload: () => void; refreshing: boolean } {
    const [library, setLibrary] = useState<LibraryState>(() => (kept ? { state: 'ready', templates: kept } : { state: 'loading' }))
    const [attempt, setAttempt] = useState(0)
    const [refreshing, setRefreshing] = useState(false)

    useEffect(() => {
        if (kept && attempt === 0) return
        let current = true
        fetchPhoneTemplates()
            .then(templates => {
                kept = templates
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
    }, [attempt])

    const reload = useCallback(() => {
        setRefreshing(true)
        setLibrary(previous => (previous.state === 'ready' ? previous : { state: 'loading' }))
        setAttempt(value => value + 1)
    }, [])
    return { ...library, reload, refreshing }
}
