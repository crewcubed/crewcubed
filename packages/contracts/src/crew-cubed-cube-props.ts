// [CREW-CUBED] Template cards. Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// What each cube agent holds, and the words that call for it, so a template's coworkers wear the cube
// that fits their job and tools: Dash's magnifier for a lead scout, Leo's calculator for a bookkeeper.

import { CUBE_NAMES, HASHED_CUBES, type HOME_CUBE_NAMES } from './crew-cubed-cubes.js'

// Chief's cube and the Home Crew's are picked only: no word and no hash ever lands a template's coworker on one.
type CubeName = Exclude<(typeof CUBE_NAMES)[number], 'Chief' | (typeof HOME_CUBE_NAMES)[number]>

const CUBE_WORDS: Record<CubeName, readonly string[]> = {
    Chase: ['phone', 'call', 'calls', 'sms', 'text', 'texting', 'whatsapp', 'twilio', 'voice', 'receptionist', 'dialer'],
    Grace: ['tablet', 'app', 'apps', 'admin', 'dashboard', 'forms', 'typeform', 'airtable', 'notion', 'portal'],
    Leo: ['accounting', 'accountant', 'bookkeeper', 'bookkeeping', 'invoice', 'invoices', 'tax', 'taxes', 'quickbooks', 'xero', 'payroll', 'expenses', 'finance'],
    Quinn: ['writer', 'writing', 'copy', 'copywriter', 'blog', 'article', 'articles', 'content', 'editor', 'docs', 'script'],
    Faye: ['support', 'customer', 'customers', 'help', 'helpdesk', 'chat', 'intercom', 'zendesk', 'tickets', 'faq'],
    Holly: ['calendar', 'schedule', 'scheduling', 'booking', 'bookings', 'appointment', 'appointments', 'calendly', 'meeting', 'meetings', 'planner'],
    Dash: ['research', 'researcher', 'scout', 'leads', 'lead', 'prospect', 'prospecting', 'seo', 'search', 'analyst', 'monitor', 'audit', 'apollo'],
    Blaze: ['marketing', 'marketer', 'ads', 'campaign', 'campaigns', 'promo', 'growth', 'outreach', 'announcement', 'launch'],
    Milo: ['email', 'emails', 'gmail', 'outlook', 'newsletter', 'mail', 'inbox', 'mailchimp', 'follow', 'followup', 'drip'],
    Bolt: ['security', 'compliance', 'privacy', 'risk', 'guard', 'fraud', 'backup', 'password'],
    Judd: ['legal', 'lawyer', 'law', 'contract', 'contracts', 'paralegal', 'policy', 'terms', 'docusign'],
    Belle: ['coffee', 'cafe', 'restaurant', 'hospitality', 'barista', 'food', 'menu'],
    Sparky: ['ideas', 'idea', 'brainstorm', 'strategy', 'innovation', 'product', 'insights', 'coach', 'advisor'],
    Hue: ['design', 'designer', 'brand', 'branding', 'canva', 'figma', 'logo', 'creative', 'graphics'],
    Winston: ['concierge', 'front', 'desk', 'hotel', 'guest', 'guests', 'reservation', 'reservations', 'host'],
    Gizmo: ['repair', 'maintenance', 'operations', 'ops', 'devops', 'fix', 'technician', 'it'],
    Sprocket: ['automation', 'automate', 'workflow', 'workflows', 'zapier', 'n8n', 'make', 'integration', 'integrations', 'sync', 'api'],
    Stanley: ['shipping', 'shipment', 'orders', 'order', 'fulfillment', 'inventory', 'logistics', 'warehouse', 'shipstation', 'delivery'],
    Atlas: ['travel', 'trip', 'global', 'world', 'translation', 'translator', 'language', 'languages', 'international'],
    Stella: ['reviews', 'review', 'reputation', 'rating', 'ratings', 'testimonials', 'feedback', 'google business'],
    Penny: ['budget', 'budgeting', 'savings', 'payments', 'payment', 'stripe', 'billing', 'subscriptions', 'money', 'cash'],
    Trek: ['maps', 'map', 'local', 'route', 'routes', 'location', 'locations', 'field', 'google maps', 'territory'],
    Tempo: ['time', 'timesheet', 'tracking', 'deadline', 'deadlines', 'productivity', 'reminder', 'reminders', 'tasks', 'todo'],
    Poppy: ['photo', 'photos', 'photography', 'instagram', 'social', 'tiktok', 'pinterest', 'images', 'camera'],
    Morgan: ['business', 'consultant', 'consulting', 'manager', 'management', 'executive', 'operations manager', 'proposal', 'proposals'],
    Bishop: ['chess', 'competitor', 'competitors', 'competitive', 'pricing', 'negotiation', 'planning'],
    Ellie: ['developer', 'engineer', 'coding', 'code', 'github', 'software', 'website', 'web', 'laptop', 'qa', 'bug', 'bugs'],
    Flick: ['video', 'videos', 'youtube', 'film', 'reels', 'editing', 'podcast', 'clips'],
    Goldie: ['sales', 'seller', 'deals', 'deal', 'crm', 'hubspot', 'salesforce', 'pipedrive', 'closer', 'revenue', 'quota'],
    Haven: ['real', 'estate', 'realtor', 'property', 'properties', 'rental', 'rentals', 'landlord', 'tenant', 'mortgage', 'listings'],
    Roger: ['slack', 'teams', 'team', 'discord', 'dispatch', 'standup', 'internal', 'coordinator', 'announcements'],
    Buck: ['construction', 'contractor', 'builder', 'trades', 'handyman', 'renovation', 'plumbing', 'roofing', 'estimates'],
    Page: ['education', 'teacher', 'tutor', 'course', 'courses', 'study', 'learning', 'knowledge', 'library', 'training', 'onboarding'],
    Bobbi: ['salon', 'barber', 'hair', 'beauty', 'spa', 'stylist', 'nails'],
    Rudy: ['measure', 'quote', 'quotes', 'estimate', 'tailor', 'sizing', 'specs'],
    Shay: ['shop', 'shopping', 'store', 'ecommerce', 'shopify', 'woocommerce', 'retail', 'cart', 'products', 'etsy', 'amazon'],
    Sunny: ['cleaning', 'cleaner', 'janitorial', 'housekeeping', 'maid', 'laundry'],
    Gem: ['gift', 'gifts', 'loyalty', 'rewards', 'perks', 'referral', 'referrals', 'giveaway', 'events', 'party'],
    Biscuit: ['pet', 'pets', 'dog', 'dogs', 'cat', 'cats', 'vet', 'veterinary', 'grooming'],
    Ivy: ['health', 'medical', 'clinic', 'doctor', 'dental', 'dentist', 'patient', 'patients', 'wellness', 'nurse', 'therapy', 'fitness'],
}

