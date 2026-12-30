// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Crew HQ from fixture data, for development builds only (the `/crew-hq-demo` route): seen without
// signing in. `hour` sets the sky; `crew` and `depts` the size of the building; `set=home` shows Home Base;
// `show=maker` opens the maker of a customer's own cube, `show=wall` fifty of them in a list;
// `cubes=custom` dresses everybody but the lead in a cube of a customer's own.

import { customCubeOf, CUSTOM_CUBE_CLOTHES, CUSTOM_CUBE_FACES, CUSTOM_CUBE_HATS, CUSTOM_CUBE_HELD, CUSTOM_CUBE_TEXTURES } from '@rerun/contracts'
import { useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { FlatList, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { IntlProvider, useLocale, useTimeZone } from 'use-intl'

import { CustomCube } from '@/components/buddy/CustomCube'
import { CubeMaker } from '@/components/coworker/CubeMaker'
import { AppText } from '@/components/ui/AppText'
import type { HomeCoworker } from '@/components/home/board'
import { rememberCustomCubes } from '@/data/custom-cubes'
import { messagesFor } from '@/i18n/messages'
import type { Locale } from '@rerun/i18n'

import { setDevHour } from './clock'
import { setDevSeason } from './season'
import { hqFixture, hqHomeFixture } from './fixture'
import { HqScreen } from './HqScreen'

const COLOURS = ['2b8cf0', 'f26a1b', '7a3df0', 'e83a7a', '17a673', 'f2c21b', 'd92b2b', '0f1b4c', 'f4f4f2', '1a1a1a']
const partAt = (parts: readonly string[], at: number) => ['-', ...parts][at % (parts.length + 1)]

const codeAt = (at: number) => ['2', CUSTOM_CUBE_FACES[at % CUSTOM_CUBE_FACES.length], partAt(CUSTOM_CUBE_HATS, at), partAt(CUSTOM_CUBE_CLOTHES, at + 1), partAt(CUSTOM_CUBE_HELD, Math.floor(at / 2)), CUSTOM_CUBE_TEXTURES[at % CUSTOM_CUBE_TEXTURES.length], COLOURS[at % COLOURS.length]].join('.')
const DEMO_CODES = Object.fromEntries(Array.from({ length: 500 }, (_, at) => [`demo-${at}`, codeAt(at)]))

function inCustomCubes(coworkers: HomeCoworker[]): HomeCoworker[] {
    return coworkers.map((coworker, at) => {
        const image = { id: `demo-${at}`, url: `/coworker-images/demo-${at}.webp` }
        return at === 0 ? coworker : { ...coworker, look: { eyes: 'dot', mouth: 'smile', color: '#2563eb', image, upload: image } }
    })
}

export function HqDemo() {
    const insets = useSafeAreaInsets()
    const { hour, crew, depts, season, set, cubes, show } = useLocalSearchParams<{ hour?: string; crew?: string; depts?: string; season?: string; set?: string; cubes?: string; show?: string }>()
    setDevHour(hour === undefined ? null : Number(hour))
    setDevSeason(season)
    // The demo's hat stays in the demo: Crew HQ itself goes back to the date.
    useEffect(() => () => setDevSeason(undefined), [])
    const fixture = useMemo(() => (set === 'home' ? hqHomeFixture() : hqFixture(Number(depts ?? 8), Number(crew ?? 30))), [crew, depts, set])
    useEffect(() => {
        if (cubes === 'custom') rememberCustomCubes(DEMO_CODES)
    }, [cubes])
    const coworkers = useMemo(() => (cubes === 'custom' ? inCustomCubes(fixture.coworkers) : fixture.coworkers), [fixture, cubes])
    const [made, setMade] = useState(() => customCubeOf(codeAt(1))!)
    const locale = useLocale() as Locale
    const timeZone = useTimeZone()
    const screen = <HqScreen key={`${hour}-${season}`} workspaceName="Acme" workspaceId={1} coworkers={coworkers} boxes={fixture.boxes} chiefOfStaff={set !== 'home'} chiefRunning={false} healthy covered={null} topInset={insets.top} bottomInset={insets.bottom} pinned={[]} onOpen={() => {}} onOpenForeman={() => {}} />
    if (show === 'maker')
        return (
            <ScrollView contentContainerStyle={{ padding: 16, paddingTop: insets.top, paddingBottom: insets.bottom + 24 }}>
                <CubeMaker cube={made} onChange={setMade} onSave={() => {}} saveLabel="Save Cube" />
            </ScrollView>
        )
    if (show === 'wall')
        return (
            <FlatList
                contentContainerStyle={{ paddingTop: insets.top }}
                data={Array.from({ length: 50 }, (_, at) => at)}
                renderItem={({ item }) => (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 8 }}>
                        <CustomCube cube={customCubeOf(codeAt(item))!} size={48} />
                        <AppText>{codeAt(item)}</AppText>
                    </View>
                )}
            />
        )
    return (
        <View style={{ flex: 1 }}>
            {set === 'home' ? (
                <IntlProvider locale={locale} timeZone={timeZone} messages={messagesFor(locale, undefined, 'butler')}>
                    {screen}
                </IntlProvider>
            ) : (
                screen
            )}
        </View>
    )
}
