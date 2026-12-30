# [CREW-CUBED] The workspace's name and picture on the phone

Jason, 2026-12-30: change the picture too, "just like desktop", in Preferences on the line of the username and its picture,
and take Rename out of the menu of workspaces.

- **Where:** Preferences, the account's line at the top or **Workspace** under it. Both open the same page
  (`WorkspaceScreen.tsx`). Only an admin can open it; the others see the lines without an arrow.
- **Two pictures:** the line at the top keeps the account's own photo, the workspace's shows on its row.
- **Name:** `PATCH /v1/workspace`, through the organization API, 60 characters at most.
- **Picture:** `PUT /v1/workspace/picture`. The phone's own cropper makes it square, the service makes it a 512 px PNG
  (`workspace-picture.ts`) and saves it with the form of Settings, General (`workspace-form.ts`), as the time zone is.
  Vercel takes 4.5 MB a request, so the phone refuses more than 4 MB of base64.
- **Desktop:** Settings, General, as before.
