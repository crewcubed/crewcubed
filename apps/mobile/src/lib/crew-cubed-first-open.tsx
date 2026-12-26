// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// A build just installed opens on the code it was made with, and fetches the latest over the air only for the
// next open. On its first open the app waits here, under the splash screen, for that download the native side
// has already started, then restarts on it (docs/crew-cubed/mobile-app.md).
import { File, Paths } from 'expo-file-system'
import * as Notifications from 'expo-notifications'
import * as Updates from 'expo-updates'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Appearance, AppState } from 'react-native'

import { supabase } from '@/auth/supabase'
import { palette } from '@/theme/tokens'

const DOWNLOAD_MS = 5_000
const RESTART_MS = 3_000
const MARK = 'crew-cubed-first-open'

// Read as the app loads, before `background-pushes` answers it and clears it: a restart would lose the
// conversation it opens, or an approval on its way.
const openedByPush = Notifications.getLastNotificationResponse() !== null

// Which build has waited, by the id of the code inside it.
function waitsForUpdate(): boolean {
    if (!Updates.isEnabled || !Updates.isEmbeddedLaunch || !Updates.updateId || openedByPush || AppState.currentState === 'background') return false
    try {
        const mark = new File(Paths.document, MARK)
        if (mark.exists && mark.textSync() === Updates.updateId) return false
        mark.write(Updates.updateId)
        return true
    } catch {
        // With no way to remember it, every open would wait.
        return false
    }
}

export function FirstOpenUpdate({ children }: { children: ReactNode }) {
    const [waiting, setWaiting] = useState(waitsForUpdate)
    const { isUpdatePending, isStartupProcedureRunning } = Updates.useUpdates()
    const next = isUpdatePending ? 'restart' : isStartupProcedureRunning ? 'load' : 'open'
    const step = useRef<'waiting' | 'restarting' | 'open'>('waiting')

    const open = useCallback(() => {
        if (step.current === 'restarting') supabase.auth.startAutoRefresh()
        step.current = 'open'
        setWaiting(false)
    }, [])

    useEffect(() => {
        if (!waiting) return
        const unlessRestarting = () => {
            if (step.current === 'waiting') open()
        }
        const timer = setTimeout(unlessRestarting, DOWNLOAD_MS)
        const push = Notifications.addNotificationResponseReceivedListener(unlessRestarting)
        return () => {
            clearTimeout(timer)
            push.remove()
        }
    }, [waiting, open])

    useEffect(() => {
        // Android says there is nothing pending any more while the restart is on its way.
        if (!waiting || step.current !== 'waiting' || next === 'load') return
        const go = async () => {
            if (next === 'open') return open()
            // The session refreshes a stale token as the app loads, and a restart while it is saved signs the person out.
            await supabase.auth.getSession()
            if (step.current !== 'waiting') return
            step.current = 'restarting'
            setTimeout(open, RESTART_MS)
            await supabase.auth.stopAutoRefresh()
            const backgroundColor = palette[Appearance.getColorScheme() === 'dark' ? 'dark' : 'light'].background
            await Updates.reloadAsync({ reloadScreenOptions: { backgroundColor, spinner: { enabled: false } } })
        }
        go().catch(open)
    }, [waiting, next, open])

    return waiting ? null : children
}
