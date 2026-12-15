// [CREW-CUBED] Whether this workspace gets the phone's template library. The phone installs through the
// Chief of Staff, so a workspace without one has nothing to install with, and an organization that
// switched Rerun's templates off (`features.rerunTemplates`) would see a library its hub then refuses.
import { useAuth } from '@/auth/AuthProvider'
import { useChiefOfStaff } from '@/data/useForemanName'

export function useTemplateLibrary(): boolean {
    const chiefOfStaff = useChiefOfStaff()
    const rerunTemplates = useAuth().me?.workspace.features?.rerunTemplates !== false
    return chiefOfStaff && rerunTemplates
}
