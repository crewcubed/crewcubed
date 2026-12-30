import type { ConfigContext, ExpoConfig } from 'expo/config'

// Kept in sync with src/config/brand.ts. Expo evaluates this file as JavaScript, so it cannot import that module.
const BRAND_NAME = 'Crew Cubed'
const APP_SLUG = 'crew-cubed'
const APP_SCHEME = 'crewcubed'
const BUNDLE_ID = 'com.crewcubed.app'
const DEFAULT_API_URL = 'https://app.crewcubed.com'
const DEFAULT_SUPABASE_URL = 'https://sucqmcejnrnvcdnrwhld.supabase.co'
const DEFAULT_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_v6_4LRmLNE_X04HN3Z_kww_xk7vPpCL'
const DEFAULT_PASSKEY_DOMAINS = 'app.crewcubed.com'
const ICON = './assets/images/icon.png'
const ADAPTIVE_ICON = './assets/images/adaptive-icon.png'
const ADAPTIVE_ICON_MONOCHROME = './assets/images/adaptive-icon-monochrome.png'
const SPLASH_IMAGE = './assets/images/splash.png'
const FAVICON = './assets/images/favicon.png'
const SPLASH_BACKGROUND = '#000000'

// Expo evaluates this file in Node, but the app's TypeScript program has no Node types: the two
// Node calls it makes are declared here rather than pulling Node's globals into the whole app.
declare const require: (id: 'node:fs') => { existsSync(path: string): boolean; readFileSync(path: string, encoding: 'utf8'): string }
const { existsSync, readFileSync } = require('node:fs')

const HUB_DEFAULTS: Record<string, string> = {
    EXPO_PUBLIC_API_URL: DEFAULT_API_URL,
    EXPO_PUBLIC_SUPABASE_URL: DEFAULT_SUPABASE_URL,
    EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY: DEFAULT_SUPABASE_PUBLISHABLE_KEY,
    EXPO_PUBLIC_PASSKEY_DOMAINS: DEFAULT_PASSKEY_DOMAINS,
}

// Defaults so a build talks to the Crew Cubed hub without anyone typing a server. A set env var wins.
function applyHubDefaults(): void {
    for (const [name, value] of Object.entries(HUB_DEFAULTS)) {
        if (!process.env[name]) process.env[name] = value
    }
}

// The EAS project this fork builds and updates through. Nothing is committed: EXPO_OWNER and
// EAS_PROJECT_ID come from the environment (local shell or the EAS environment of the profile).
function easProject(): { owner?: string; projectId?: string } {
    return { owner: process.env.EXPO_OWNER, projectId: process.env.EAS_PROJECT_ID }
}

function withEasProject(config: ConfigContext['config']): ConfigContext['config'] {
    const { owner, projectId } = easProject()
    if (!projectId) return { ...config, owner }
    return {
        ...config,
        owner,
        extra: { ...config.extra, eas: { ...config.extra?.eas, projectId } },
        updates: { ...config.updates, url: `https://u.expo.dev/${projectId}`, enabled: true },
    }
}

// The build number EAS keeps (appVersionSource "remote") reaches the iOS app only through the config:
// without this an iOS build ships as build 1, which the hub refuses. Android takes it on its own.
function withEasBuildNumber(config: ConfigContext['config']): ConfigContext['config'] {
    const buildNumber = process.env.EAS_BUILD_IOS_BUILD_NUMBER?.trim()
    if (!buildNumber) return config
    return { ...config, ios: { ...config.ios, buildNumber } }
}

const STORE_PROFILES = ['production', 'preview']
const REQUIRED_HUB_VARIABLES = ['EXPO_PUBLIC_API_URL', 'EXPO_PUBLIC_SUPABASE_URL', 'EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY'] as const

function assertStoreBuildHasHub(): void {
    if (process.env.EAS_BUILD !== 'true' || !STORE_PROFILES.includes(process.env.EAS_BUILD_PROFILE ?? '')) return
    const missing = REQUIRED_HUB_VARIABLES.filter(name => !process.env[name])
    if (missing.length === 0) return
    throw new Error(`Store build "${process.env.EAS_BUILD_PROFILE}" has no hub to point at: set ${missing.join(', ')} in its EAS environment.`)
}

// Firebase's file for Android push, from the GOOGLE_SERVICES_JSON file variable of the build's EAS
// environment. Without it the app builds and runs on Android, it just never gets a push token. The
// Google Services Gradle plugin refuses a file that does not name the app's package, so a build whose
// package the file does not list goes without it too.
const GOOGLE_SERVICES_FILE = process.env.GOOGLE_SERVICES_JSON

type GoogleServices = { client?: { client_info?: { android_client_info?: { package_name?: string } } }[] }

