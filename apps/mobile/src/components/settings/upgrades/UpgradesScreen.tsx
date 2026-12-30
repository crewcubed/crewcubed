// [CREW-CUBED] Upgrades. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Settings → Upgrades (docs/crew-cubed/upgrades.md): the machine size a workspace pays Crew Cubed for, and
// changing it, and packs of AI credits (admins). Pro app places show but are not sold until the hub can set them. The desktop app's Upgrades window shows the same.
import { isIncludedApp, NO_UPGRADES, sameUpgradeChoice, UPGRADE_MAX_PLACES, upgradeMonthlyCents, type UpgradeChoice, type UpgradesView } from '@rerun/contracts'
import { useFocusEffect } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { Alert, AppState, Pressable, View } from 'react-native'
import { formatNumber, longDate } from '@rerun/i18n/format'
import { useLocale, useTranslations } from 'use-intl'

import { useAuth } from '@/auth/AuthProvider'
import { SettingsSheet } from '@/components/settings/SettingsSheet'
import { AppText } from '@/components/ui/AppText'
import { Button } from '@/components/ui/Button'
import { Card, CheckRow, Section, Separator } from '@/components/ui/GroupedList'
import { Skeleton } from '@/components/ui/Skeleton'
import { buyUpgradeCredits, changeUpgrades, fetchUpgrades, openUpgradesBilling, ServiceCallError, type ServiceCaller } from '@/data/crew-cubed-service'
import { openBillingPage } from '@/lib/crew-cubed-billing'
import { openInPhoneBrowser } from '@/lib/url'
import { spacing } from '@/theme/tokens'

type Loaded = { state: 'loading' } | { state: 'error' } | { state: 'ready'; view: UpgradesView }

export type UpgradesActions = {
    load: (caller: ServiceCaller) => Promise<UpgradesView>
    change: typeof changeUpgrades
    billing: (caller: ServiceCaller) => Promise<string>
    buyCredits: (caller: ServiceCaller, priceId: string) => Promise<string>
    open: (url: string) => Promise<unknown>
    openBilling: (url: string) => Promise<unknown>
}

// Paying happens on Crew Cubed's own web page in the phone's browser, never inside the app (Jason, 2026-12-15).
// Billing, which sells nothing, opens over the app (Jason, 2026-12-27).
const ACTIONS: UpgradesActions = { load: fetchUpgrades, change: changeUpgrades, billing: openUpgradesBilling, buyCredits: buyUpgradeCredits, open: openInPhoneBrowser, openBilling: openBillingPage }

