// [CREW-CUBED] Crew Collab. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Crew Collab in a tab: its own page in a web view, opened with a ticket the app got (door.ts).
import { bestEffort, COLLAB_OPEN_PATH, COLLAB_TICKET_HEADER, collabLink } from '@rerun/contracts'
import { useIsFocused } from 'expo-router'
import * as Sharing from 'expo-sharing'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, Linking, Platform, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { WebView } from 'react-native-webview'
import type { ShouldStartLoadRequest } from 'react-native-webview/lib/WebViewTypes'
import { useTranslations } from 'use-intl'

import { cachedFile } from '@/api/files'
import { collabDoor, useCollabScreen } from '@/collab/door'
import { createCollabMoves, PAGE_SCRIPT, savedName } from '@/collab/links'
import { AppText } from '@/components/ui/AppText'
import { Button } from '@/components/ui/Button'
import { useSystemBack } from '@/lib/system-back'
import { useTheme } from '@/theme/theme'
import { spacing } from '@/theme/tokens'

export function CollabScreen({ origin }: { origin: string }) {
    const theme = useTheme()
    const insets = useSafeAreaInsets()
    const t = useTranslations('mobileCollab')
    const isFocused = useIsFocused()
    const screen = useCollabScreen()

    useEffect(() => {
        collabDoor?.want(isFocused)
    }, [isFocused])

    // The tab went with a page open (the sign-in stays): its next page needs a ticket of its own.
    useEffect(
        () => () => {
            collabDoor?.want(false)
            collabDoor?.lost()
        },
        []
    )

    return (
        <View style={{ flex: 1, backgroundColor: theme.background, paddingTop: insets.top }}>
            {screen.kind === 'page' ? (
                <CollabPage key={screen.ticket} origin={origin} ticket={screen.ticket} isFocused={isFocused} />
            ) : (
                <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.lg, padding: spacing.xl }}>
                    {screen.kind === 'notice' ? (
                        <>
                            <AppText tone="muted" accessibilityRole="alert" style={{ textAlign: 'center' }}>
                                {t(screen.why)}
                            </AppText>
                            <Button label={t('tryAgain')} variant="secondary" onPress={() => collabDoor?.retry()} />
                        </>
                    ) : (
                        <ActivityIndicator accessibilityLabel={t('opening')} color={theme.mutedForeground} />
                    )}
                </View>
            )}
        </View>
    )
}

const openOutside = (url: string) => bestEffort(Linking.openURL(url), 'mobile.collab.link')

async function saveFile(url: string): Promise<void> {
    await Sharing.shareAsync(await cachedFile(null, url, savedName(url)))
}

function CollabPage({ origin, ticket, isFocused }: { origin: string; ticket: string; isFocused: boolean }) {
    const theme = useTheme()
    const page = useRef<WebView<object>>(null)
    const [canGoBack, setCanGoBack] = useState(false)
    const source = useMemo(() => ({ uri: `${origin}${COLLAB_OPEN_PATH}`, headers: { [COLLAB_TICKET_HEADER]: ticket } }), [origin, ticket])
    const [move] = useState(() => createCollabMoves(origin))

    useSystemBack(isFocused && canGoBack, () => page.current?.goBack())

    const mayLoad = (request: ShouldStartLoadRequest): boolean => {
        if (request.isTopFrame === false) return request.url.startsWith(`${origin}/`) || /^(about|blob):/.test(request.url)
        const next = move(request.url)
        if (next.stay) return true
        if (next.save) bestEffort(saveFile(next.save), 'mobile.collab.save')
        if (next.open) openOutside(next.open)
        return false
    }

    return (
        <WebView
            ref={page}
            source={source}
            style={{ flex: 1, backgroundColor: theme.background }}
            // Nothing of the page stays on the phone. On Android this would empty the cookies of every web view.
            incognito={Platform.OS === 'ios'}
            originWhitelist={['*']}
            thirdPartyCookiesEnabled={false}
            setSupportMultipleWindows={false}
            allowsBackForwardNavigationGestures
            allowsInlineMediaPlayback
            mediaCapturePermissionGrantType="grantIfSameHostElseDeny"
            injectedJavaScriptBeforeContentLoaded={PAGE_SCRIPT}
            onMessage={({ nativeEvent }) => {
                if (collabLink(nativeEvent.data, origin) === 'outside') openOutside(nativeEvent.data)
            }}
            onShouldStartLoadWithRequest={mayLoad}
            onNavigationStateChange={navigation => {
                setCanGoBack(navigation.canGoBack)
                // Another website got in while the app was too busy to say no: it goes before it can ask for anything.
                if (/^https?:/.test(navigation.url) && !navigation.url.startsWith(`${origin}/`)) collabDoor?.dropped()
                else collabDoor?.landed(navigation.url)
            }}
            onHttpError={({ nativeEvent }) => collabDoor?.landed(nativeEvent.url, nativeEvent.statusCode)}
            onError={() => collabDoor?.lost()}
            onContentProcessDidTerminate={() => page.current?.reload()}
            onRenderProcessGone={() => collabDoor?.dropped()}
        />
    )
}
