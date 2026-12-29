import { trimEndMatching } from './slug.js'

export function trimBaseUrl(baseUrl: string): string {
    return trimEndMatching(baseUrl.trim(), /\//)
}