function Stepper({ label, value, onChange, disabled }: { label: string; value: number; onChange: (next: number) => void; disabled: boolean }) {
    const t = useTranslations('mobileUpgrades.screen')
    const step = (delta: number) => onChange(Math.min(UPGRADE_MAX_PLACES, Math.max(0, value + delta)))
    const control = (symbol: string, delta: number, name: string) => (
        <Pressable accessibilityRole="button" accessibilityLabel={name} disabled={disabled || (delta < 0 ? value === 0 : value === UPGRADE_MAX_PLACES)} onPress={() => step(delta)} hitSlop={spacing.sm} style={({ pressed }) => ({ opacity: disabled ? 0.4 : pressed ? 0.5 : 1, minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' })}>
            <AppText variant="title">{symbol}</AppText>
        </Pressable>
    )
    return (
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            {control('−', -1, t('fewer', { name: label }))}
            <AppText variant="headline" style={{ minWidth: 32, textAlign: 'center' }} accessibilityLabel={`${label}: ${value}`}>
                {value}
            </AppText>
            {control('+', 1, t('more', { name: label }))}
        </View>
    )
}

export function UpgradesScreen({ actions = ACTIONS }: { actions?: UpgradesActions }) {
    const t = useTranslations('mobileUpgrades.screen')
    const locale = useLocale()
    const { session, me } = useAuth()
    const caller = session && me ? { accessToken: session.access_token, workspaceId: me.workspace.id } : null
    const [loaded, setLoaded] = useState<Loaded>({ state: 'loading' })
    const [choice, setChoice] = useState<UpgradeChoice>(NO_UPGRADES)
    const [busy, setBusy] = useState(false)

    const read = useCallback(async () => {
        if (!caller) return
        try {
            const view = await actions.load(caller)
            setLoaded({ state: 'ready', view })
            setChoice(view.paid)
        } catch {
            setLoaded(previous => (previous.state === 'ready' ? previous : { state: 'error' }))
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [caller?.accessToken, caller?.workspaceId, actions])

    useFocusEffect(
        useCallback(() => {
            void read()
        }, [read])
    )

    // Back from paying in the browser: what was paid shows.
    useEffect(() => {
        const subscription = AppState.addEventListener('change', state => {
            if (state === 'active') void read()
        })
        return () => subscription.remove()
    }, [read])

    if (loaded.state !== 'ready') {
        return (
            <SettingsSheet title={t('title')}>
                {loaded.state === 'loading' ? (
                    <View style={{ gap: spacing.md, paddingHorizontal: spacing.lg }}>
                        <Skeleton style={{ height: 52 }} />
                        <Skeleton style={{ height: 156 }} />
                    </View>
                ) : (
                    <View style={{ gap: spacing.md, paddingHorizontal: spacing.lg }}>
                        <AppText variant="callout" tone="muted">
                            {t('loadFailed')}
                        </AppText>
                        <Button label={t('retry')} variant="outline" onPress={() => void read()} />
                    </View>
                )}
            </SettingsSheet>
        )
    }

    const { view } = loaded
    const money = (cents: number) => formatNumber(cents / 100, locale, { style: 'currency', currency: view.offer.currency.toUpperCase() })
    const editable = view.canChange && view.forSale && !busy
    const total = upgradeMonthlyCents(view.offer, choice)
    const changed = !sameUpgradeChoice(choice, view.paid)

    const submit = async () => {
        if (!caller) return
        setBusy(true)
        try {
            const answer = await actions.change(caller, choice)
            if (answer.url) await actions.open(answer.url)
            else {
                setLoaded({ state: 'ready', view: answer.view })
                setChoice(answer.view.paid)
                Alert.alert(t('changed'))
            }
        } catch (err) {
            Alert.alert(t('changeFailed'), err instanceof ServiceCallError ? err.message : undefined)
        } finally {
            setBusy(false)
        }
    }

    const billing = async () => {
        if (!caller) return
        try {
            await actions.openBilling(await actions.billing(caller))
            // The sheet never sends the app to the back: what changed there is read as it closes.
            await read()
        } catch (err) {
            Alert.alert(t('changeFailed'), err instanceof ServiceCallError ? err.message : undefined)
        }
    }

    const buyCredits = async (priceId: string) => {
        if (!caller) return
        setBusy(true)
        try {
            await actions.open(await actions.buyCredits(caller, priceId))
        } catch (err) {
            Alert.alert(t('changeFailed'), err instanceof ServiceCallError ? err.message : undefined)
        } finally {
            setBusy(false)
        }
    }

    const notice = !view.forSale
        ? t('notOpen')
        : !view.canChange
          ? t('onlyAdmin')
          : view.status === 'pastDue'
            ? t('statusPastDue')
            : view.status === 'settingUp'
              ? t('statusSettingUp')
              : view.endsAtPeriodEnd && view.renewsAt
                ? t('endsAtPeriodEnd', { date: longDate(view.renewsAt, locale) })
                : view.scheduled
                  ? t('scheduled', { size: t(`${view.scheduled.machineSize}_name`), date: longDate(view.scheduled.at, locale) })
                  : null

    return (
        <SettingsSheet title={t('title')}>
            <View style={{ gap: spacing.xs, paddingHorizontal: spacing.lg }}>
                <AppText variant="callout" tone="muted">
                    {t('intro')}
                </AppText>
                {notice && (
                    <AppText testID="upgrades-notice" variant="footnote" tone={view.status === 'pastDue' ? 'destructive' : 'muted'}>
                        {notice}
                    </AppText>
                )}
            </View>

            {view.credits.left !== null && (
                <Card>
                    <View testID="credits-balance" style={{ padding: spacing.lg, gap: spacing.xs }}>
                        <AppText variant="footnote" tone="muted">
                            {t('balance')}
                        </AppText>
                        <AppText variant="largeTitle">{formatNumber(view.credits.left, locale)}</AppText>
                        <AppText variant="footnote" tone="muted">
                            {view.credits.owed > 0 ? t('creditsOwed', { count: view.credits.owed }) : t('balanceNote')}
                        </AppText>
                    </View>
                </Card>
            )}

            <Section title={t('machine')}>
                {view.offer.machines.map((machine, index) => (
                    <View key={machine.size}>
                        {index > 0 && <Separator />}
                        <CheckRow
                            testID={`machine-${machine.size}`}
                            label={`${t(`${machine.size}_name`)} · ${machine.unitCents === null ? t('notForSale') : machine.unitCents === 0 ? t('included') : t('perMonth', { price: money(machine.unitCents) })}`}
                            detail={`${t(machine.size)}. ${t('specs', { vcpus: machine.vcpus, memory: machine.memoryGib, disk: machine.diskGib })}`}
                            checked={choice.machineSize === machine.size}
                            disabled={!editable || machine.unitCents === null}
                            onPress={() => setChoice(current => ({ ...current, machineSize: machine.size }))}
                        />
                    </View>
                ))}
            </Section>
            <AppText variant="footnote" tone="muted" style={{ paddingHorizontal: spacing.lg }}>
                {t('runsOn', { size: t(`${view.running.machineSize}_name`) })}
            </AppText>

            <AppText variant="footnote" tone="muted" style={{ paddingHorizontal: spacing.lg }}>
                {t('proAppsLater')}
            </AppText>
            <Section title={t('proApps')}>
                {view.offer.proApps.map((line, index) => {
                    const { app } = line
                    if (isIncludedApp(app)) return null
                    const name = t(app)
                    return (
                        <View key={app}>
                            {index > 0 && <Separator />}
                            <View testID={`pro-${app}`} style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.lg, paddingRight: spacing.sm, minHeight: 64, gap: spacing.md }}>
                                <View style={{ flex: 1 }}>
                                    <AppText variant="body">{name}</AppText>
                                    <AppText variant="footnote" tone="muted">
                                        {line.unitCents === null ? t('notForSale') : t(`${app}Unit`, { price: money(line.unitCents) })}
                                    </AppText>
                                </View>
                                <Stepper label={name} value={choice.proApps[app]} disabled={!editable || line.unitCents === null} onChange={next => setChoice(current => ({ ...current, proApps: { ...current.proApps, [app]: next } }))} />
                            </View>
                        </View>
                    )
                })}
                {(['slack', 'telegram'] as const).map(app => (
                    <View key={app}>
                        <Separator />
                        <View testID={`included-${app}`} style={{ justifyContent: 'center', paddingHorizontal: spacing.lg, minHeight: 64 }}>
                            <AppText variant="body">{t(app)}</AppText>
                            <AppText variant="footnote" tone="muted">
                                {t('included')}
                            </AppText>
                        </View>
                    </View>
                ))}
            </Section>

            <Section title={t('credits')}>
                {view.credits.packs.length === 0 ? (
                    <View style={{ padding: spacing.lg }}>
                        <AppText variant="footnote" tone="muted">
                            {t('creditsNone')}
                        </AppText>
                    </View>
                ) : (
                    view.credits.packs.map((pack, index) => (
                        <View key={pack.priceId}>
                            {index > 0 && <Separator />}
                            <View testID={`credits-${pack.credits}`} style={{ flexDirection: 'row', alignItems: 'center', paddingLeft: spacing.lg, paddingRight: spacing.sm, minHeight: 64, gap: spacing.md }}>
                                <View style={{ flex: 1 }}>
                                    <AppText variant="body">{t('creditPack', { count: pack.credits })}</AppText>
                                    <AppText variant="footnote" tone="muted">
                                        {t('creditPrice', { price: money(pack.cents) })}
                                    </AppText>
                                </View>
                                {view.canChange && <Button label={t('buy')} variant="outline" disabled={busy} onPress={() => void buyCredits(pack.priceId)} />}
                            </View>
                        </View>
                    ))
                )}
            </Section>
            {view.credits.left === null && view.credits.owed > 0 && (
                <AppText testID="credits-owed" variant="footnote" tone="muted" style={{ paddingHorizontal: spacing.lg }}>
                    {t('creditsOwed', { count: view.credits.owed })}
                </AppText>
            )}

            <Card>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', padding: spacing.lg }}>
                    <AppText variant="headline">{t('total')}</AppText>
                    <AppText variant="headline" testID="upgrades-total">
                        {total === null ? t('notForSale') : t('totalPerMonth', { price: money(total) })}
                    </AppText>
                </View>
            </Card>
            {view.renewsAt && !view.endsAtPeriodEnd && (
                <AppText variant="footnote" tone="muted" style={{ paddingHorizontal: spacing.lg }}>
                    {t('renews', { date: longDate(view.renewsAt, locale) })}
                </AppText>
            )}

            {view.canChange && (
                <View style={{ gap: spacing.sm, paddingHorizontal: spacing.lg }}>
                    {view.forSale && <Button label={view.status === 'none' ? t('pay') : t('save')} loading={busy} disabled={!changed || busy || total === null} onPress={() => void submit()} stretch />}
                    {view.status !== 'none' && <Button label={t('billing')} variant="outline" onPress={() => void billing()} stretch />}
                </View>
            )}
        </SettingsSheet>
    )
}
