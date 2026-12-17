import { FOREMAN_AGENT_ID, sectionsByBox, withPinned } from '@rerun/contracts'
import { router, useFocusEffect, useGlobalSearchParams, usePathname, type Href } from 'expo-router'
import { useCallback, useEffect, useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import Animated, { FadeIn, FadeOut, useSharedValue } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useTranslations } from 'use-intl'

import { useAuth } from '@/auth/AuthProvider'
import { BuddyClock } from '@/components/buddy/motion'
import { readCoworkerPage } from '@/chat/endpoints'
import { preloadGenerals } from '@/chat/preload'
import { foremanOnBoard, lineOf, minutesSince, moodStatus, recentCoworkers, suggestedGroup, type HomeCoworker } from '@/components/home/board'
import { SkeletonFade, useBootFill } from '@/components/home/BootFill'
import { generalHref, LAST_CONVERSATION } from '@/components/chat/conversation-pages'
import { CoworkerRow, HOME_GUTTER } from '@/components/home/CoworkerRow'
import { ForemanRow } from '@/components/home/ForemanRow'
import { HomeBottomBar, bottomBarInset } from '@/components/home/HomeBottomBar'
import { HomeHeader } from '@/components/home/HomeHeader'
import { HomeSkeleton } from '@/components/home/HomeSkeleton'
import { MachineBanner } from '@/components/home/MachineBanner'
import { useMachineAway } from '@/data/machine-transition'
import { RewindBanner } from '@/components/home/RewindBanner'
import { PinnedAvatar, PinnedGrid, usePinnedCell } from '@/components/home/PinnedGrid'
import { SectionHeader } from '@/components/home/SectionHeader'
import { useAddMenu } from '@/components/home/crew-cubed-add-menu' // [CREW-CUBED] + makes a Crew Member or a Dept.
import { CrewMemberRowMenu, useCrewMemberMenu } from '@/components/home/crew-cubed-member-menu' // [CREW-CUBED] row menu
import { SortableGrid } from '@/components/home/SortableGrid'
import { useForemanLast } from '@/components/home/useForemanLast'
import { useGroupMode } from '@/components/home/useGroupMode'
import { usePinnedAgents } from '@/components/home/usePinnedAgents'
import { useServicePins } from '@/data/crew-cubed-pins' // [CREW-CUBED] pins saved to the person's account
import { chiefIdOf, withChiefPinned } from '@/config/crew-cubed-chief' // [CREW-CUBED] Chief
import { usePaneInsets } from '@/components/layout/PaneSize'
import { inboxCount } from '@/components/inbox/inbox'
import { AppText } from '@/components/ui/AppText'
import { EdgeFade } from '@/components/ui/EdgeFade'
import { GLASS_BUTTON_SIZE } from '@/components/ui/GlassButton'
import { PillButton } from '@/components/ui/PillButton'
import { BrowseTemplates } from '@/components/templates/CrewCubedTemplateEntry' // [CREW-CUBED] template library
import { loadTranscriptPage } from '@/data/local-cache'
import { useInbox } from '@/data/InboxProvider'
import { useBoard } from '@/data/useBoard'
import { startTiming } from '@/perf/timing'
import { layoutTransition as layout } from '@/theme/motion'
import { useTheme } from '@/theme/theme'
import { spacing } from '@/theme/tokens'
import { WidgetSync } from '@/widgets/WidgetSync'
import { HqScreen } from '@/components/hq/HqScreen' // [CREW-CUBED] Crew HQ
import { withChiefsOffice } from '@/components/hq/list' // [CREW-CUBED] Chief's Office
import { useHomeView } from '@/components/home/useHomeView' // [CREW-CUBED] Crew HQ
import { SegmentedControl } from '@/components/ui/SegmentedControl' // [CREW-CUBED] Crew HQ
import { useChiefOfStaff, useForemanName } from '@/data/useForemanName'

// The Home has drawn and settled before anything is read in the background.
const PRELOAD_AFTER_MS = 1500
const VIEW_SWITCH_SPACE = 44 // [CREW-CUBED] Crew HQ

