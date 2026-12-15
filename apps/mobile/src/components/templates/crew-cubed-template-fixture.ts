// [CREW-CUBED] Sample rows of the `templates` table for the phone library's tests.
import type { TemplateRow } from '@/data/crew-cubed-templates'

export const TEMPLATE_ROWS: TemplateRow[] = [
    {
        id: 't1',
        slug: 'invoice-chaser',
        title: 'Invoice Chaser',
        tagline: 'Chases late invoices until they are paid.',
        long_description: 'Sends friendly reminders and tells you who paid.',
        category: 'finance',
        tags: [],
        setup_minutes: 5,
        featured: true,
        published_at: '2026-11-01T00:00:00Z',
        agents: [{ key: 'chaser', name: 'Penny', role: 'Collections Clerk', connectorSlugs: ['gmail'], skills: [{ name: 'Chase invoices', description: 'Reminds clients about invoices past due.' }] }],
        connectors: [{ slug: 'gmail', name: 'Gmail', icon: null }],
    },
    {
        id: 't2',
        slug: 'lead-desk',
        title: 'Lead Desk',
        tagline: 'Finds leads and books the calls.',
        long_description: null,
        category: 'sales',
        tags: [],
        setup_minutes: 15,
        featured: false,
        published_at: '2026-11-02T00:00:00Z',
        agents: [
            { key: 'finder', name: 'Scout', role: 'Lead Finder', connectorSlugs: ['linkedin'], skills: [{ name: 'Find leads', description: '' }] },
            { key: 'booker', name: 'Cal', role: 'Call Booker', connectorSlugs: ['gmail'], skills: [{ name: 'Book calls', description: '' }] },
        ],
        connectors: [
            { slug: 'linkedin', name: 'LinkedIn', icon: null },
            { slug: 'gmail', name: 'Gmail', icon: null },
        ],
    },
]