function googleServicesName(androidPackage: string | undefined): boolean {
    if (!GOOGLE_SERVICES_FILE || !existsSync(GOOGLE_SERVICES_FILE)) return false
    const { client = [] } = JSON.parse(readFileSync(GOOGLE_SERVICES_FILE, 'utf8')) as GoogleServices
    return client.some(entry => entry.client_info?.android_client_info?.package_name === androidPackage)
}

function withGoogleServices(config: ConfigContext['config']): ConfigContext['config'] {
    if (!googleServicesName(config.android?.package)) return config
    return { ...config, android: { ...config.android, googleServicesFile: GOOGLE_SERVICES_FILE } }
}

// The Android development client installs beside the store app, as `com.crewcubed.app.dev`.
const androidDevClient = process.env.RERUN_ANDROID_DEV_CLIENT === '1'

function withAndroidDevClient(config: ConfigContext['config']): ConfigContext['config'] {
    if (!androidDevClient) return config
    return { ...config, android: { ...config.android, package: `${config.android?.package}.dev` } }
}

// A free Apple ID (personal team) cannot claim a bundle ID some other team may own. Local dev builds
// set RERUN_PERSONAL_TEAM=1 so they install on a real iPhone without a paid Apple Developer account.
// Store builds leave it unset. Such a team cannot sign the push capability either, so its builds leave
// the notifications plugin out: the app runs, it just never gets a push token.
const personalTeam = process.env.RERUN_PERSONAL_TEAM === '1'
const paidTeam = process.env.RERUN_PAID_TEAM === '1'

// The languages iOS and Android offer in the app's own settings, and the permission prompts in each of
// them. The English prompts of app.json stay the default for any other language. Android only lists an
// app under its per-app language setting once the app declares them (localeConfig), and switches the
// language in place rather than restarting the screen.
const APP_LANGUAGES = ['en', 'fr', 'es', 'pt-BR', 'de', 'tr', 'ar', 'zh-Hans', 'zh-Hant', 'he', 'ko', 'ro', 'uk', 'nl', 'vi', 'ja', 'it', 'ru', 'bg', 'sr', 'mk', 'cs', 'pl', 'id', 'ms'] as const

function withLanguages(config: ConfigContext['config']): ConfigContext['config'] {
    return {
        ...config,
        // [CREW-CUBED] The permission prompts name Crew Cubed: ours, beside Rerun's untouched ./locales.
        locales: Object.fromEntries(APP_LANGUAGES.map(language => [language, `./crew-cubed/locales/${language}.json`])),
        ios: { ...config.ios, infoPlist: { ...config.ios?.infoPlist, CFBundleLocalizations: [...APP_LANGUAGES] } },
        plugins: [...(config.plugins ?? []), ['expo-localization', { supportedLocales: { android: [...APP_LANGUAGES] }, allowDynamicLocaleChangesAndroid: true }]],
    }
}

// Passkeys work on a domain that names the app in its apple-app-site-association (iOS) and
// assetlinks.json (Android), both served by the hub. EXPO_PUBLIC_PASSKEY_DOMAINS lists them; the
// default is the Crew Cubed hub, read again at runtime by src/auth/second-step.ts.
function withPasskeyDomains(config: ConfigContext['config']): ConfigContext['config'] {
    const domains = (process.env.EXPO_PUBLIC_PASSKEY_DOMAINS ?? '')
        .split(',')
        .map((domain: string) => domain.trim())
        .filter(Boolean)
    if (domains.length === 0) return config
    const associatedDomains = [...(config.ios?.associatedDomains ?? []), ...domains.map((domain: string) => `webcredentials:${domain}`)]
    return { ...config, ios: { ...config.ios, associatedDomains } }
}

// Google sign-in uses this install's own OAuth clients. Unset, the plugin stays out so a build does
// not carry another product's reversed client id. EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID is the iOS client
// id (`….apps.googleusercontent.com`); the URL scheme is that id reversed.
function withGoogleSignIn(config: ConfigContext['config']): ConfigContext['config'] {
    const iosClientId = process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID?.trim()
    const plugins = (config.plugins ?? []).filter(plugin => (Array.isArray(plugin) ? plugin[0] : plugin) !== '@react-native-google-signin/google-signin')
    if (!iosClientId) return { ...config, plugins }
    const client = iosClientId.replace(/\.apps\.googleusercontent\.com$/, '')
    return { ...config, plugins: [...plugins, ['@react-native-google-signin/google-signin', { iosUrlScheme: `com.googleusercontent.apps.${client}` }]] }
}

const SPLASH = {
    backgroundColor: SPLASH_BACKGROUND,
    image: SPLASH_IMAGE,
    resizeMode: 'contain' as const,
    imageWidth: 280,
    dark: { backgroundColor: SPLASH_BACKGROUND, image: SPLASH_IMAGE },
}

