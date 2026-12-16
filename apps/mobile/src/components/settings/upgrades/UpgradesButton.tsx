// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Upgrades on Home, right after Templates, as the desktop has it under Templates in its sidebar
// (Jason, 2026-12-16). Settings keeps its row too.
import { router } from 'expo-router'
import { useTranslations } from 'use-intl'

import { GlassButton } from '@/components/ui/GlassButton'
import { SERVICE_ORIGIN } from '@/config/crew-cubed-service'

const openUpgrades = () => router.push('/settings/upgrades')

export function UpgradesButton() {
    const t = useTranslations('mobileUpgrades.screen')
    if (!SERVICE_ORIGIN) return null
    return <GlassButton symbol="arrow-up" label={t('title')} onPress={openUpgrades} />
}