// A wide window draws the Home as a sidebar beside the conversation: a tap swaps the conversation
// instead of stacking one more screen, and the row of the open one stays lit.
export function HomeScreen({ sidebar = false }: { sidebar?: boolean }) {
    const theme = useTheme()
    const insets = useSafeAreaInsets()
    const pane = usePaneInsets()
    const topBar = usePaneInsets({ clearWindowControls: true })
    const { session, me } = useAuth()
    const board = useBoard()
    const inbox = useInbox()
    const [group] = useGroupMode(board.state === 'ready' ? suggestedGroup(board.coworkers, board.boxes) : undefined)
    const [collapsed, setCollapsed] = useState<string[]>([])
    const fill = useBootFill(board.state === 'ready')
    const t = useTranslations('mobileHome')
    const tHq = useTranslations('mobileHq') // [CREW-CUBED] Crew HQ
    const [homeView, setHomeView] = useHomeView() // [CREW-CUBED] Crew HQ

    // A conversation pushed over the Home covers its buddies: they stand still until it is back.
    const covered = useSharedValue(false)
    useFocusEffect(
        useCallback(() => {
            covered.set(false)
            return () => {
                covered.set(true)
            }
        }, [covered])
    )

    const pathname = usePathname()
    const { to } = useGlobalSearchParams<{ to?: string }>()
    const openAgentId = sidebar && pathname.startsWith('/chat/') ? (to ?? FOREMAN_AGENT_ID) : null
    const go = (href: Href) => {
        if (!sidebar) return router.push(href)
        if (router.canDismiss()) router.dismissAll()
        router.replace(href)
    }

    const openForeman = () => go({ pathname: '/chat/[id]', params: { id: LAST_CONVERSATION } })

    const foreman = useForemanLast()
    const foremanName = useForemanName()
    const chiefOfStaff = useChiefOfStaff()
    const openAddMenu = useAddMenu(board.reload, chiefOfStaff) // [CREW-CUBED] + makes a Crew Member or a Dept.
    const memberMenu = useCrewMemberMenu(board.reload, board.state === 'ready' ? board.boxes : []) // [CREW-CUBED] row menu
    const chiefId = chiefIdOf(board.state === 'ready' ? board.coworkers : []) // [CREW-CUBED] Chief
    const pins = withChiefPinned(useServicePins(usePinnedAgents(), chiefId), chiefId) // [CREW-CUBED] Chief, pins saved to the person's account
    const cell = usePinnedCell()
    const [reordering, setReordering] = useState(false)
    const foremanPinned = pins.pinned.includes(FOREMAN_AGENT_ID)
    const { pinned, others } = withPinned(board.state === 'ready' ? board.coworkers : [], pins.pinned, board.state === 'ready' && chiefOfStaff ? foremanOnBoard(foreman.running, foremanName) : undefined)
    const sections = board.state === 'ready' && group === 'box' ? sectionsByBox(others, withChiefsOffice(board.boxes, board.coworkers, chiefOfStaff, tHq('hq.chiefsOffice')), t('untitledBox')) : [] // [CREW-CUBED] Chief's Office
    const recent = board.state === 'ready' && group === 'recent' ? recentCoworkers(others) : []

    // Once the Home has the hub's rows, the Generals of the coworkers talked to last are read in the
    // background, for the next tap to open at once.
    const coworkersRead = board.state === 'ready' && board.fresh ? board.coworkers : null
    const accessToken = session?.access_token
    const workspaceId = me?.workspace.id
    useEffect(() => {
        if (!coworkersRead || !accessToken || workspaceId === undefined) return
        const timer = setTimeout(() => void preloadGenerals({ accessToken, workspaceId }, coworkersRead), PRELOAD_AFTER_MS)
        return () => clearTimeout(timer)
    }, [coworkersRead, accessToken, workspaceId])

    const open = (coworker: HomeCoworker) => {
        startTiming('chat open', 'chat fresh')
        if (coworker.id === FOREMAN_AGENT_ID) return openForeman()
        go(generalHref(coworker.id, coworker.generalSessionId))
    }

    const warmUp = (coworker: HomeCoworker) => {
        const sessionId = coworker.generalSessionId
        if (!sessionId || !session || !me) return
        const caller = { accessToken: session.access_token, workspaceId: me.workspace.id }
        loadTranscriptPage(caller.workspaceId, sessionId, query => readCoworkerPage(caller, sessionId, query)).catch(() => {})
    }

    const machineAway = useMachineAway()
    const togglePin = (coworker: HomeCoworker) => (pins.pinned.includes(coworker.id) ? pins.unpin(coworker.id) : pins.pin(coworker.id))

    // The machine is away: every coworker sleeps, and its line says why.
    // [CREW-CUBED] row menu: a long press on a row of the list (docs/crew-cubed/face-menu.md).
    const rowMenuInput = (coworker: HomeCoworker) => {
        const pinned = pins.pinned.includes(coworker.id)
        const pin = pinned && coworker.id === chiefId ? null : { pinned, label: pinned ? t('row.unpin') : t('row.pinToTop'), run: () => togglePin(coworker) }
        return { coworker, chief: coworker.id === chiefId, pin }
    }
    const coworkerRow = (coworker: HomeCoworker) => <CrewMemberRowMenu items={memberMenu.items(rowMenuInput(coworker))} label={coworker.name} onPress={() => { warmUp(coworker); open(coworker) }} /* [CREW-CUBED] row menu */><CoworkerRow coworker={{ id: coworker.id, kind: 'coworker', name: coworker.name, status: machineAway ? 'offline' : moodStatus(coworker) }} line={machineAway ? { text: t(`machineState.tile.${machineAway}`), tone: 'muted' } : lineOf(coworker, t)} minutesAgo={minutesSince(coworker.latest?.updatedAt)} unread={coworker.pending > 0} selected={openAgentId === coworker.id} onPress={() => open(coworker)} onPressIn={() => warmUp(coworker)} pin={{ pinned: pins.pinned.includes(coworker.id), onToggle: () => togglePin(coworker) }} onLongPress={memberMenu.rowLongPress(rowMenuInput(coworker))} /* [CREW-CUBED] row menu */ chief={coworker.id === chiefId} /* [CREW-CUBED] Chief's star */ /></CrewMemberRowMenu>

    const toggle = (key: string) => setCollapsed(current => (current.includes(key) ? current.filter(entry => entry !== key) : [...current, key]))
    const headerHeight = insets.top + spacing.sm + GLASS_BUTTON_SIZE + (sidebar ? 0 : VIEW_SWITCH_SPACE) // [CREW-CUBED] Crew HQ
    const crewHq = !sidebar && homeView === 'crew-hq' && board.state === 'ready' // [CREW-CUBED] Crew HQ

    return (
        <BuddyClock resting={covered}>
            <View style={{ flex: 1, backgroundColor: theme.background }}>
                {board.state === 'ready' && <WidgetSync coworkers={board.coworkers} />}
                {crewHq ? <HqScreen workspaceName={me?.workspace.name ?? null} workspaceId={me?.workspace.id ?? null} coworkers={board.coworkers} boxes={board.boxes} chiefOfStaff={chiefOfStaff} chiefRunning={foreman.running} healthy={board.fresh && !machineAway} covered={covered} topInset={headerHeight} bottomInset={insets.bottom + 90} pinned={pins.pinned} onOpen={open} onOpenForeman={openForeman} onBoardChanged={board.reload} /> : ( // [CREW-CUBED] Crew HQ
                <ScrollView scrollEnabled={!reordering} contentContainerStyle={{ paddingTop: headerHeight + spacing.xl, paddingBottom: insets.bottom + 120, paddingLeft: pane.left, paddingRight: pane.right }} contentInsetAdjustmentBehavior="never">
                    {board.state === 'ready' && <MachineBanner />}
                    {board.state === 'ready' && <RewindBanner />}
                    {board.state === 'loading' && <HomeSkeleton />}

                    {board.state === 'error' && (
                        <View style={{ alignItems: 'flex-start', gap: spacing.md, paddingHorizontal: HOME_GUTTER, paddingTop: spacing.lg }}>
                            <AppText variant="callout" tone="muted">
                                {t('loadFailed')}
                            </AppText>
                            <PillButton label={t('retry')} variant="secondary" onPress={board.reload} />
                        </View>
                    )}

                    <View>
                        {pinned.length > 0 && (
                            <Animated.View layout={layout} entering={fill.playing ? fill.rowEntering(0) : undefined} style={{ marginTop: spacing.md, marginBottom: spacing.lg }}>
                                {reordering && (
                                    <View style={{ flexDirection: 'row', alignItems: 'center', paddingHorizontal: HOME_GUTTER, paddingVertical: spacing.sm }}>
                                        <AppText variant="footnote" tone="muted" medium style={{ flex: 1 }}>
                                            {t('pinned.dragToReorder')}
                                        </AppText>
                                        <Pressable onPress={() => setReordering(false)} accessibilityRole="button" hitSlop={10}>
                                            <AppText variant="footnote" medium style={{ color: theme.foreground }}>
                                                {t('pinned.done')}
                                            </AppText>
                                        </Pressable>
                                    </View>
                                )}
                                {reordering ? (
                                    <View style={{ paddingHorizontal: HOME_GUTTER }}>
                                        <SortableGrid items={pinned} columns={cell.columns} cellWidth={cell.width} renderCell={coworker => <PinnedAvatar coworker={coworker} cell={cell} animated={false} chief={coworker.id === chiefId} />} onReorder={pins.reorder} />
                                    </View>
                                ) : (
                                    <PinnedGrid coworkers={pinned} onOpen={open} onUnpin={coworker => pins.unpin(coworker.id)} onDetails={coworker => router.push({ pathname: '/coworker/[id]', params: { id: coworker.id, name: coworker.name } })} onEdit={pinned.length > 1 ? () => setReordering(true) : undefined} chiefId={chiefId} /* [CREW-CUBED] Chief */ items={coworker => memberMenu.items({ coworker, chief: coworker.id === chiefId, pin: coworker.id === chiefId ? null : { pinned: true, label: t('pinned.unpin'), run: () => pins.unpin(coworker.id) }, editPins: pinned.length > 1 ? { label: t('pinned.edit'), run: () => setReordering(true) } : null }) /* [CREW-CUBED] Crew Member menu */} />
                                )}
                            </Animated.View>
                        )}

                        {board.state === 'ready' && chiefOfStaff && !foremanPinned && (
                            <Animated.View key="foreman" layout={layout} entering={fill.playing ? fill.rowEntering(0) : FadeIn.duration(180)} exiting={FadeOut.duration(120)}>
                                <ForemanRow last={foreman} selected={openAgentId === FOREMAN_AGENT_ID} onPress={openForeman} pin={{ pinned: false, onToggle: () => pins.pin(FOREMAN_AGENT_ID) }} />
                            </Animated.View>
                        )}

                        {board.state === 'ready' && board.coworkers.length === 0 && (
                            <AppText variant="callout" tone="muted" style={{ paddingHorizontal: HOME_GUTTER, paddingTop: spacing.lg }}>
                                {t('empty')}
                            </AppText>
                        )}
                        {board.state === 'ready' && board.coworkers.length === 0 && <BrowseTemplates inset={HOME_GUTTER} /> /* [CREW-CUBED] template library */}

                        {recent.map((coworker, index) => (
                            <Animated.View key={`recent:${coworker.id}`} layout={layout} entering={fill.rowEntering(index + 1)} exiting={FadeOut.duration(120)}>
                                {coworkerRow(coworker)}
                            </Animated.View>
                        ))}

                        {sections.map((section, index) => (
                            <Animated.View key={`box:${section.key}`} layout={layout} entering={fill.playing ? fill.rowEntering(index + 1) : undefined}>
                                <SectionHeader label={section.label} count={section.members.length} collapsed={collapsed.includes(section.key)} onToggle={() => toggle(section.key)} />
                                {!collapsed.includes(section.key) &&
                                    section.members.map(coworker => (
                                        <Animated.View key={coworker.id} layout={layout} entering={fill.playing ? undefined : FadeIn.duration(180)} exiting={FadeOut.duration(120)}>
                                            {coworkerRow(coworker)}
                                        </Animated.View>
                                    ))}
                            </Animated.View>
                        ))}

                        {fill.playing && <SkeletonFade reveal={fill.reveal} staggered={fill.staggered} />}
                    </View>
                </ScrollView>
                )}{/* [CREW-CUBED] Crew HQ */}

                <EdgeFade edge="top" height={headerHeight + spacing.xl} />
                <EdgeFade edge="bottom" height={insets.bottom + 90} />
                <Animated.View entering={fill.chromeEntering} pointerEvents="box-none" style={{ position: 'absolute', top: insets.top + spacing.sm, left: topBar.left, right: topBar.right }}>
                    <HomeHeader inboxCount={inbox.state === 'ready' ? inboxCount(inbox.items) : 0} onInbox={() => router.push('/inbox')} onNewCoworker={openAddMenu /* [CREW-CUBED] + makes a Crew Member or a Dept. */} />
                    {!sidebar && <View style={{ marginTop: spacing.sm, paddingHorizontal: HOME_GUTTER }}><SegmentedControl options={[{ value: 'conversation', label: tHq('home.conversation') }, { value: 'crew-hq', label: tHq('home.crewHq') }]} value={homeView} onChange={setHomeView} /></View>}{/* [CREW-CUBED] Crew HQ */}
                </Animated.View>
                <Animated.View entering={fill.chromeEntering} pointerEvents="box-none" style={{ position: 'absolute', left: pane.left, right: pane.right, bottom: bottomBarInset(insets.bottom) }}>
                    <HomeBottomBar onSearch={() => router.push('/search')} />
                </Animated.View>
            </View>
        </BuddyClock>
    )
}
