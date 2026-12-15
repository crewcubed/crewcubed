// [CREW-CUBED] Texts the Crew Cubed screens add to the mobile app, in every language the app ships.
// They live here, not in packages/i18n, so a Rerun update to its message files never clashes with them:
// messages.ts merges them into each pack when it loads.
import type { Locale } from '@rerun/i18n'

// Crew HQ's texts (docs/crew-cubed/crew-hq.md, step 5): English in every language until they are translated.
const CREW_HQ_EN = {
    home: { conversation: 'Conversation', crewHq: 'Crew HQ' },
    hq: {
        chiefsOffice: "Chief's Office",
        executiveSuite: 'Executive Suite',
        untitledDept: 'Untitled Dept.',
        characterLabel: '{name}, {dept}, {status}',
        status: { working: 'working', waiting: 'needs you', error: 'error', idle: 'idle', offline: 'off' },
        needYou: '{n, plural, one {# needs you} other {# need you}}',
        newDept: 'New Dept.',
        rename: 'Rename',
        delete: 'Delete',
        newDeptPrompt: 'What should the new Dept. be called?',
        renamePrompt: 'Rename {name}',
        create: 'Create',
        save: 'Save',
        deleteTitle: 'Delete {name}?',
        deleteBody: "The Chief of Staff deletes a Dept. only once it is empty: move or delete its Crew Members first. This can't be undone.",
        askCreate: 'Please create a new Dept. named "{name}".',
        askRename: 'Please rename the Dept. "{name}" (Box id {id}) to "{newName}".',
        askDelete: 'Please delete the Dept. "{name}" (Box id {id}). I confirmed it on my phone.',
    },
}

type CrewCubedTexts = { mobileCoworker: { look: { cubeHint: string; pickCube: string; saveFailed: string } }; mobileSettings: { preferences: { sourceCode: string } }; mobileHq: typeof CREW_HQ_EN }

