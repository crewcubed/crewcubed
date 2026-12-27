// [CREW-CUBED] Preferences, Jason 2026-12-14: the account's own photo in the profile circle, "Workspace" and
// "AI Providers" in bold, and the logos of the workspace's providers beside "AI Providers". Jason 2026-12-17:
// Notifications, Storage and Upgrades right under "AI Providers", in bold. Jason 2026-12-27: Billing under Upgrades.
import type { Me, Provider } from '@rerun/contracts'
import { Image } from 'expo-image'
import { useRef, useState } from 'react'
import { Pressable, View } from 'react-native'
import { useTranslations } from 'use-intl'

import { useAuth } from '@/auth/AuthProvider'
import { initialsOf } from '@/components/home/account-actions'
import { AppText } from '@/components/ui/AppText'
import { Icon } from '@/components/ui/Icon'
import { GROUPED_ROW_HEIGHT, Separator, SettingsRow } from '@/components/ui/GroupedList'
import { ProviderLogo } from '@/components/ui/ProviderLogo'
import { planBillingUrl } from '@/data/crew-cubed-service'
import { useAiConnections } from '@/data/useAiConnections'
import { openInPhoneBrowser } from '@/lib/url'
import { useTheme } from '@/theme/theme'
import { fonts, radius, spacing } from '@/theme/tokens'

const LOGO_SIZE = 16
const MOST_LOGOS = 4
const SHOWN_WHEN_NONE: Provider[] = ['claude', 'openai', 'google', 'grok']

const ROW_STYLE = { flexDirection: 'row', alignItems: 'center', gap: spacing.md, minHeight: GROUPED_ROW_HEIGHT, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm } as const

export function AccountPhoto({ user, size }: { user: Me['user'] | undefined; size: number }) {
    const theme = useTheme()
    const photo = user?.avatarUrl
    const [broken, setBroken] = useState<string | null>(null)
    return (
        <View style={{ width: size, height: size, borderRadius: radius.pill, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', backgroundColor: theme.muted }}>
            {photo && broken !== photo ? (
                <Image testID="account-photo" source={{ uri: photo }} contentFit="cover" onError={() => setBroken(photo)} style={{ width: size, height: size }} />
            ) : (
                <AppText variant="headline" maxFontSizeMultiplier={1}>
                    {initialsOf(user) ?? '?'}
                </AppText>
            )}
        </View>
    )
}

function StrongLabel({ children }: { children: string }) {
    return (
        <AppText variant="body" numberOfLines={1} style={{ fontFamily: fonts.semibold, flexShrink: 0 }}>
            {children}
        </AppText>
    )
}

export function StrongValueRow({ label, value }: { label: string; value: string }) {
    return (
        <View style={ROW_STYLE}>
            <StrongLabel>{label}</StrongLabel>
            <View style={{ flex: 1 }} />
            <AppText variant="body" tone="muted" numberOfLines={1} style={{ flexShrink: 1, textAlign: 'right' }}>
                {value}
            </AppText>
        </View>
    )
}

// Notifications, Storage and Upgrades sit under "AI Providers", in bold too (Jason, 2026-12-17).
export function StrongLinkRow({ testID, label, value, onPress }: { testID: string; label: string; value?: string; onPress: () => void }) {
    const theme = useTheme()
    return (
        <Pressable testID={testID} onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [ROW_STYLE, { backgroundColor: pressed ? theme.muted : 'transparent' }]}>
            <StrongLabel>{label}</StrongLabel>
            <View style={{ flex: 1 }} />
            {value ? (
                <AppText variant="body" tone="muted" numberOfLines={1} style={{ flexShrink: 1, textAlign: 'right' }}>
                    {value}
                </AppText>
            ) : null}
            <Icon name="chevron-right" size={13} color={theme.mutedForeground} />
        </Pressable>
    )
}

// The page of the workspace's plan at Stripe (card, invoices, cancelling), in the phone's browser as every payment.
export function BillingRow() {
    const t = useTranslations('mobileUpgrades.screen')
    const { session, me } = useAuth()
    const opening = useRef(false)
    const open = async () => {
        if (!session || !me || opening.current) return
        opening.current = true
        try {
            await openInPhoneBrowser(await planBillingUrl({ accessToken: session.access_token, workspaceId: me.workspace.id }))
        } finally {
            opening.current = false
        }
    }
    return (
        <>
            <Separator />
            <SettingsRow testID="row-billing" icon="credit-card" label={t('billing')} accessory="external" onPress={() => void open()} />
        </>
    )
}

export function providersToShow(connected: Provider[]): Provider[] {
    const unique = [...new Set(connected.filter(provider => provider !== 'custom'))]
    return (unique.length ? unique : SHOWN_WHEN_NONE).slice(0, MOST_LOGOS)
}

export function AiProvidersRow({ label, onPress }: { label: string; onPress: () => void }) {
    const theme = useTheme()
    const { view } = useAiConnections()
    const providers = providersToShow(view?.connections.map(connection => connection.provider) ?? [])
    return (
        <Pressable testID="row-ai-providers" onPress={onPress} accessibilityRole="button" accessibilityLabel={label} style={({ pressed }) => [ROW_STYLE, { backgroundColor: pressed ? theme.muted : 'transparent' }]}>
            <StrongLabel>{label}</StrongLabel>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                {providers.map(provider => (
                    <ProviderLogo key={provider} provider={provider} size={LOGO_SIZE} />
                ))}
            </View>
            <View style={{ flex: 1 }} />
            <Icon name="chevron-right" size={13} color={theme.mutedForeground} />
        </Pressable>
    )
}
