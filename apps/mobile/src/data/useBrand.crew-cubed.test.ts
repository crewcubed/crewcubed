// [CREW-CUBED]
import { renderHook } from '@testing-library/react-native'

import { useLegalUrl } from './useBrand'

let mockBrand: { privacyUrl: string | null; termsUrl: string | null } | null = null
jest.mock('@/auth/AuthProvider', () => ({ useAuth: () => ({ me: mockBrand && { workspace: { brand: mockBrand } } }) }))

const legal = async (page: 'privacy' | 'terms') => (await renderHook(() => useLegalUrl(page))).result.current

describe('the legal pages', () => {
    it('opens our own before sign-in', async () => {
        mockBrand = null
        expect([await legal('privacy'), await legal('terms')]).toEqual(['https://crewcubed.com/privacy', 'https://crewcubed.com/terms'])
    })
    it('never takes the terms from the organization, whose address opens the download page', async () => {
        mockBrand = { privacyUrl: 'https://crewcubed.com/privacy/', termsUrl: 'https://crewcubed.com/download/' }
        expect([await legal('privacy'), await legal('terms')]).toEqual(['https://crewcubed.com/privacy/', 'https://crewcubed.com/terms'])
    })
})
