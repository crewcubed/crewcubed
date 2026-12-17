import { callVoiceFor } from '@rerun/contracts'
import type { Locale } from '@rerun/i18n'
import * as Application from 'expo-application'
import { router } from 'expo-router'
import * as WebBrowser from 'expo-web-browser'
import { Fragment } from 'react'
import { Linking, Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useLocale, useTranslations } from 'use-intl'

import { appBuild } from '@/api/client'
import { useAuth } from '@/auth/AuthProvider'
import { useCallPrefs } from '@/call/call-prefs'
import { useLegalUrl } from '@/data/useBrand'
import { useMentionComputers } from '@/data/useMentionComputers'
import { useHolidaySeason, useHolidayThemeChoice } from '@/components/festive/holiday-theme'
import { hqSeasonOn } from '@rerun/contracts' // [CREW-CUBED] Seasonal themes
import { askToDeleteAccount, askToLeaveServer, supportAction } from '@/components/home/account-actions'
import { useGroupMode, type GroupMode } from '@/components/home/useGroupMode'
import { workspaceLabel } from '@/components/home/workspace-logos'
import { AppText } from '@/components/ui/AppText'
import { GlassButton, GLASS_BUTTON_SIZE } from '@/components/ui/GlassButton'
import { AccountPhoto, AiProvidersRow, StrongLinkRow, StrongValueRow } from '@/components/settings/CrewCubedPreferences' // [CREW-CUBED] Preferences
import { SERVICE_ORIGIN } from '@/config/crew-cubed-service' // [CREW-CUBED] Upgrades
import { Card, Section, SectionTitle, Separator, SettingsRow, SwitchRow } from '@/components/ui/GroupedList'
import { SegmentedControl } from '@/components/ui/SegmentedControl'
import { PHONE_ALIAS_SUFFIX, SOURCE_LICENSE, SOURCE_URL } from '@/config/brand'
import { environment, onCustomServer, webHost } from '@/config/environment'
import { track } from '@/lib/analytics'
import { useLinkTarget, type LinkTarget } from '@/lib/link-target'
import { usePushPermission } from '@/notifications/usePushPermission'
import { useAppearancePreference, type AppearancePreference } from '@/theme/appearance'
import { useTheme } from '@/theme/theme'
import { spacing } from '@/theme/tokens'

const APPEARANCES: { value: AppearancePreference; label: 'appearanceSystem' | 'appearanceLight' | 'appearanceDark' }[] = [
    { value: 'system', label: 'appearanceSystem' },
    { value: 'light', label: 'appearanceLight' },
    { value: 'dark', label: 'appearanceDark' },
]

const GROUPINGS: { value: GroupMode; label: 'groupRecent' | 'groupByBox' }[] = [
    { value: 'recent', label: 'groupRecent' },
    { value: 'box', label: 'groupByBox' },
]

const LINK_TARGETS: { value: LinkTarget; label: 'linksBrowser' | 'linksRerun' }[] = [
    { value: 'browser', label: 'linksBrowser' },
    { value: 'app', label: 'linksRerun' },
]

// Each language in its own words, whatever the current one: Hermes has no Intl.DisplayNames.
const LANGUAGE_NAMES: Record<Locale, string> = { en: 'English', fr: 'Français', es: 'Español', pt: 'Português', de: 'Deutsch', tr: 'Türkçe', ar: 'العربية', zh: '简体中文', 'zh-TW': '繁體中文 (台灣)', he: 'עברית', ko: '한국어', ro: 'Română', uk: 'Українська', nl: 'Nederlands', vi: 'Tiếng Việt', ja: '日本語', it: 'Italiano', ru: 'Русский' }

const AVATAR_SIZE = 44

const isPhoneAlias = (email: string) => email.endsWith(PHONE_ALIAS_SUFFIX)

