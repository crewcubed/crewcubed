// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The "…" of an app on a Crew Member's Apps page: disconnect its account, or take the app off.
import { Alert, Pressable } from 'react-native'
import { useTranslations } from 'use-intl'

import { Icon } from '@/components/ui/Icon'
import { showActionSheet } from '@/components/ui/system-dialogs'
import { useTheme } from '@/theme/theme'

export type AppMenuTexts = { disconnect: string; remove: string; cancel: string; disconnectTitle: string; disconnectBody: string; removeTitle: string; removeBody: string }

export function AppMenuButton({ name, disabled, onPress }: { name: string; disabled: boolean; onPress: () => void }) {
    const theme = useTheme()
    const t = useTranslations('mobileHq.apps')
    return (
        <Pressable accessibilityRole="button" accessibilityLabel={t('actions', { name })} hitSlop={10} disabled={disabled} onPress={onPress} style={{ padding: 6, opacity: disabled ? 0.4 : 1 }}>
            <Icon name="ellipsis" size={18} color={theme.mutedForeground} />
        </Pressable>
    )
}

// Signing an account out only makes sense while the app holds one; removing always does.
export function showAppMenu({ connected, texts, onDisconnect, onRemove }: { connected: boolean; texts: AppMenuTexts; onDisconnect: () => void; onRemove: () => void }): void {
    const actions = [...(connected ? [{ label: texts.disconnect, run: () => confirm(texts.disconnectTitle, texts.disconnectBody, texts.disconnect, texts.cancel, onDisconnect) }] : []), { label: texts.remove, run: () => confirm(texts.removeTitle, texts.removeBody, texts.remove, texts.cancel, onRemove) }]
    showActionSheet({ options: [...actions.map(action => action.label), texts.cancel], cancelButtonIndex: actions.length, destructiveButtonIndex: actions.length - 1 }, index => actions[index]?.run())
}

function confirm(title: string, body: string, action: string, cancel: string, run: () => void): void {
    Alert.alert(title, body, [
        { text: cancel, style: 'cancel' },
        { text: action, style: 'destructive', onPress: run },
    ])
}
