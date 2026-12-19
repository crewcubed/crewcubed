import { bestEffort, HASHED_CUBES, lookWearingCube, type Box } from '@rerun/contracts'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { Alert, Keyboard, Pressable, ScrollView, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslations } from 'use-intl'

import { createCoworker, fetchBoard, fetchBoxes } from '@/api/board'
import { boxForNewCoworker, manageableBoxes, newCoworkerBlocker } from '@/auth/access'
import { useAuth, useWorkspacePermissions } from '@/auth/AuthProvider'
import { AgentBuddy } from '@/components/buddy/AgentBuddy'
import { triedCube } from '@/components/buddy/cubes' // [CREW-CUBED] cube agents
import { hashedLook } from '@/components/coworker/CoworkerLookEditor'
import { CubePicker } from '@/components/coworker/CubePicker' // [CREW-CUBED] cube agents
import { SheetChrome } from '@/components/layout/SheetChrome'
import { AppText } from '@/components/ui/AppText'
import { Icon } from '@/components/ui/Icon'
import { PillButton } from '@/components/ui/PillButton'
import { SheetHeader } from '@/components/ui/SheetHeader'
import { TextField } from '@/components/ui/TextField'
import { webHost } from '@/config/environment'
import { loadHub } from '@/data/hub-store'
import { boardKey } from '@/data/useBoard'
import * as Haptics from '@/lib/haptics'
import { useTheme } from '@/theme/theme'
import { radius, spacing } from '@/theme/tokens'

const NAME_MAX = 60

// Up while the name is typed: the buddy shrinks so Create stays above the keyboard.
function useKeyboardUp() {
    const [up, setUp] = useState(false)
    useEffect(() => {
        const subscriptions = [Keyboard.addListener('keyboardWillShow', () => setUp(true)), Keyboard.addListener('keyboardDidShow', () => setUp(true)), Keyboard.addListener('keyboardWillHide', () => setUp(false)), Keyboard.addListener('keyboardDidHide', () => setUp(false))]
        return () => subscriptions.forEach(subscription => subscription.remove())
    }, [])
    return up
}

// Every Box the caller manages, one pill each, the one picked filled: one tap, no menu.
function BoxPills({ boxes, value, onChange, disabled }: { boxes: Box[]; value: string | null; onChange: (id: string) => void; disabled: boolean }) {
    const theme = useTheme()
    const t = useTranslations('mobileCoworker.create')
    const tHome = useTranslations('mobileHome')
    return (
        <View style={{ gap: spacing.sm }}>
            <AppText variant="footnote" tone="muted" medium>
                {t('boxLabel')}
            </AppText>
            <View accessibilityRole="radiogroup" accessibilityLabel={t('boxLabel')} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                {boxes.map(box => {
                    const selected = box.id === value
                    const label = box.name || tHome('untitledBox')
                    const ink = selected ? theme.primaryForeground : theme.foreground
                    return (
                        <Pressable key={box.id} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{ checked: selected, disabled }} disabled={disabled} onPress={() => onChange(box.id)} style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, maxWidth: '100%', height: 40, paddingStart: spacing.md, paddingEnd: spacing.lg, borderRadius: radius.pill, borderWidth: 1, borderColor: selected ? 'transparent' : theme.border, backgroundColor: selected ? theme.primary : theme.card, opacity: pressed ? 0.7 : 1 })}>
                            <Icon name={selected ? 'check' : 'square-dashed'} size={15} bold={selected} color={selected ? ink : theme.mutedForeground} />
                            <AppText variant="callout" medium numberOfLines={1} style={{ color: ink, flexShrink: 1 }}>
                                {label}
                            </AppText>
                        </Pressable>
                    )
                })}
            </View>
        </View>
    )
}

