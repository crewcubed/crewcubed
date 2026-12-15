// [CREW-CUBED] Whether this workspace gets the phone's template library, by the web's scope
// (`templateLibraryScope`, read in data/crew-cubed-templates.ts): the organization's templates that reach
// it, and Rerun's unless its organization switched them off for a client. The entry points show once
// that scope holds a template, or the Crew Cubed service lists a Core Crew; the screens stay open while it
// loads. Installing goes through the Chief
// of Staff, so a workspace without one (an organization's) browses, and Use Template sends it to the web.
import { useCrewCubedTemplates } from '@/components/templates/useCrewCubedTemplates'
import { useCoreCrewCatalog } from '@/data/crew-cubed-service'
import { useChiefOfStaff } from '@/data/useForemanName'

export type TemplateLibraryAccess = { entry: boolean; screens: boolean; installs: boolean }

export function useTemplateLibrary(): TemplateLibraryAccess {
    const library = useCrewCubedTemplates()
    const installs = useChiefOfStaff()
    const catalog = useCoreCrewCatalog()
    const coreCrew = catalog.state === 'ready' && catalog.items.length > 0
    const empty = library.state === 'ready' && library.templates.length === 0
    return { entry: (library.state === 'ready' && !empty) || coreCrew, screens: !empty || coreCrew, installs }
}
