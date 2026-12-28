// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// Asks for a name over a window: Electron's own dialogs have no text field. A session of its own, kept in memory, with
// no preload and no scripts (name-form.ts).
import { BrowserWindow } from 'electron'
import { nameAnswer, namePageUrl, type NameQuestion } from './name-form'

const PARTITION = 'crew-cubed-name'
const SIZE = { width: 440, height: 300 }

// '' when the person left it empty, null when they cancelled or closed the window.
export function askName(over: BrowserWindow | null, question: NameQuestion): Promise<string | null> {
    return new Promise(resolve => {
        const window = new BrowserWindow({
            ...SIZE,
            useContentSize: true,
            title: question.message,
            ...(over ? { parent: over, modal: true } : {}),
            resizable: false,
            minimizable: false,
            maximizable: false,
            fullscreenable: false,
            show: false,
            webPreferences: { partition: PARTITION, sandbox: true, contextIsolation: true, nodeIntegration: false, javascript: false, spellcheck: false },
        })
        let answer: string | null = null
        const contents = window.webContents
        contents.on('will-navigate', (event, next) => {
            event.preventDefault()
            answer = nameAnswer(next)
            window.close()
        })
        contents.setWindowOpenHandler(() => ({ action: 'deny' }))
        contents.on('before-input-event', (event, input) => {
            if (input.type !== 'keyDown' || input.key !== 'Escape') return
            event.preventDefault()
            window.close()
        })
        window.once('ready-to-show', () => window.show())
        window.once('closed', () => resolve(answer))
        window.loadURL(namePageUrl(question)).catch(() => {
            if (!window.isDestroyed()) window.close()
        })
    })
}
