# [CREW-CUBED] What's new in our words, with our cubes

Jason, 2026-12-30: "Make sure it's our words and images and cubes."

Rerun writes its announcements once for every brand. In our apps they said coworker, Box and Chief of Staff, and their
pictures show Rerun's faces and screens. The hub sends them, so the text and the picture are changed where they are drawn.

| | Desktop | Phone |
|---|---|---|
| Where | `src/main/crew-cubed/whats-new-script.ts`: the dialog and the card in the corner | `WhatsNewCarousel.tsx` and `CrewCubedNewsScene.tsx` |
| Words | `newsWords` (contracts, `crew-cubed-news.ts`), then Butler and Wing in a Personal workspace | the same |
| Picture | three of our cubes on our night blue; theirs is hidden by a style from the first frame of the dialog | the same |

- **Words.** Coworker is Crew Member, Box is Dept., Chief of Staff is Chief, Rerun is Crew Cubed. In a language other than
  English only the name changes: the rest stays as the hub translated it.
- **Cubes.** `newsCubes` picks three by what the announcement is about, title first: Faye with her speech bubble for Slack
  and Telegram, Page with his books for the Brain. A subject it does not know gets Chief, Sunny and Stella, so a new
  announcement never needs a release.
- **Not covered.** The web app in a browser (Rerun Cloud serves it, we add nothing there), and the wording of what an
  announcement promises: one about a feature we do not offer still shows.
- **Checks.** `crew-cubed-news.test.ts` runs the real titles of December 2026; `crew-cubed-whats-new.test.ts` also reads
  the markup of Rerun's dialog and card, so a change there fails the daily tests instead of showing their picture.