// The Apple Watch app and CarPlay carry Rerun's name and app group, and Apple has granted neither to our team
// (docs/crew-cubed/patch-surface.md).
const NOT_OURS_YET: ReadonlySet<string | undefined> = new Set(['./plugins/with-watch', './plugins/with-carplay'])

function withBrand(config: ConfigContext['config']): ConfigContext['config'] {
    const plugins = (config.plugins ?? [])
        .filter(plugin => !NOT_OURS_YET.has(Array.isArray(plugin) ? plugin[0] : plugin))
        .map(plugin => (Array.isArray(plugin) && plugin[0] === 'expo-splash-screen' ? ['expo-splash-screen', SPLASH] : plugin))
    return {
        ...config,
        name: BRAND_NAME,
        slug: APP_SLUG,
        scheme: APP_SCHEME,
        icon: ICON,
        plugins: plugins as NonNullable<ConfigContext['config']['plugins']>,
        ios: {
            ...config.ios,
            bundleIdentifier: BUNDLE_ID,
            infoPlist: {
                ...config.ios?.infoPlist,
                NSLocalNetworkUsageDescription: `${BRAND_NAME} connects to a ${BRAND_NAME} server on your local network when you choose one.`,
            },
        },
        android: {
            ...config.android,
            package: BUNDLE_ID,
            // The browser sign-in ("Use your browser") returns through Rerun's `rerun://oauth/callback`: the auth
            // session only catches it when the app answers that address (docs/crew-cubed/connect-apps.md).
            // An invitation's page opens `rerun://invite/<token>` the same way. Narrow on purpose: not every `rerun://` link.
            intentFilters: [
                ...(config.android?.intentFilters ?? []),
                { action: 'VIEW', category: ['BROWSABLE', 'DEFAULT'], data: [{ scheme: 'rerun', host: 'oauth', pathPrefix: '/callback' }] },
                { action: 'VIEW', category: ['BROWSABLE', 'DEFAULT'], data: [{ scheme: 'rerun', host: 'invite' }] },
            ],
            adaptiveIcon: {
                foregroundImage: ADAPTIVE_ICON,
                monochromeImage: ADAPTIVE_ICON_MONOCHROME,
                backgroundColor: SPLASH_BACKGROUND,
            },
        },
        web: { ...config.web, favicon: FAVICON },
    }
}

const HEALTH = './plugins/with-health'

// Health Connect and Apple Health, on unless the build turns them off: each store reviews the health
// permissions of an app on their own, so a fork or a white label app may ship without them.
function withHealth(config: ConfigContext['config']): ConfigContext['config'] {
    // Android keeps the library's code, which cannot be left out on its own: src/health/reader.android.ts reads this.
    if (process.env.RERUN_MOBILE_HEALTH !== 'on') // [CREW-CUBED] off until asked for (docs/crew-cubed/patch-surface.md)
        return { ...config, extra: { ...config.extra, healthData: false } }
    return { ...config, plugins: [...(config.plugins ?? []), HEALTH] }
}

const PERSONAL_TEAM_DROPS: ReadonlySet<string | undefined> = new Set(['expo-notifications', 'expo-widgets', './plugins/with-notification-service', './plugins/with-watch'])
// Apple grants CarPlay to the app's own team only: no personal profile carries it, a paid one neither.
const CAR_PLAY = './plugins/with-carplay'

export default ({ config: base }: ConfigContext): ExpoConfig => {
    applyHubDefaults()
    assertStoreBuildHasHub()
    const config = withGoogleSignIn(withPasskeyDomains(withGoogleServices(withAndroidDevClient(withHealth(withBrand(withLanguages(withEasBuildNumber(withEasProject(base)))))))))
    if (!personalTeam) return config as ExpoConfig

    return {
        ...config,
        name: config.name!,
        slug: config.slug!,
        // A free Apple ID gets neither push, nor the communication notifications that carry a portrait, nor
        // an app group, which the widgets and the watch app share their data through.
        // A paid one (RERUN_PAID_TEAM=1) keeps both, to try them on a phone.
        plugins: config.plugins?.filter(plugin => {
            const name = Array.isArray(plugin) ? plugin[0] : plugin
            return name !== CAR_PLAY && (paidTeam || !PERSONAL_TEAM_DROPS.has(name))
        }),
        ios: {
            ...config.ios,
            // Associated domains need a paid team too: a free one signs no passkey either.
            associatedDomains: paidTeam ? config.ios?.associatedDomains : undefined,
            bundleIdentifier: process.env.RERUN_IOS_BUNDLE_ID ?? `${config.ios?.bundleIdentifier}.dev`,
        },
    }
}
