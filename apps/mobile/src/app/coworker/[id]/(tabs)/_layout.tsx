import { useLocalSearchParams, useNavigation } from 'expo-router'
import { NativeTabs } from 'expo-router/native-tabs'
import { useTranslations } from 'use-intl'

import { CoworkerProfileProvider } from '@/components/coworker/profile/CoworkerProfileProvider'
import { useTheme } from '@/theme/theme'
import { brand } from '@/theme/tokens'

const tabIcons = {
    apps: require('../../../../../assets/images/tabs/apps.png'),
    routines: require('../../../../../assets/images/tabs/routines.png'),
    files: require('../../../../../assets/images/tabs/files.png'),
    computer: require('../../../../../assets/images/tabs/computer.png'),
    settings: require('../../../../../assets/images/tabs/settings.png'),
}

// A coworker's card: its sections in the native tab bar at the bottom of the screen, the card's top
// above each of them (RER-1297). `/coworker/<id>` opens on Apps, `/coworker/<id>/routines` on its tab.
// Android draws its own icons from small PNGs (assets/images/tabs): the Material icons it would
// otherwise use need expo-symbols, a native module the app does not ship (adding one changes the
// iOS runtime too). The indicator stays off, every label shows.
export default function CoworkerCardLayout() {
    const { id: agentId, name, from } = useLocalSearchParams<{ id: string; name?: string; from?: 'chat' }>()
    const navigation = useNavigation()
    const theme = useTheme()
    const t = useTranslations('mobileCoworker.profile.tabs')
    return (
        <CoworkerProfileProvider agentId={agentId} nameParam={name} from={from} onBack={() => navigation.goBack()}>
            <NativeTabs tintColor={theme.scheme === 'dark' ? brand.soft : brand.base} minimizeBehavior="never" labelVisibilityMode="labeled" disableIndicator>
                <NativeTabs.Trigger name="index">
                    <NativeTabs.Trigger.Icon sf={{ default: 'square.grid.2x2', selected: 'square.grid.2x2.fill' }} src={tabIcons.apps} />
                    <NativeTabs.Trigger.Label>{t('apps')}</NativeTabs.Trigger.Label>
                </NativeTabs.Trigger>
                <NativeTabs.Trigger name="routines">
                    <NativeTabs.Trigger.Icon sf="clock" src={tabIcons.routines} />
                    <NativeTabs.Trigger.Label>{t('routines')}</NativeTabs.Trigger.Label>
                </NativeTabs.Trigger>
                <NativeTabs.Trigger name="files">
                    <NativeTabs.Trigger.Icon sf={{ default: 'folder', selected: 'folder.fill' }} src={tabIcons.files} />
                    <NativeTabs.Trigger.Label>{t('files')}</NativeTabs.Trigger.Label>
                </NativeTabs.Trigger>
                <NativeTabs.Trigger name="computer">
                    <NativeTabs.Trigger.Icon sf="desktopcomputer" src={tabIcons.computer} />
                    <NativeTabs.Trigger.Label>{t('computer')}</NativeTabs.Trigger.Label>
                </NativeTabs.Trigger>
                <NativeTabs.Trigger name="settings">
                    <NativeTabs.Trigger.Icon sf={{ default: 'gearshape', selected: 'gearshape.fill' }} src={tabIcons.settings} />
                    <NativeTabs.Trigger.Label>{t('settings')}</NativeTabs.Trigger.Label>
                </NativeTabs.Trigger>
            </NativeTabs>
        </CoworkerProfileProvider>
    )
}
