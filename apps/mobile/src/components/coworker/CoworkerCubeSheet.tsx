import { customCubeCode, lookWearingCube, randomCustomCube, type CustomCube } from '@rerun/contracts'
import { useState } from 'react'
import { Alert, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslations } from 'use-intl'

import { fetchBoard } from '@/api/board'
import { fetchSavedCoworkerLook, setCoworkerLook } from '@/api/coworker'
import { useAuth } from '@/auth/AuthProvider'
import { AgentBuddy } from '@/components/buddy/AgentBuddy'
import { CUBES, cubeOf, triedCube } from '@/components/buddy/cubes'
import { useBuddyLookOf } from '@/components/buddy/looks'
import { hashedLook } from '@/components/coworker/CoworkerLookEditor'
import { CubeMaker } from '@/components/coworker/CubeMaker'
import { CubePicker } from '@/components/coworker/CubePicker'
import { AppText } from '@/components/ui/AppText'
import { GlassButton } from '@/components/ui/GlassButton'
import { SheetHeader } from '@/components/ui/SheetHeader'
import { ServiceCallError } from '@/data/crew-cubed-service'
import { saveCustomCube, takeOffCustomCube } from '@/data/custom-cubes'
import { loadHub } from '@/data/hub-store'
import { boardKey } from '@/data/useBoard'
import * as Haptics from '@/lib/haptics'
import { useTheme } from '@/theme/theme'
import { spacing } from '@/theme/tokens'

type CoworkerCubeSheetProps = {
    agentId: string
    onClose: () => void
}

// The cube a coworker wears, picked here and saved in its look, or made here from parts. A picture from the organization's
// library, which only the web can set, still shows in its place.
export function CoworkerCubeSheet({ agentId, onClose }: CoworkerCubeSheetProps) {
    const t = useTranslations('mobileCoworker.look')
    const tMaker = useTranslations('mobileCubeMaker.maker')
    const theme = useTheme()
    const insets = useSafeAreaInsets()
    const { session, me } = useAuth()
    const worn = useBuddyLookOf(agentId)
    const wornIndex = CUBES.indexOf(cubeOf(agentId, worn))
    const [tried, setTried] = useState<number | null>(null)
    const [saving, setSaving] = useState(false)
    const [making, setMaking] = useState<CustomCube | null>(null)
    const own = tried === null ? worn.customCube : undefined
    const picked = own ? null : (tried ?? wornIndex)
    const caller = session?.access_token && me?.workspace.id ? { accessToken: session.access_token, workspaceId: me.workspace.id } : null

    const pick = async (index: number) => {
        if (!caller || index === picked) return
        setTried(index)
        setSaving(true)
        try {
            const saved = (await fetchSavedCoworkerLook(caller, agentId)) ?? hashedLook(agentId)
            await setCoworkerLook(caller, agentId, lookWearingCube(saved, index))
            // An uploaded picture shows in place of any cube of ours.
            if (worn.customCube) await takeOffCustomCube(caller, agentId)
            Haptics.selectionAsync()
            await loadHub(boardKey(caller.workspaceId), () => fetchBoard(caller), undefined, { again: true })
            setTried(null)
        } catch (err) {
            setTried(null)
            console.warn('[mobile.cubeSheet] the cube was not saved', err)
            Alert.alert(t('saveFailed'))
        } finally {
            setSaving(false)
        }
    }

    const save = async () => {
        if (!caller || !making) return
        setSaving(true)
        try {
            if (!worn.customCube || customCubeCode(worn.customCube) !== customCubeCode(making)) {
                await saveCustomCube(caller, agentId, making)
                await loadHub(boardKey(caller.workspaceId), () => fetchBoard(caller), undefined, { again: true })
            }
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
            setMaking(null)
        } catch (err) {
            console.warn('[mobile.cubeSheet] the custom cube was not saved', err)
            Alert.alert(tMaker('saveFailed'), err instanceof ServiceCallError ? err.message : t('saveFailed'))
        } finally {
            setSaving(false)
        }
    }

    if (making)
        return (
            <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.xl, paddingBottom: insets.bottom + spacing.xl, gap: spacing.lg }}>
                <SheetHeader title={tMaker('title')} onBack={() => setMaking(null)} />
                <CubeMaker cube={making} onChange={setMaking} onSave={() => void save()} saveLabel={tMaker('save')} saving={saving} />
            </ScrollView>
        )

    return (
        <ScrollView style={{ backgroundColor: theme.background }} contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.xl, paddingBottom: insets.bottom + spacing.xl, gap: spacing.lg }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <View style={{ flex: 1, alignItems: 'flex-start' }}>
                    <GlassButton symbol="x" label={t('close')} onPress={onClose} />
                </View>
                <AppText variant="headline" numberOfLines={1} maxFontSizeMultiplier={1.2} style={{ flexShrink: 1, textAlign: 'center' }}>
                    {t('title')}
                </AppText>
                <View style={{ flex: 1 }} />
            </View>
            <View style={{ alignItems: 'center', gap: spacing.md }}>
                <AgentBuddy agentId={agentId} size={140} look={tried === null ? undefined : { ...triedCube(tried), picture: worn.customCube ? undefined : worn.picture }} />
                {picked === null || (worn.picture && !worn.customCube) ? null : (
                    <AppText testID="cube-name" variant="headline">
                        {CUBES[picked].name}
                    </AppText>
                )}
                <AppText variant="body" style={{ textAlign: 'center', color: theme.mutedForeground, maxWidth: 420 }}>
                    {t('cubeHint')}
                </AppText>
            </View>
            <CubePicker picked={picked} onPick={index => void pick(index)} onMake={() => setMaking(worn.customCube ?? randomCustomCube())} disabled={saving || !caller} />
        </ScrollView>
    )
}
