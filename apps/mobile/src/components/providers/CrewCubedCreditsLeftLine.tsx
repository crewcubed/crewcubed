// [CREW-CUBED] Upgrades, Jason 2026-12-18: the line under Crew Cubed in AI Providers with the workspace's AI
// credits left (read by useCrewCubedCreditsLeft). Kept apart from it so Rerun's list tests need no sign-in.
import { useTranslations } from 'use-intl'

import { AppText } from '@/components/ui/AppText'

export function CrewCubedCreditsLeft({ left }: { left: number | null | undefined }) {
    const t = useTranslations('mobileUpgrades.screen')
    if (left === null || left === undefined) return null
    return (
        <AppText testID="provider-credits-left" variant="footnote" tone="muted">
            {t('balanceShort', { count: left })}
        </AppText>
    )
}