// A new coworker on one page: [CREW-CUBED] the cube agent it wears in large and the cubes to pick from,
// the name, the Box among the ones the caller manages, Create. Its chat then opens and it
// introduces itself, three replies under its message. Nothing exists before Create. `box` preselects a Box.
export default function NewCoworker() {
    const theme = useTheme()
    const insets = useSafeAreaInsets()
    const { box: preselected } = useLocalSearchParams<{ box?: string }>()
    const { session, me } = useAuth()
    const t = useTranslations('mobileCoworker.create')
    const tAccess = useTranslations('mobileCoworker.access')
    const tCommon = useTranslations('mobileCommon')
    const tLook = useTranslations('mobileCoworker.look') // [CREW-CUBED] cube agents
    const [boxes, setBoxes] = useState<Box[] | null>(null)
    const [boxId, setBoxId] = useState<string | null>(preselected ?? null)
    const [name, setName] = useState('')
    // The coworker does not exist yet: its look is read from an id drawn now, and sent as it is shown.
    const [previewId] = useState(() => `new-${Math.random().toString(36).slice(2)}`)
    const [cube, setCube] = useState(() => Math.floor(Math.random() * HASHED_CUBES)) // [CREW-CUBED] never starts on Chief's cube
    const [creating, setCreating] = useState(false)
    const [failed, setFailed] = useState(false)
    const typing = useKeyboardUp()
    const permissions = useWorkspacePermissions()
    const accessToken = session?.access_token
    const workspaceId = me?.workspace.id

    useEffect(() => {
        if (!accessToken || !workspaceId) return
        fetchBoxes({ accessToken, workspaceId })
            .then(list => {
                const manageable = manageableBoxes(list)
                setBoxes(manageable)
                setBoxId(current => boxForNewCoworker(manageable, current))
            })
            .catch(() => setFailed(true))
    }, [accessToken, workspaceId])

    const blocked = newCoworkerBlocker({ failed, manageable: boxes, permissions })
    const trimmed = name.trim()
    const worn = lookWearingCube(hashedLook(previewId), cube) // [CREW-CUBED] cube agents
    const caller = accessToken && workspaceId ? { accessToken, workspaceId } : null
    const ready = trimmed.length > 0 && boxId !== null

    const create = async () => {
        if (!caller || !boxId || !trimmed || creating) return
        Keyboard.dismiss()
        setCreating(true)
        try {
            const created = await createCoworker(caller, { name: trimmed, look: worn, spaceId: boxId, intro: true })
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
            // The looks of the app are read from the board: read again, the chat shows the one picked.
            bestEffort(loadHub(boardKey(caller.workspaceId), () => fetchBoard(caller), undefined, { again: true }), 'mobile.newCoworker.reloadBoard')
            router.replace({ pathname: '/chat/[id]', params: { id: created.sessionId ?? 'new', to: created.agentId } })
        } catch (err) {
            setCreating(false)
            Alert.alert(t('failed'), err instanceof Error ? err.message : tCommon('errors.tryAgainShortly'))
        }
    }

    // A form sheet lays out its scroll view itself: wrapped in a view, it is laid out at no height.
    return (
        <>
            <ScrollView style={{ backgroundColor: theme.background }} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.xl, paddingBottom: insets.bottom + spacing.xl, gap: spacing.lg }}>
                <SheetHeader title={t('title')} onClose={() => router.back()} />

                {blocked ? (
                    <View style={{ alignItems: 'center', gap: spacing.lg, paddingTop: spacing.xl, paddingHorizontal: spacing.lg }}>
                        <AgentBuddy agentId={previewId} look={triedCube(cube)} size={96} mood="asleep" />
                        <AppText variant="callout" tone="muted" style={{ textAlign: 'center' }}>
                            {tAccess(blocked, { host: webHost })}
                        </AppText>
                    </View>
                ) : (
                    <>
                        {/* [CREW-CUBED] cube agents: the one it wears, then the ones to pick from */}
                        <View pointerEvents={creating ? 'none' : 'auto'} style={{ alignItems: 'center', gap: spacing.md, opacity: creating ? 0.5 : 1 }}>
                            <AgentBuddy agentId={previewId} look={triedCube(cube)} size={typing ? 56 : 96} mood={trimmed ? 'idle' : 'asleep'} />
                            <AppText variant="callout" tone="muted" style={{ textAlign: 'center' }}>
                                {tLook('pickCube')}
                            </AppText>
                            <CubePicker picked={cube} onPick={setCube} disabled={creating} />
                        </View>
                        <TextField id="coworker-name" label={t('nameLabel')} value={name} onChangeText={setName} placeholder={t('namePlaceholder')} maxLength={NAME_MAX} disabled={creating} onSubmit={() => void create()} />
                        {boxes && boxes.length > 1 && <BoxPills boxes={boxes} value={boxId} onChange={setBoxId} disabled={creating} />}
                        <PillButton label={creating ? t('creating') : trimmed ? t('createNamed', { name: trimmed }) : t('create')} onPress={() => void create()} loading={creating} disabled={!ready} />
                    </>
                )}
            </ScrollView>
            <SheetChrome />
        </>
    )
}
