// [CREW-CUBED] The Crew badge of a template on the phone (docs/crew-cubed/template-cards.md, T1–T7),
// drawn natively: the desktop draws the same badge over Rerun's hosted cards with its page script.
import { cubesForTemplate, toolsSaying, type TemplateAgent, type TemplateConnector } from '@rerun/contracts'
import { Image } from 'expo-image'
import { Pressable, View } from 'react-native'
import Svg, { Defs, RadialGradient, Rect, Stop } from 'react-native-svg'
import { useTranslations } from 'use-intl'

import { CUBES } from '@/components/buddy/cubes'
import { AppText } from '@/components/ui/AppText'
import { agentConnectors, templateHeadline, type PhoneTemplate } from '@/data/crew-cubed-templates'
import { hubAssetUrl } from '@/lib/hub-asset'
import { radius, spacing } from '@/theme/tokens'

const BADGE_DEEP = '#160f5c'
const BADGE_INK = '#3b2fd9'
const SHOWN_CUBES = 4
const SHOWN_LOGOS = 4
const TILTS = [-6, 4, -3, 5]

const CORE_CREW_PREFIX = /^core crew\s*·\s*/i

export const isCoreCrew = (template: Pick<PhoneTemplate, 'title'>) => CORE_CREW_PREFIX.test(template.title)

// The title without the "Core Crew ·" prefix, which the card's eyebrow already says.
export const templateTitle = (template: Pick<PhoneTemplate, 'title'>) => template.title.replace(CORE_CREW_PREFIX, '')

// Its picture from the library (T6), else the cube its name calls for among the template's (T2, T5).
export function faceOf(agent: Pick<TemplateAgent, 'name' | 'look'>, cubes: Record<string, number>): { uri: string } | number {
    const picture = hubAssetUrl(agent.look?.image?.url)
    if (picture) return { uri: picture }
    return CUBES[cubes[agent.name] ?? 0].image
}

export function templateCubes(template: Pick<PhoneTemplate, 'title' | 'tagline' | 'agents'>): Record<string, number> {
    const names = template.agents.length > 0 ? template.agents.map(agent => agent.name) : [`${template.title} ${template.tagline}`]
    return cubesForTemplate(names)
}

export function BadgeBackdrop() {
    return (
        <Svg width="100%" height="100%" style={{ position: 'absolute', inset: 0 }} preserveAspectRatio="none">
            <Defs>
                <RadialGradient id="crew-badge" cx="28%" cy="50%" rx="80%" ry="110%">
                    <Stop offset="0" stopColor="#6d5cff" />
                    <Stop offset="0.45" stopColor={BADGE_INK} />
                    <Stop offset="1" stopColor={BADGE_DEEP} />
                </RadialGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#crew-badge)" />
        </Svg>
    )
}

