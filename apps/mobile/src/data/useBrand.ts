import { wordmarkFor, type Me } from '@rerun/contracts'

import { useAuth } from '@/auth/AuthProvider'
import { BRAND_NAME, PRIVACY_URL, TERMS_URL } from '@/config/brand'

// What the app calls the product in the open workspace: the organization's name where one runs it. A hub
// older than the field, or an account not read yet, says nothing: Crew Cubed.
export function useBrandName(): string {
    return useWorkspaceBrand()?.name ?? BRAND_NAME
}

// Whether an organization runs the open workspace: Rerun's own offers and addresses are not for its people.
export function useUnderBrand(): boolean {
    return useWorkspaceBrand() !== null
}

// The organization's full logo for the page's theme, worn in place of the workspace's icon and name:
// the version it gave for that theme, else its other one. Null without one, and from an older hub.
export function useWorkspaceWordmark(scheme: 'light' | 'dark'): string | null {
    const wordmark = useWorkspaceBrand()?.wordmark
    return wordmark ? wordmarkFor(wordmark, scheme) : null
}

// The organization that runs the open workspace, or null under Rerun's own.
function useWorkspaceBrand(): NonNullable<Me['workspace']['brand']> | null {
    return useAuth().me?.workspace.brand ?? null
}

// A legal page. The terms are always ours: the organization's address for them opens the download page, since the web
// sign-in page has no other link for its download button (Jason, 2026-12-31).
export function useLegalUrl(page: 'privacy' | 'terms'): string {
    const brand = useWorkspaceBrand()
    return page === 'terms' ? TERMS_URL : brand?.privacyUrl || PRIVACY_URL
}
