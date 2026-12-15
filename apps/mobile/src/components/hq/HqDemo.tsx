// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Crew HQ from fixture data, for development builds only (the `/crew-hq-demo` route): seen without
// signing in. `hour` sets the sky; `crew` and `depts` the size of the building.

import { useLocalSearchParams } from 'expo-router'
import { useMemo } from 'react'
import { View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { setDevHour } from './clock'
import { hqFixture } from './fixture'
import { HqScreen } from './HqScreen'

export function HqDemo() {
    const insets = useSafeAreaInsets()
    const { hour, crew, depts } = useLocalSearchParams<{ hour?: string; crew?: string; depts?: string }>()
    setDevHour(hour === undefined ? null : Number(hour))
    const fixture = useMemo(() => hqFixture(Number(depts ?? 8), Number(crew ?? 30)), [crew, depts])
    return (
        <View style={{ flex: 1 }}>
            <HqScreen key={hour} workspaceName="Acme" workspaceId={1} coworkers={fixture.coworkers} boxes={fixture.boxes} chiefOfStaff chiefRunning={false} healthy covered={null} topInset={insets.top} bottomInset={insets.bottom} pinned={[]} pending={0} onOpen={() => {}} onOpenForeman={() => {}} />
        </View>
    )
}
