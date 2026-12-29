// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Crew HQ from fixture data, for development builds only (the `/crew-hq-demo` route): seen without
// signing in. `hour` sets the sky; `crew` and `depts` the size of the building; `set=home` shows Home Base.

import { useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { setDevHour } from './clock'
import { setDevSeason } from './season'
import { hqFixture, hqHomeFixture } from './fixture'
import { HqScreen } from './HqScreen'

export function HqDemo() {
    const insets = useSafeAreaInsets()
    const { hour, crew, depts, season, set } = useLocalSearchParams<{ hour?: string; crew?: string; depts?: string; season?: string; set?: string }>()
    setDevHour(hour === undefined ? null : Number(hour))
    setDevSeason(season)
    // The demo's hat stays in the demo: Crew HQ itself goes back to the date.
    useEffect(() => () => setDevSeason(undefined), [])
    const fixture = useMemo(() => (set === 'home' ? hqHomeFixture() : hqFixture(Number(depts ?? 8), Number(crew ?? 30))), [crew, depts, set])
    return (
        <View style={{ flex: 1 }}>
            <HqScreen key={`${hour}-${season}`} workspaceName="Acme" workspaceId={1} coworkers={fixture.coworkers} boxes={fixture.boxes} chiefOfStaff={set !== 'home'} chiefRunning={false} healthy covered={null} topInset={insets.top} bottomInset={insets.bottom} pinned={[]} onOpen={() => {}} onOpenForeman={() => {}} />
        </View>
    )
}