export function PreferencesSheet() {
    const theme = useTheme()
    const insets = useSafeAreaInsets()
    const { me, session, signOut } = useAuth()
    const [appearance, chooseAppearance] = useAppearancePreference()
    const [group, chooseGroup] = useGroupMode()
    const [linkTarget, chooseLinkTarget] = useLinkTarget()
    const holidaySeason = useHolidaySeason() || hqSeasonOn(new Date()) !== null // [CREW-CUBED] Seasonal themes: the switch shows in every Crew HQ season
    const [holidayTheme, chooseHolidayTheme] = useHolidayThemeChoice()
    const push = usePushPermission()
    const computers = useMentionComputers()
    const t = useTranslations('mobileSettings.preferences')
    const tUpgrades = useTranslations('mobileUpgrades.screen') // [CREW-CUBED] Upgrades
    const tVoice = useTranslations('mobileSettings.voice')
    const locale = useLocale()
    const callVoice = callVoiceFor(locale, useCallPrefs().voices[locale])

    const user = me?.user
    // An organization's own pages under its brand, and none of Rerun's.
    const privacyUrl = useLegalUrl('privacy')
    const termsUrl = useLegalUrl('terms')
    const contactSupport = supportAction(me)
    const supportRows = [
        ...(contactSupport ? [{ label: t('contactSupport'), external: false, onPress: contactSupport }] : []),
        ...(privacyUrl ? [{ label: t('privacy'), external: true, onPress: () => void WebBrowser.openBrowserAsync(privacyUrl) }] : []),
        ...(termsUrl ? [{ label: t('terms'), external: true, onPress: () => void WebBrowser.openBrowserAsync(termsUrl) }] : []),
    ]
    const email = user?.email && !isPhoneAlias(user.email) ? user.email : null
    const version = `${Application.nativeApplicationVersion ?? '0.0.0'} (${appBuild})`

    const openAiProviders = () => {
        track('connection_cta_clicked', { source: 'ios_settings' })
        router.push('/providers')
    }

    // A form sheet lays out its scroll view itself: wrapped in a view, it is laid out at no height.
    return (
        <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.xl, paddingBottom: insets.bottom + spacing.xl, gap: spacing.xl }}>
            <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                <GlassButton symbol="x" label={t('close')} onPress={() => router.back()} />
                <AppText variant="headline" numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ flex: 1, textAlign: 'center' }}>
                    {t('title')}
                </AppText>
                <View style={{ width: GLASS_BUTTON_SIZE }} />
            </View>

            <Card>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.lg }}>
                    <AccountPhoto user={user} size={AVATAR_SIZE} /> {/* [CREW-CUBED] Preferences */}
                    <View style={{ flex: 1 }}>
                        <AppText variant="headline" numberOfLines={1}>
                            {user?.name?.trim() || email || t('yourAccount')}
                        </AppText>
                        {email && user?.name?.trim() ? (
                            <AppText variant="footnote" tone="muted" numberOfLines={1}>
                                {email}
                            </AppText>
                        ) : null}
                    </View>
                </View>
                <Separator />
                <StrongValueRow label={t('workspace')} value={workspaceLabel(me?.workspace)} /> {/* [CREW-CUBED] Preferences */}
                <Separator />
                <AiProvidersRow label={t('aiProviders')} onPress={openAiProviders} /> {/* [CREW-CUBED] Preferences */}
                {/* [CREW-CUBED] Preferences: Notifications, Storage and Upgrades under AI Providers, in bold */}
                <Separator />
                <StrongLinkRow testID="row-notifications" label={t('notifications')} value={push.status !== null && (push.status !== 'granted' || push.on === false) ? t('pushOff') : undefined} onPress={() => router.push('/settings/notifications')} />
                <Separator />
                <StrongLinkRow testID="row-storage" label={t('storage')} onPress={() => router.push('/settings/storage')} />
                {computers && computers.length > 0 && <Separator />}
                {computers && computers.length > 0 && <StrongLinkRow testID="row-computers" label={t('computers')} onPress={() => router.push('/settings/computers')} />}
                {SERVICE_ORIGIN && <Separator />}
                {SERVICE_ORIGIN && <StrongLinkRow testID="row-upgrades" label={tUpgrades('title')} onPress={() => router.push('/settings/upgrades')} />}
            </Card>

            <View style={{ gap: spacing.sm }}>
                <SectionTitle>{t('appearance')}</SectionTitle>
                <SegmentedControl options={APPEARANCES.map(option => ({ value: option.value, label: t(option.label) }))} value={appearance} onChange={chooseAppearance} />
            </View>

            {holidaySeason && (
                <Section>
                    <SwitchRow testID="row-holiday-theme" label={t('holidayTheme')} value={holidayTheme} onValueChange={chooseHolidayTheme} />
                </Section>
            )}

            <View style={{ gap: spacing.sm }}>
                <SectionTitle>{t('openLinksIn')}</SectionTitle>
                <SegmentedControl options={LINK_TARGETS.map(option => ({ value: option.value, label: t(option.label) }))} value={linkTarget} onChange={chooseLinkTarget} />
            </View>

            <View style={{ gap: spacing.sm }}>
                <SectionTitle>{t('coworkers')}</SectionTitle>
                <SegmentedControl options={GROUPINGS.map(option => ({ value: option.value, label: t(option.label) }))} value={group} onChange={chooseGroup} />
            </View>

            <Section>
                <SettingsRow testID="row-language" label={t('language')} value={LANGUAGE_NAMES[locale]} accessory="external" onPress={() => Linking.openSettings()} />
                <Separator />
                <SettingsRow testID="row-voice" label={t('voice')} value={callVoice?.name ?? tVoice('phone')} accessory="chevron" onPress={() => router.push('/settings/voice')} />
            </Section>

            <Section title={t('support')}>
                {supportRows.map(row => (
                    <Fragment key={row.label}>
                        <SettingsRow label={row.label} accessory={row.external ? 'external' : undefined} onPress={row.onPress} />
                        <Separator />
                    </Fragment>
                ))}
                <SettingsRow testID="row-source-code" label={t('sourceCode')} value={SOURCE_LICENSE} accessory="external" onPress={() => WebBrowser.openBrowserAsync(SOURCE_URL)} />
            </Section>

            <Section title={t('about')}>
                <SettingsRow label={t('version')} value={version} />
                {onCustomServer ? (
                    <>
                        <Separator />
                        <SettingsRow testID="row-server" label={t('server')} value={webHost} onPress={() => askToLeaveServer(signOut)} />
                    </>
                ) : (
                    environment.name !== 'production' && (
                        <>
                            <Separator />
                            <SettingsRow label={t('environment')} value={environment.name} />
                        </>
                    )
                )}
            </Section>

            <Section>
                <SettingsRow label={t('signOut')} onPress={signOut} />
            </Section>

            <Pressable onPress={() => session && askToDeleteAccount(session.access_token, signOut)} accessibilityRole="button" hitSlop={spacing.md} style={({ pressed }) => ({ alignSelf: 'center', opacity: pressed ? 0.5 : 1 })}>
                <AppText variant="footnote" tone="destructive">
                    {t('deleteAccount')}
                </AppText>
            </Pressable>
        </ScrollView>
    )
}
