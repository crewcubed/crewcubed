// [CREW-CUBED] The ways into the template library from Rerun's Home: a button beside the inbox, and
// a call to browse when the workspace has no Crew Member yet.
import { router } from 'expo-router'
import { View } from 'react-native'
import { useTranslations } from 'use-intl'

import { useTemplateLibrary } from '@/components/templates/template-access'
import { GlassButton } from '@/components/ui/GlassButton'
import { PillButton } from '@/components/ui/PillButton'
import { spacing } from '@/theme/tokens'

const openLibrary = () => router.push('/templates')

export function TemplatesButton() {
    const t = useTranslations('mobileTemplates.library')
    const available = useTemplateLibrary()
    if (!available) return null
    return <GlassButton symbol="layout-grid" label={t('browse')} onPress={openLibrary} />
}

export function BrowseTemplates({ inset }: { inset: number }) {
    const t = useTranslations('mobileTemplates.library')
    const available = useTemplateLibrary()
    if (!available) return null
    return (
        <View style={{ alignItems: 'flex-start', paddingHorizontal: inset, paddingTop: spacing.md }}>
            <PillButton label={t('browse')} variant="secondary" onPress={openLibrary} />
        </View>
    )
}
