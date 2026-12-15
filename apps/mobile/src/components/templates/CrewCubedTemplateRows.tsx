// [CREW-CUBED] A Crew Member and a use case of the template library, in the Crew badge's colours.
import type { TemplateAgent, TemplateConnector } from '@rerun/contracts'
import { Image } from 'expo-image'
import { Pressable, View } from 'react-native'
import { useTranslations } from 'use-intl'

import { AppText } from '@/components/ui/AppText'
import { BadgeBackdrop, faceOf, templateCubes, ToolTile } from '@/components/templates/CrewCubedTemplateCard'
import type { CrewMember, PhoneTemplate, UseCase } from '@/data/crew-cubed-templates'
import { useTheme } from '@/theme/theme'
import { radius, spacing } from '@/theme/tokens'

const SHOWN_TOOLS = 4

export function ToolRow({ tools, size = 22 }: { tools: readonly TemplateConnector[]; size?: number }) {
    if (tools.length === 0) return null
    return (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
            {tools.slice(0, SHOWN_TOOLS).map(tool => (
                <ToolTile key={tool.slug} connector={tool} size={size} />
            ))}
            {tools.length > SHOWN_TOOLS && (
                <AppText variant="caption" tone="muted">
                    +{tools.length - SHOWN_TOOLS}
                </AppText>
            )}
        </View>
    )
}

function Face({ agent, template, size }: { agent: TemplateAgent; template: PhoneTemplate; size: number }) {
    return (
        <View style={{ width: size + 12, height: size + 12, borderRadius: radius.md, borderCurve: 'continuous', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' }}>
            <BadgeBackdrop />
            <Image source={faceOf(agent, templateCubes(template))} contentFit="contain" style={{ width: size, height: size }} />
        </View>
    )
}

export function CrewMemberRow({ member, onPress }: { member: CrewMember; onPress?: () => void }) {
    const theme = useTheme()
    const t = useTranslations('mobileTemplates.library')
    return (
        <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={member.agent.name} style={({ pressed }) => ({ flexDirection: 'row', gap: spacing.md, padding: spacing.md, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: pressed ? theme.muted : theme.card })}>
            <Face agent={member.agent} template={member.template} size={52} />
            <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="headline">{member.agent.name}</AppText>
                {!!member.agent.role && (
                    <AppText variant="footnote" tone="muted">
                        {member.agent.role}
                    </AppText>
                )}
                {member.template.agents.length > 1 && (
                    <AppText variant="caption" tone="muted">
                        {t('fromTemplate', { title: member.template.title })}
                    </AppText>
                )}
                <View style={{ marginTop: spacing.xs }}>
                    <ToolRow tools={member.connectors} />
                </View>
            </View>
        </Pressable>
    )
}

export function UseCaseRow({ useCase, onPress }: { useCase: UseCase; onPress?: () => void }) {
    const theme = useTheme()
    const t = useTranslations('mobileTemplates.library')
    return (
        <Pressable onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={useCase.name} style={({ pressed }) => ({ gap: spacing.sm, padding: spacing.md, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: pressed ? theme.muted : theme.card })}>
            <AppText variant="headline">{useCase.name}</AppText>
            {!!useCase.summary && (
                <AppText variant="footnote" tone="muted">
                    {useCase.summary}
                </AppText>
            )}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                <Face agent={useCase.agent} template={useCase.template} size={22} />
                <AppText variant="caption" medium style={{ flex: 1 }} numberOfLines={1}>
                    {t('by', { name: useCase.agent.name })}
                </AppText>
                <ToolRow tools={useCase.connectors} size={18} />
            </View>
        </Pressable>
    )
}
