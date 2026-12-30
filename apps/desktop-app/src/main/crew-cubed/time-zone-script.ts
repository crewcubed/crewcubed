// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Saves the workspace's time zone through the hosted page's own form, Settings → General: the hub takes it from nowhere
// else, and that form gives it to the whole crew (docs/crew-cubed/designs/check-in-time-zone.md).

// Settings may hold changes not saved yet, and a dialog is something the person is in the middle of.
export const PAGE_IS_BUSY = `Boolean(document.querySelector('[data-settings-view], [role="dialog"], [role="alertdialog"]'))`

// Run with General open. Answers whether the form took it: the main process then asks the hub what it kept.
export const saveZoneScript = (zone: string): string => `(${SAVE_ZONE})(${JSON.stringify(zone)})`

const SAVE_ZONE = `async (ZONE) => {
    const until = async (find, tries = 100) => {
        for (let i = 0; i < tries; i++) {
            const found = find()
            if (found) return found
            await new Promise((next) => setTimeout(next, 50))
        }
        return null
    }
    const text = (node) => node.textContent.trim()
    const inView = (selector) => [...document.querySelectorAll('[data-settings-view] ' + selector)]
    // The picker shows UTC while the workspace has no zone.
    const picker = await until(() => inView('button[data-slot="popover-trigger"]').find((button) => text(button) === 'UTC'))
    if (!picker) return false
    picker.click()
    const search = await until(() => document.querySelector('input[cmdk-input]'))
    if (!search) return false
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(search, ZONE)
    search.dispatchEvent(new Event('input', { bubbles: true }))
    // A zone the device still calls by its former name is found under its current one, alone.
    const option = await until(() => {
        const options = [...document.querySelectorAll('[cmdk-item]')]
        return options.find((item) => text(item) === ZONE) ?? (options.length === 1 ? options[0] : null)
    })
    if (!option) return false
    option.click()
    const save = () => inView('form button[type="submit"]').find((button) => !button.disabled)
    const button = await until(save)
    if (!button) return false
    button.click()
    return Boolean(await until(() => !save(), 300))
}`

export const CLOSE_SETTINGS = `(() => {
    const url = new URL(location.href)
    if (!url.searchParams.has('settings')) return
    url.searchParams.delete('settings')
    history.replaceState(null, '', url.pathname + url.search + url.hash)
    dispatchEvent(new PopStateEvent('popstate'))
})()`