export const CUBE_WORDS_BY_INDEX: readonly (readonly string[])[] = CUBE_NAMES.slice(0, HASHED_CUBES).map(name => CUBE_WORDS[name as CubeName])

// One cube index per coworker name of a template, never twice inside it: the cube whose words the
// name says most, a tie or no word at all falling to the free cube hashed from the name. The names
// go in alphabetical order, so the card (the template's list) and the installed coworkers (grouped
// by templateId) land on the same cubes. Only the name counts: it is all an installed coworker shares
// with its card. Self-contained (no outer name), because the desktop page script carries its source.
export function cubesForNames(names: readonly string[], wordsByCube: readonly (readonly string[])[]): Record<string, number> {
    function hash(text: string): number {
        let h = 0x811c9dc5
        for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193)
        return h >>> 0
    }
    const cubes: Record<string, number> = {}
    const taken = new Set<number>()
    const all = wordsByCube.map((_, index) => index)
    for (const name of [...new Set(names.map(n => n.trim()))].filter(Boolean).sort()) {
        const said = ` ${name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean).join(' ')} `
        const free = all.filter(index => !taken.has(index))
        const pool = free.length > 0 ? free : all
        const scored = pool.map(index => wordsByCube[index].filter(word => said.includes(` ${word} `)).length)
        const best = Math.max(...scored)
        const top = best > 0 ? pool.filter((_, i) => scored[i] === best) : pool
        const index = top[hash(name.toLowerCase()) % top.length]
        taken.add(index)
        cubes[name] = index
    }
    return cubes
}

export function cubesForTemplate(names: readonly string[]): Record<string, number> {
    return cubesForNames(names, CUBE_WORDS_BY_INDEX)
}

// The line under a template card's tool badges: one saying per template, the same every time.
// Self-contained, like cubesForNames.
export function toolsSaying(templateName: string, tools: readonly string[]): string | null {
    const sayings = [
        'Studied and mastered {tools}',
        'Has a degree in {tools}',
        'Certified in {tools}',
        'Knows the following tools: {tools}',
        'Trained on {tools}',
        'Fluent in {tools}',
        'Top of the class in {tools}',
        'Years of practice with {tools}',
    ]
    if (tools.length === 0) return null
    let h = 0x811c9dc5
    const key = templateName.trim().toLowerCase()
    for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193)
    const list = tools.length === 1 ? tools[0] : `${tools.slice(0, -1).join(', ')} and ${tools[tools.length - 1]}`
    return sayings[(h >>> 0) % sayings.length].replace('{tools}', list)
}