export const CREW_CUBED_MESSAGES: Record<Locale, CrewCubedTexts> = {
    en: { mobileCoworker: { look: { cubeHint: "Tap a cube to put it on. A picture set on the web still shows in its place.", pickCube: "Pick a cube", saveFailed: "Couldn't save the cube. Try again." } }, mobileSettings: { preferences: { sourceCode: 'Source code' } }, mobileHq: CREW_HQ_EN },
    fr: { mobileCoworker: { look: { cubeHint: "Touchez un cube pour le lui mettre. Une image choisie sur le web reste affichée à sa place.", pickCube: "Choisir un cube", saveFailed: "Impossible d'enregistrer le cube. Réessayez." } }, mobileSettings: { preferences: { sourceCode: 'Code source' } }, mobileHq: CREW_HQ_EN },
    es: { mobileCoworker: { look: { cubeHint: "Toca un cubo para ponérselo. Una imagen elegida en la web sigue mostrándose en su lugar.", pickCube: "Elige un cubo", saveFailed: "No se pudo guardar el cubo. Inténtalo de nuevo." } }, mobileSettings: { preferences: { sourceCode: 'Código fuente' } }, mobileHq: CREW_HQ_EN },
    pt: { mobileCoworker: { look: { cubeHint: "Toque em um cubo para colocá-lo. Uma imagem escolhida na web continua aparecendo no lugar dele.", pickCube: "Escolha um cubo", saveFailed: "Não foi possível salvar o cubo. Tente novamente." } }, mobileSettings: { preferences: { sourceCode: 'Código-fonte' } }, mobileHq: CREW_HQ_EN },
    de: { mobileCoworker: { look: { cubeHint: "Tippe auf einen Würfel, um ihn anzulegen. Ein im Web gewähltes Bild wird weiterhin an seiner Stelle gezeigt.", pickCube: "Würfel wählen", saveFailed: "Der Würfel konnte nicht gespeichert werden. Versuche es erneut." } }, mobileSettings: { preferences: { sourceCode: 'Quellcode' } }, mobileHq: CREW_HQ_EN },
    tr: { mobileCoworker: { look: { cubeHint: "Takmak için bir küpe dokunun. Web'de seçilen bir resim yine onun yerine gösterilir.", pickCube: "Bir küp seçin", saveFailed: "Küp kaydedilemedi. Tekrar deneyin." } }, mobileSettings: { preferences: { sourceCode: 'Kaynak kodu' } }, mobileHq: CREW_HQ_EN },
    ar: { mobileCoworker: { look: { cubeHint: "اضغط على مكعب لارتدائه. تظل الصورة المختارة على الويب معروضة مكانه.", pickCube: "اختر مكعبًا", saveFailed: "تعذّر حفظ المكعب. حاول مرة أخرى." } }, mobileSettings: { preferences: { sourceCode: 'الشيفرة المصدرية' } }, mobileHq: CREW_HQ_EN },
    zh: { mobileCoworker: { look: { cubeHint: "点按一个立方体即可换上。在网页上设置的图片仍会显示在它的位置。", pickCube: "选择一个立方体", saveFailed: "无法保存立方体，请重试。" } }, mobileSettings: { preferences: { sourceCode: '源代码' } }, mobileHq: CREW_HQ_EN },
    'zh-TW': { mobileCoworker: { look: { cubeHint: "點一下立方體即可換上。在網頁上設定的圖片仍會顯示在它的位置。", pickCube: "選擇一個立方體", saveFailed: "無法儲存立方體，請再試一次。" } }, mobileSettings: { preferences: { sourceCode: '原始碼' } }, mobileHq: CREW_HQ_EN },
    he: { mobileCoworker: { look: { cubeHint: "הקישו על קובייה כדי להלביש אותה. תמונה שנבחרה באתר עדיין מוצגת במקומה.", pickCube: "בחירת קובייה", saveFailed: "לא ניתן היה לשמור את הקובייה. נסו שוב." } }, mobileSettings: { preferences: { sourceCode: 'קוד מקור' } }, mobileHq: CREW_HQ_EN },
    ko: { mobileCoworker: { look: { cubeHint: "큐브를 탭하면 입힐 수 있어요. 웹에서 설정한 사진은 계속 그 자리에 표시됩니다.", pickCube: "큐브 고르기", saveFailed: "큐브를 저장하지 못했어요. 다시 시도하세요." } }, mobileSettings: { preferences: { sourceCode: '소스 코드' } }, mobileHq: CREW_HQ_EN },
    ro: { mobileCoworker: { look: { cubeHint: "Atinge un cub ca să i-l pui. O imagine aleasă pe web apare în continuare în locul lui.", pickCube: "Alege un cub", saveFailed: "Cubul nu a putut fi salvat. Încearcă din nou." } }, mobileSettings: { preferences: { sourceCode: 'Cod sursă' } }, mobileHq: CREW_HQ_EN },
    uk: { mobileCoworker: { look: { cubeHint: "Торкніться куба, щоб вдягнути його. Зображення, вибране у вебі, і далі показується замість нього.", pickCube: "Оберіть куб", saveFailed: "Не вдалося зберегти куб. Спробуйте ще раз." } }, mobileSettings: { preferences: { sourceCode: 'Вихідний код' } }, mobileHq: CREW_HQ_EN },
    nl: { mobileCoworker: { look: { cubeHint: "Tik op een kubus om hem op te zetten. Een afbeelding die op het web is gekozen, blijft op zijn plaats staan.", pickCube: "Kies een kubus", saveFailed: "De kubus kon niet worden opgeslagen. Probeer het opnieuw." } }, mobileSettings: { preferences: { sourceCode: 'Broncode' } }, mobileHq: CREW_HQ_EN },
    vi: { mobileCoworker: { look: { cubeHint: "Chạm vào một khối để khoác lên. Ảnh đã chọn trên web vẫn hiển thị thay cho nó.", pickCube: "Chọn một khối", saveFailed: "Không lưu được khối. Hãy thử lại." } }, mobileSettings: { preferences: { sourceCode: 'Mã nguồn' } }, mobileHq: CREW_HQ_EN },
    ja: { mobileCoworker: { look: { cubeHint: "キューブをタップして身につけます。ウェブで設定した画像は引き続きその場所に表示されます。", pickCube: "キューブを選ぶ", saveFailed: "キューブを保存できませんでした。もう一度お試しください。" } }, mobileSettings: { preferences: { sourceCode: 'ソースコード' } }, mobileHq: CREW_HQ_EN },
    it: { mobileCoworker: { look: { cubeHint: "Tocca un cubo per farglielo indossare. Un'immagine scelta sul web resta mostrata al suo posto.", pickCube: "Scegli un cubo", saveFailed: "Impossibile salvare il cubo. Riprova." } }, mobileSettings: { preferences: { sourceCode: 'Codice sorgente' } }, mobileHq: CREW_HQ_EN },
}

// A pack with the Crew Cubed texts of its language added, typed so `t()` knows their keys.
export function withCrewCubedTexts<T extends object>(locale: Locale, pack: T): T & CrewCubedTexts {
    const extra = CREW_CUBED_MESSAGES[locale]
    const merged = { ...pack } as Record<string, unknown>
    for (const [namespace, groups] of Object.entries(extra)) {
        const current = (merged[namespace] ?? {}) as Record<string, unknown>
        const next: Record<string, unknown> = { ...current }
        for (const [group, texts] of Object.entries(groups as Record<string, object>)) next[group] = { ...((current[group] as object) ?? {}), ...texts }
        merged[namespace] = next
    }
    return merged as T & CrewCubedTexts
}
