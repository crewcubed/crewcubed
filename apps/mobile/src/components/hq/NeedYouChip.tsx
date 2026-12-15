// [CREW-CUBED] Crew HQ. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// "N need you", fixed at the top of Crew HQ, as the desktop's HQ/NeedYouChip.tsx. Each tap goes to the
// next raised hand in building order; a Crew Member who is not drawn has its chat opened instead.

import { useRef } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useTranslations } from 'use-intl'

import { AppText } from '@/components/ui/AppText'
import { useTheme } from '@/theme/theme'

type Props = { waiting: readonly string[]; drawn: (id: string) => boolean; onShow(id: string): void; onOpen(id: string): void }

export function NeedYouChip({ waiting, drawn, onShow, onOpen }: Props) {
    const theme = useTheme()
    const t = useTranslations('mobileHq.hq')
    const next = useRef(0)
    if (waiting.length === 0) return null
    const go = () => {
        const id = waiting[next.current % waiting.length]
        next.current += 1
        if (drawn(id)) onShow(id)
        else onOpen(id)
    }
    return (
        <Pressable testID="hq-need-you" accessibilityRole="button" onPress={go} hitSlop={6} style={[styles.chip, { backgroundColor: theme.attention }]}>
            <View style={styles.dot} />
            <AppText style={styles.text}>{t('needYou', { n: waiting.length })}</AppText>
        </Pressable>
    )
}

const styles = StyleSheet.create({
    chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 4, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 4 },
    dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#ffffff' },
    text: { fontSize: 13, lineHeight: 18, fontWeight: '600', color: '#ffffff' },
})
