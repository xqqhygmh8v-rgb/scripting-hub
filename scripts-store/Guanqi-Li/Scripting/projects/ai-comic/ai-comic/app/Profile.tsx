// App container: profile controller (调度) + profile view (UI).

import { ProfileView } from "../ProfileView"
import { useProfileController } from "./use-profile-controller"

export function Profile({ onInteraction, onSignedIn }: {
  onInteraction: () => void
  onSignedIn?: () => void
}) {
  const profile = useProfileController({ onInteraction, onSignedIn })
  return <ProfileView {...profile} onInteraction={onInteraction} />
}
