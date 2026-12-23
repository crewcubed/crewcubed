// [CREW-CUBED] An invitation opens in our app under Rerun's scheme, which the hosted page writes, and under ours.
import { forgetInvite, holdInvite, usePendingInvite } from './invite-link'
import { renderHook } from '@testing-library/react-native'

const TOKEN = '3f2b8c1a-9d4e-4f6a-8b7c-1d2e3f4a5b6c'

it.each(['rerun', 'crewcubed'])('takes %s://invite', async scheme => {
    expect(holdInvite(`${scheme}://invite/${TOKEN}?server=${encodeURIComponent('https://app.crewcubed.com')}`)).toBe(true)
    const { result } = await renderHook(() => usePendingInvite())
    expect(result.current).toMatchObject({ token: TOKEN, server: 'https://app.crewcubed.com' })
    forgetInvite(result.current!.id)
})

it('leaves any other scheme alone', () => {
    expect(holdInvite(`https://invite/${TOKEN}`)).toBe(false)
})
