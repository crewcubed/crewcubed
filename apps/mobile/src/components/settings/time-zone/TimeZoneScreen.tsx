// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The time zone the whole crew goes by (docs/crew-cubed/designs/check-in-time-zone.md): the phone's own is one tap away, any
// other is found by its city.
import { useEffect, useState } from 'react'
import { ActivityIndicator, Alert, View } from 'react-native'
import { useTranslations } from 'use-intl'

import { useAuth } from '@/auth/AuthProvider'
import { SettingsSheet } from '@/components/settings/SettingsSheet'
import { AppText } from '@/components/ui/AppText'
import { Card, CheckRow, Rows } from '@/components/ui/GroupedList'
import { SearchField } from '@/components/ui/SearchField'
import { changeTimeZone, readTimeZone } from '@/data/crew-cubed-service'
import { deviceTimeZone } from '@/lib/time'
import { spacing } from '@/theme/tokens'

const MOST_FOUND = 30
const ACTIONS = { read: readTimeZone, change: changeTimeZone }

const wordsOf = (zone: string) => zone.replaceAll('_', ' ')
const cityOf = (zone: string) => wordsOf(zone.split('/').at(-1) ?? zone)

export function TimeZoneScreen({ actions = ACTIONS }: { actions?: typeof ACTIONS }) {
    const t = useTranslations('mobileTimeZone')
    const { session, me } = useAuth()
    const accessToken = session?.access_token
    const workspaceId = me?.workspace.id
    const [zones, setZones] = useState<readonly string[] | null>(null)
    const [chosen, setChosen] = useState<string | null>(null)
    const [saving, setSaving] = useState(false)
    const [failure, setFailure] = useState<string | null>(null)
    const [search, setSearch] = useState('')

    useEffect(() => {
        if (!accessToken || workspaceId === undefined) return
        let live = true
        actions.read({ accessToken, workspaceId }).then(
            view => {
                if (!live) return
                setZones(view.zones)
                setChosen(view.timeZone)
            },
            (error: Error) => live && setFailure(error.message),
        )
        return () => {
            live = false
        }
    }, [actions, accessToken, workspaceId])

    const pick = async (zone: string) => {
        if (!accessToken || workspaceId === undefined || saving || zone === chosen) return
        const before = chosen
        setChosen(zone)
        setSaving(true)
        try {
            await actions.change({ accessToken, workspaceId }, zone)
        } catch (error) {
            setChosen(before)
            Alert.alert(t('failed'), error instanceof Error ? error.message : undefined)
        } finally {
            setSaving(false)
        }
    }

    const device = deviceTimeZone()
    const wanted = search.trim().toLowerCase()
    const shown = wanted ? (zones ?? []).filter(zone => wordsOf(zone).toLowerCase().includes(wanted)).slice(0, MOST_FOUND) : [...new Set([chosen, device].filter(zone => zone !== null))]

    return (
        <SettingsSheet title={t('title')}>
            <AppText variant="footnote" tone="muted">
                {failure ?? t('body')}
            </AppText>
            {zones === null && failure === null && <ActivityIndicator />}
            {zones !== null && (
                <View style={{ gap: spacing.lg }}>
                    <View style={{ flexDirection: 'row' }}>
                        <SearchField value={search} onChangeText={setSearch} placeholder={t('search')} />
                    </View>
                    {shown.length > 0 ? (
                        <Card>
                            <Rows>
                                {shown.map(zone => (
                                    <CheckRow key={zone} testID={`zone-${zone}`} label={cityOf(zone)} detail={zone === device ? t('device') : wordsOf(zone)} checked={zone === chosen} disabled={saving} onPress={() => void pick(zone)} />
                                ))}
                            </Rows>
                        </Card>
                    ) : (
                        <AppText variant="footnote" tone="muted">
                            {t('none')}
                        </AppText>
                    )}
                </View>
            )}
        </SettingsSheet>
    )
}