export function ToolTile({ connector, size, tilt = 0 }: { connector: TemplateConnector; size: number; tilt?: number }) {
    const uri = hubAssetUrl(connector.icon)
    return (
        <View accessibilityLabel={connector.name} style={{ width: size, height: size, borderRadius: size * 0.28, borderCurve: 'continuous', backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', transform: [{ rotate: `${tilt}deg` }], boxShadow: '0 3px 0 rgba(0,0,0,0.18)' }}>
            {uri ? (
                <Image source={{ uri }} contentFit="contain" style={{ width: size * 0.62, height: size * 0.62 }} />
            ) : (
                <AppText variant="caption" medium style={{ color: BADGE_INK, fontSize: size * 0.42, lineHeight: size * 0.5 }}>
                    {connector.name.charAt(0)}
                </AppText>
            )}
        </View>
    )
}

function CubeFace({ source, size }: { source: { uri: string } | number; size: number }) {
    return <Image source={source} contentFit="contain" style={{ width: size, height: size }} />
}

// One cube per coworker, each with its name and, for a crew whose workers carry their own tools, those tools (T7).
function CrewRow({ template, cubes }: { template: PhoneTemplate; cubes: Record<string, number> }) {
    const shown = template.agents.slice(0, SHOWN_CUBES)
    const more = template.agents.length - shown.length
    const ownTools = template.agents.some(agent => agent.connectorSlugs.length > 0)
    return (
        <View style={{ flexDirection: 'row', justifyContent: 'space-around', alignItems: 'flex-start' }}>
            {shown.map(agent => {
                const tools = ownTools ? agentConnectors(template, agent) : []
                return (
                    <View key={agent.key} style={{ alignItems: 'center', gap: 2, flex: 1 }}>
                        <CubeFace source={faceOf(agent, cubes)} size={60} />
                        <AppText variant="caption" medium numberOfLines={2} style={{ color: '#fff', textAlign: 'center' }}>
                            {agent.name}
                        </AppText>
                        {tools.length > 0 && (
                            <View style={{ flexDirection: 'row', gap: 3, marginTop: 2 }}>
                                {tools.slice(0, 3).map(tool => (
                                    <ToolTile key={tool.slug} connector={tool} size={18} />
                                ))}
                                {tools.length > 3 && (
                                    <AppText variant="caption" style={{ color: '#fff' }}>
                                        +{tools.length - 3}
                                    </AppText>
                                )}
                            </View>
                        )}
                    </View>
                )
            })}
            {more > 0 && (
                <View style={{ alignItems: 'center', justifyContent: 'center', height: 60 }}>
                    <AppText variant="headline" style={{ color: '#fff' }}>
                        +{more}
                    </AppText>
                </View>
            )}
        </View>
    )
}

export function CrewCubedTemplateCard({ template, onPress }: { template: PhoneTemplate; onPress?: () => void }) {
    const t = useTranslations('mobileTemplates.card')
    const cubes = templateCubes(template)
    const coreCrew = isCoreCrew(template)
    const { headline, subline } = templateHeadline(template)
    const title = coreCrew ? templateTitle(template) : headline
    const toolNames = template.connectors.map(connector => connector.name)
    const saying = toolsSaying(template.title, toolNames)
    const several = template.agents.length > 1
    const crewOwnTools = several && template.agents.some(agent => agent.connectorSlugs.length > 0)
    const [only] = template.agents

    const words = (
        <View style={{ flex: 1, gap: spacing.xs }}>
            <AppText variant="caption" medium style={{ color: 'rgba(255,255,255,0.72)', letterSpacing: 0.4 }}>
                {coreCrew ? t('coreCrewEyebrow') : t('eyebrow')}
            </AppText>
            <AppText variant="title" style={{ color: '#fff' }}>
                {title}
            </AppText>
            {!!(several ? template.tagline : subline) && (
                <AppText variant="footnote" style={{ color: 'rgba(255,255,255,0.86)' }}>
                    {several ? template.tagline : subline}
                </AppText>
            )}
            {!crewOwnTools && template.connectors.length > 0 && (
                <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs }}>
                    {template.connectors.slice(0, SHOWN_LOGOS).map((connector, index) => (
                        <ToolTile key={connector.slug} connector={connector} size={28} tilt={TILTS[index]} />
                    ))}
                </View>
            )}
            {saying && (
                <AppText variant="caption" style={{ color: 'rgba(255,255,255,0.78)', fontStyle: 'italic' }}>
                    {saying}
                </AppText>
            )}
        </View>
    )

    return (
        <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={title} style={({ pressed }) => ({ borderRadius: radius.lg, borderCurve: 'continuous', overflow: 'hidden', backgroundColor: BADGE_DEEP, opacity: pressed ? 0.88 : 1 })}>
            <BadgeBackdrop />
            {several ? (
                <View style={{ padding: spacing.lg, gap: spacing.md }}>
                    <CrewRow template={template} cubes={cubes} />
                    {words}
                </View>
            ) : (
                <View style={{ flexDirection: 'row', alignItems: 'center', padding: spacing.lg, gap: spacing.lg }}>
                    <CubeFace source={only ? faceOf(only, cubes) : CUBES[Object.values(cubes)[0] ?? 0].image} size={92} />
                    {words}
                </View>
            )}
        </Pressable>
    )
}
