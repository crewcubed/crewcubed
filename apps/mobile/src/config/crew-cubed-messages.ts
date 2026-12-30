// [CREW-CUBED] Texts the Crew Cubed screens add to the mobile app, in every language the app ships.
// They live here, not in packages/i18n, so a Rerun update to its message files never clashes with them:
// messages.ts merges them into each pack when it loads.
import { CUSTOM_CUBE_PART_NAMES } from '@rerun/contracts'
import type { Locale } from '@rerun/i18n'

import { COLLAB_TEXTS } from '@/config/crew-cubed-collab-texts'

// Crew HQ's texts (docs/crew-cubed/crew-hq.md, step 5): English in every language until they are translated.
const CREW_HQ_EN = {
    apps: {
        actions: '{name} actions',
        disconnect: 'Disconnect account',
        remove: 'Remove app',
        cancel: 'Cancel',
        disconnectTitle: 'Disconnect {name}?',
        disconnectBody: 'The Crew Member stops using this account. {name} stays in the list and asks for a new sign-in.',
        removeTitle: 'Remove {name}?',
        removeBody: 'The Crew Member loses {name} and its tools. You can add it again from Add an app.',
        failed: 'Could not change {name}',
    },
    home: { conversation: 'Conversation', crewHq: 'Crew HQ' },
    hq: {
        chiefsOffice: "Chief's Office",
        executiveSuite: 'Executive Suite',
        untitledDept: 'Untitled Dept.',
        noDept: 'No Dept.',
        chiefOfStaff: 'Chief of Staff',
        search: 'Search Crew Members',
        needsYou: 'Needs you',
        pending: '{n, plural, one {# request waiting on you} other {# requests waiting on you}}',
        noMatch: 'No Crew Member matches “{q}”',
        deptActions: '{name} actions',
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
        deleteBody: "A Dept. is deleted only once it is empty: move or delete its Crew Members first. This can't be undone.",
        askCreate: 'Please create a new Dept. named "{name}".',
        askRename: 'Please rename the Dept. "{name}" (Box id {id}) to "{newName}".',
        askDelete: 'Please delete the Dept. "{name}" (Box id {id}). I confirmed it on my phone.',
        noChiefOfStaff: 'Add, rename or delete Depts. in the Crew Cubed desktop app.',
        onlyAdmin: 'Only an admin of your workspace can change Depts.',
        changeFailed: "Couldn't change the Dept.",
        ok: 'OK',
        addMenu: 'Add',
        newCrewMember: 'New Crew Member',
    },
    member: {
        newConversation: 'New Conversation',
        card: 'Crew Member Card',
        rename: 'Rename',
        renameTitle: 'Rename {name}',
        save: 'Save',
        moveToDept: 'Move to Dept.',
        moveTitle: 'Move {name} to',
        saveAsTemplate: 'Save as Template',
        templateTitle: 'Name the template',
        templateSaved: 'Saved as a template',
        templateSavedBody: '{name} is in your organization\'s templates.',
        delete: 'Delete',
        deleteTitle: 'Delete {name}?',
        deleteBody: "Its memory, skills and conversations are deleted with it. This can't be undone.",
        failed: "Couldn't do that",
        noOtherDept: 'There is no other Dept. to move to.',
        switchOn: 'Switch On',
        switchOff: 'Switch Off',
        untitledDept: 'Untitled Dept.',
        onlyAdmin: 'Only an admin of your workspace can do this.',
        ok: 'OK',
    },
}

type TranslatedTexts = { mobileCoworker: { look: { cubeHint: string; pickCube: string; saveFailed: string }; shareLink: { failed: string } }; mobileSettings: { preferences: { licenses: string; holidayTheme: string } }; mobileProviders: { oauth: { useBrowser: string } } }

// The phone's template library (docs/crew-cubed/phone-template-library.md): English in every pack
// until it is translated.
const TEMPLATE_TEXTS = {
    library: {
        title: 'Crew Library',
        browse: 'Open Crew Library',
        search: 'Search Crew Library',
        specialists: 'Specialists',
        useCases: 'Use Cases',
        all: 'All',
        loadFailed: "Couldn't load the templates.",
        retry: 'Try Again',
        noTemplates: 'No template matches your search.',
        noUseCases: 'No use case matches your search.',
        coreCrew: 'Core Crew',
        fromTemplate: 'From {title}',
        by: 'By {name}',
    },
    connect: {
        notYet: "{name} can't be connected from the app yet. Tell Crew Cubed support.",
        signedInNotConnected: "{name} accepted your sign-in, but it isn't connected yet. Tell Crew Cubed support.",
        pickAccount: 'Which {name} account does this Crew Member use?',
        noAccounts: 'No {name} account is in this workspace yet. Tell Crew Cubed support to add one.',
        lendFailed: "Couldn't give the {name} account to this Crew Member. Try again.",
    },
    card: { eyebrow: 'Crew Cubed · Template', coreCrewEyebrow: 'Crew Cubed · Core Crew' },
    detail: {
        about: 'About',
        setup: 'Ready in about {minutes} min',
        crewMembers: 'Crew Members',
        useCases: 'Use Cases',
        tools: 'Tools',
        useTemplate: 'Use Template',
        useHint: 'Opens your Chief of Staff with the request typed in. Send it, and they install it and walk you through its setup.',
        installRequest: 'Please install the "{title}" template for me ({slug}).',
        chiefUnreachable: "Your Chief of Staff can't be reached right now. Try again in a moment.",
        notFound: 'This template is no longer in the library.',
        useOnDesktopHint: 'Templates are installed from the Crew Cubed desktop app.',
    },
    core: {
        add: 'Add to My Crew',
        addToDept: 'Add to a Dept.',
        addHint: 'Its Crew Members join your first Dept., or the one you pick.',
        addedToCrew: '{name} joined your crew.',
        askAdmin: 'Ask an admin of your workspace to add it.',
        pickDept: 'Pick a Dept.',
        newDept: 'New Dept.',
        newDeptPrompt: 'Name the new Dept.',
        create: 'Create',
        cancel: 'Cancel',
        noDepts: 'Your workspace has no Dept. yet. Make one to add this crew.',
        loadDeptsFailed: "Couldn't load your Depts.",
        retry: 'Try Again',
        added: '{name} joined {dept}.',
        addFailed: "Couldn't add {name}",
        createFailed: "Couldn't make the Dept.",
        notFound: 'This crew is no longer in the Core Crew.',
    },
    categories: { agencies: 'Agencies', ecommerce: 'E-commerce', saas: 'SaaS', sales: 'Sales', recruiting: 'Recruiting', 'real-estate': 'Real Estate', legal: 'Legal & Compliance', creators: 'Creators', productivity: 'Productivity', other: 'Other' },
}

// Invite Members (docs/crew-cubed/invite-depts.md): English in every pack until it is translated.
const INVITE_TEXTS = {
    screen: {
        title: 'Invite Members',
        intro: 'They get an email with a link to join your workspace as a Member.',
        email: 'Email',
        placeholder: 'name@company.com',
        access: 'Depts.',
        all: 'All Depts.',
        allDetail: 'Every Dept., and new ones as you add them.',
        choose: 'Choose Depts.',
        chooseDetail: 'Only the ones you pick. Change it later in the desktop app.',
        pick: 'Pick One or More',
        none: 'With none picked, they join without a Dept.',
        noDepts: 'Your workspace has no Depts. yet.',
        send: 'Send Invitation',
        sent: 'Invitation Sent',
        sentAll: '{email} gets every Dept. when they join.',
        sentSome: '{email} gets {depts} when they join.',
        sentNone: '{email} joins without a Dept.',
        failed: "Couldn't Send the Invitation",
        loadFailed: "Couldn't load your Depts.",
        retry: 'Try Again',
        onlyAdmin: 'Only an admin of your workspace can invite people.',
    },
}

// Upgrades (docs/crew-cubed/upgrades.md): English in every pack until it is translated.
const UPGRADES_TEXTS = {
    screen: {
        title: 'Upgrades',
        intro: 'A bigger machine and more AI credits for your crew. A machine is charged now, then every month; credits once.',
        credits: 'AI credits',
        balance: 'AI credits left',
        balanceShort: '{count, plural, one {# AI credit} other {# AI credits}} left',
        balanceNote: 'Credits you buy never expire.',
        creditPack: '{count, plural, one {# credit} other {# credits}}',
        creditPrice: '{price}, once. Never expires.',
        buy: 'Buy',
        creditsNone: 'No credit packs on sale right now.',
        creditsOwed: '{count, plural, one {# credit is} other {# credits are}} on the way.',
        machine: 'Machine',
        proApps: 'Pro apps',
        included: 'Included',
        perMonth: '{price} a month',
        notForSale: 'Not on sale yet',
        specs: '{vcpus} vCPU · {memory} GB memory · {disk} GB disk',
        small: 'For a few Crew Members',
        medium: 'For a busy crew',
        large: 'For a large crew',
        runsOn: 'Runs on {size} now',
        whatsapp: 'WhatsApp Pro',
        linkedin: 'LinkedIn Pro',
        slack: 'Slack Pro',
        whatsappUnit: '{price} per account a month',
        linkedinUnit: '{price} per account a month',
        slackUnit: '{price} per Crew Member in Slack a month',
        fewer: 'Fewer {name}',
        more: 'More {name}',
        total: 'Total',
        totalPerMonth: '{price} a month',
        renews: 'Renews {date}',
        pay: 'Pay and upgrade',
        save: 'Save changes',
        billing: 'Billing',
        statusSettingUp: 'Your payment went through. The new machine is being set up.',
        endsAtPeriodEnd: 'Back to Small on {date}.',
        scheduled: 'Changes to {size} on {date}. No refund for the rest of this month.',
        proAppsLater: 'Pro apps are coming soon.',
        statusPastDue: "Your last payment didn't go through. Update your card under Billing.",
        onlyAdmin: 'Only an admin of your workspace can change upgrades.',
        notOpen: 'Upgrades are not open yet.',
        loadFailed: "Couldn't load your upgrades.",
        retry: 'Try Again',
        changeFailed: "Couldn't change your upgrades",
        changed: 'Your upgrades are saved.',
        ok: 'OK',
        small_name: 'Small',
        medium_name: 'Medium',
        large_name: 'Large',
    },
}

// A Crew Member someone shared on crewcubed.com/s/<code> (docs/crew-cubed/designs/own-add-a-copy.md): English in
// every pack until it is translated.
const SHARED_COPY_TEXTS = {
    screen: {
        title: 'Add a Crew Member',
        close: 'Close',
        fallbackDescription: 'A Crew Member shared with you.',
        comesWith: 'Comes with',
        instructionsOnly: 'Its instructions',
        skills: '{n, plural, one {# skill} other {# skills}}',
        schedules: '{n, plural, one {# schedule} other {# schedules}}',
        memories: 'Its memories',
        database: 'Its own data',
        files: 'Its files',
        apps: 'Apps',
        appsHint: 'You connect these with your own accounts after adding it.',
        keys: '{n, plural, one {# key to add} other {# keys to add}}',
        signIns: '{n, plural, one {# app sign-in} other {# app sign-ins}}',
        add: 'Add to a Dept.',
        addHint: 'Keys and app sign-ins are never shared.',
        added: '{name} joined {dept}.',
        addedOff: '{name} joined {dept}. Switch it on when its apps are connected.',
        addFailed: "Couldn't add {name}",
        loadFailed: "Couldn't open this link.",
        retry: 'Try Again',
    },
}

// A cube of the customer's own (docs/crew-cubed/designs/custom-cubes.md), in English until translated.
const CUBE_MAKER_TEXTS = {
    maker: {
        open: 'Make Your Own',
        title: 'Make Your Own Cube',
        cube: 'Your cube',
        surprise: 'Surprise Me',
        save: 'Save Cube',
        use: 'Use This Cube',
        anyColor: 'Any color',
        none: 'None',
        saveFailed: "Couldn't save the cube",
        savedLater: 'Your Crew Member is ready, but its cube was not saved. Open its look to make it again.',
        rows: { color: 'Color', texture: 'Texture', face: 'Face', hat: 'Hat', womens: "Women's Outfits", mens: "Men's Outfits", anyones: 'Outfits for Anyone', held: 'In Its Hand' },
        parts: CUSTOM_CUBE_PART_NAMES,
    },
}

// What Chief asks an admin (docs/crew-cubed/designs/chief-approvals.md), in English until translated. The request itself
// is worded by the service.
const CHIEF_REQUEST_TEXTS = {
    sheet: {
        title: 'Chief Needs Your OK',
        place: '{n} of {total}',
        intro: 'Chief asks for this in {workspace}. Nothing changes until you approve it.',
        hint: 'If nobody on your team asked for it, decline it.',
        readFirst: 'Scroll to the end to approve.',
        approve: 'Approve',
        decline: 'Decline',
        declineAll: 'Decline All',
        later: 'Not Now',
        next: 'Next Request',
        done: 'Done',
        empty: 'Nothing waits for you.',
        loadFailed: "Couldn't load what Chief asked for.",
        noAnswer: "Crew Cubed didn't hear back. It may have happened: look at the Dept. before you try again.",
        retry: 'Try Again',
    },
}

// The other workspace of the plan (docs/crew-cubed/crew-home-plan.md). The lead and his place come from the service, so these
// read the same in a Work and in a Personal workspace. English in every language until they are translated.
const WORKSPACE_NAME_TEXTS = {
    title: 'Workspace',
    body: 'Everyone in it sees this name and picture.',
    name: 'Name',
    save: 'Save Name',
    picture: 'Change Picture',
    failed: "Couldn't save it",
    tooBig: 'That picture is too big. Try a smaller one.',
}

const OTHER_WORKSPACE_TEXTS = {
    kinds: { personal: 'Personal', work: 'Work' },
    menu: { turnOn: 'Add {kind}', included: 'Free Upgrade', making: 'Setting Up {kind}…' },
    ask: {
        title: 'Turn on your {kind} workspace?',
        personal: 'A second workspace for your home and personal life, kept apart from work. It is included in your plan and gets its own monthly credits. {lead} leads your crew there.',
        work: 'A second workspace for your work, kept apart from your personal life. It is included in your plan and gets its own monthly credits. {lead} leads your crew there.',
        name: 'What should it be called? Leave it empty for {usual}.',
        confirm: 'Turn On',
        cancel: 'Cancel',
        failed: "Couldn't turn it on",
    },
    ready: { title: 'Your {kind} workspace is ready', body: '{lead} is waiting for you in {dept}.', open: 'Open It', later: 'Later' },
}

// The crew's time zone (docs/crew-cubed/designs/check-in-time-zone.md), in English until translated.
const TIME_ZONE_TEXTS = {
    title: 'Time Zone',
    body: 'Your whole crew goes by this time zone. Reminders and schedules you already have keep their times.',
    search: 'Search for a city',
    device: "This phone's time zone",
    none: 'No time zone matches. Try a bigger city nearby.',
    failed: "Couldn't change the time zone",
}

type CrewCubedTexts = TranslatedTexts & { mobileCollab: (typeof COLLAB_TEXTS)['en']; mobileTimeZone: typeof TIME_ZONE_TEXTS; mobileTemplates: typeof TEMPLATE_TEXTS; mobileHq: typeof CREW_HQ_EN; mobileUpgrades: typeof UPGRADES_TEXTS; mobileInvite: typeof INVITE_TEXTS; mobileSharedCopy: typeof SHARED_COPY_TEXTS; mobileCubeMaker: typeof CUBE_MAKER_TEXTS; mobileChiefRequests: typeof CHIEF_REQUEST_TEXTS; mobileOtherWorkspace: typeof OTHER_WORKSPACE_TEXTS; mobileWorkspaceName: typeof WORKSPACE_NAME_TEXTS }

export const CREW_CUBED_MESSAGES: Record<Locale, TranslatedTexts> = {
    en: { mobileCoworker: { look: { cubeHint: "Tap a cube to put it on. A photo uploaded on the web still shows in its place.", pickCube: "Pick a cube", saveFailed: "Couldn't save the cube. Try again." }, shareLink: { failed: "Couldn't make the share link" } }, mobileSettings: { preferences: { licenses: 'Licenses', holidayTheme: 'Seasonal themes' } }, mobileProviders: { oauth: { useBrowser: "Trouble signing in? Use your browser" } } },
    fr: { mobileCoworker: { look: { cubeHint: "Touchez un cube pour le lui mettre. Une photo importée sur le web reste affichée à sa place.", pickCube: "Choisir un cube", saveFailed: "Impossible d'enregistrer le cube. Réessayez." }, shareLink: { failed: "Impossible de créer le lien de partage" } }, mobileSettings: { preferences: { licenses: 'Licences', holidayTheme: 'Thèmes de saison' } }, mobileProviders: { oauth: { useBrowser: "Un problème pour vous connecter ? Utilisez votre navigateur" } } },
    es: { mobileCoworker: { look: { cubeHint: "Toca un cubo para ponérselo. Una foto subida en la web sigue mostrándose en su lugar.", pickCube: "Elige un cubo", saveFailed: "No se pudo guardar el cubo. Inténtalo de nuevo." }, shareLink: { failed: "No se pudo crear el enlace para compartir" } }, mobileSettings: { preferences: { licenses: 'Licencias', holidayTheme: 'Temas de temporada' } }, mobileProviders: { oauth: { useBrowser: "¿Problemas para iniciar sesión? Usa tu navegador" } } },
    pt: { mobileCoworker: { look: { cubeHint: "Toque em um cubo para colocá-lo. Uma foto enviada na web continua aparecendo no lugar dele.", pickCube: "Escolha um cubo", saveFailed: "Não foi possível salvar o cubo. Tente novamente." }, shareLink: { failed: "Não foi possível criar o link de compartilhamento" } }, mobileSettings: { preferences: { licenses: 'Licenças', holidayTheme: 'Temas sazonais' } }, mobileProviders: { oauth: { useBrowser: "Problemas para entrar? Use seu navegador" } } },
    de: { mobileCoworker: { look: { cubeHint: "Tippe auf einen Würfel, um ihn anzulegen. Ein im Web hochgeladenes Foto wird weiterhin an seiner Stelle gezeigt.", pickCube: "Würfel wählen", saveFailed: "Der Würfel konnte nicht gespeichert werden. Versuche es erneut." }, shareLink: { failed: "Der Freigabelink konnte nicht erstellt werden" } }, mobileSettings: { preferences: { licenses: 'Lizenzen', holidayTheme: 'Saisonale Themen' } }, mobileProviders: { oauth: { useBrowser: "Probleme bei der Anmeldung? Nutze deinen Browser" } } },
    tr: { mobileCoworker: { look: { cubeHint: "Takmak için bir küpe dokunun. Web'de yüklenen bir fotoğraf yine onun yerine gösterilir.", pickCube: "Bir küp seçin", saveFailed: "Küp kaydedilemedi. Tekrar deneyin." }, shareLink: { failed: "Paylaşım bağlantısı oluşturulamadı" } }, mobileSettings: { preferences: { licenses: 'Lisanslar', holidayTheme: 'Mevsimsel temalar' } }, mobileProviders: { oauth: { useBrowser: "Giriş yapamıyor musunuz? Tarayıcınızı kullanın" } } },
    ar: { mobileCoworker: { look: { cubeHint: "اضغط على مكعب لارتدائه. تظل الصورة المرفوعة على الويب معروضة مكانه.", pickCube: "اختر مكعبًا", saveFailed: "تعذّر حفظ المكعب. حاول مرة أخرى." }, shareLink: { failed: "تعذّر إنشاء رابط المشاركة" } }, mobileSettings: { preferences: { licenses: 'التراخيص', holidayTheme: 'السمات الموسمية' } }, mobileProviders: { oauth: { useBrowser: "تواجه مشكلة في تسجيل الدخول؟ استخدم متصفحك" } } },
    zh: { mobileCoworker: { look: { cubeHint: "点按一个立方体即可换上。在网页上上传的照片仍会显示在它的位置。", pickCube: "选择一个立方体", saveFailed: "无法保存立方体，请重试。" }, shareLink: { failed: "无法生成分享链接" } }, mobileSettings: { preferences: { licenses: '许可证', holidayTheme: '季节主题' } }, mobileProviders: { oauth: { useBrowser: "登录遇到问题？使用你的浏览器" } } },
    'zh-TW': { mobileCoworker: { look: { cubeHint: "點一下立方體即可換上。在網頁上上傳的照片仍會顯示在它的位置。", pickCube: "選擇一個立方體", saveFailed: "無法儲存立方體，請再試一次。" }, shareLink: { failed: "無法產生分享連結" } }, mobileSettings: { preferences: { licenses: '授權條款', holidayTheme: '季節主題' } }, mobileProviders: { oauth: { useBrowser: "登入遇到問題？使用你的瀏覽器" } } },
    he: { mobileCoworker: { look: { cubeHint: "הקישו על קובייה כדי להלביש אותה. תמונה שהועלתה באתר עדיין מוצגת במקומה.", pickCube: "בחירת קובייה", saveFailed: "לא ניתן היה לשמור את הקובייה. נסו שוב." }, shareLink: { failed: "לא ניתן היה ליצור את קישור השיתוף" } }, mobileSettings: { preferences: { licenses: 'רישיונות', holidayTheme: 'ערכות נושא עונתיות' } }, mobileProviders: { oauth: { useBrowser: "בעיה בהתחברות? השתמשו בדפדפן" } } },
    ko: { mobileCoworker: { look: { cubeHint: "큐브를 탭하면 입힐 수 있어요. 웹에서 올린 사진은 계속 그 자리에 표시됩니다.", pickCube: "큐브 고르기", saveFailed: "큐브를 저장하지 못했어요. 다시 시도하세요." }, shareLink: { failed: "공유 링크를 만들지 못했어요" } }, mobileSettings: { preferences: { licenses: '라이선스', holidayTheme: '시즌 테마' } }, mobileProviders: { oauth: { useBrowser: "로그인이 안 되나요? 브라우저를 사용하세요" } } },
    ro: { mobileCoworker: { look: { cubeHint: "Atinge un cub ca să i-l pui. O fotografie încărcată pe web apare în continuare în locul lui.", pickCube: "Alege un cub", saveFailed: "Cubul nu a putut fi salvat. Încearcă din nou." }, shareLink: { failed: "Linkul de partajare nu a putut fi creat" } }, mobileSettings: { preferences: { licenses: 'Licențe', holidayTheme: 'Teme de sezon' } }, mobileProviders: { oauth: { useBrowser: "Probleme la conectare? Folosește browserul" } } },
    uk: { mobileCoworker: { look: { cubeHint: "Торкніться куба, щоб вдягнути його. Фото, завантажене у вебі, і далі показується замість нього.", pickCube: "Оберіть куб", saveFailed: "Не вдалося зберегти куб. Спробуйте ще раз." }, shareLink: { failed: "Не вдалося створити посилання для поширення" } }, mobileSettings: { preferences: { licenses: 'Ліцензії', holidayTheme: 'Сезонні теми' } }, mobileProviders: { oauth: { useBrowser: "Не вдається увійти? Скористайтеся браузером" } } },
    nl: { mobileCoworker: { look: { cubeHint: "Tik op een kubus om hem op te zetten. Een foto die op het web is geüpload, blijft op zijn plaats staan.", pickCube: "Kies een kubus", saveFailed: "De kubus kon niet worden opgeslagen. Probeer het opnieuw." }, shareLink: { failed: "De deellink kon niet worden gemaakt" } }, mobileSettings: { preferences: { licenses: 'Licenties', holidayTheme: 'Seizoensthema’s' } }, mobileProviders: { oauth: { useBrowser: "Problemen met inloggen? Gebruik je browser" } } },
    vi: { mobileCoworker: { look: { cubeHint: "Chạm vào một khối để khoác lên. Ảnh đã tải lên trên web vẫn hiển thị thay cho nó.", pickCube: "Chọn một khối", saveFailed: "Không lưu được khối. Hãy thử lại." }, shareLink: { failed: "Không tạo được liên kết chia sẻ" } }, mobileSettings: { preferences: { licenses: 'Giấy phép', holidayTheme: 'Chủ đề theo mùa' } }, mobileProviders: { oauth: { useBrowser: "Không đăng nhập được? Dùng trình duyệt của bạn" } } },
    ja: { mobileCoworker: { look: { cubeHint: "キューブをタップして身につけます。ウェブでアップロードした写真は引き続きその場所に表示されます。", pickCube: "キューブを選ぶ", saveFailed: "キューブを保存できませんでした。もう一度お試しください。" }, shareLink: { failed: "共有リンクを作成できませんでした" } }, mobileSettings: { preferences: { licenses: 'ライセンス', holidayTheme: '季節のテーマ' } }, mobileProviders: { oauth: { useBrowser: "サインインできませんか？ブラウザを使う" } } },
    it: { mobileCoworker: { look: { cubeHint: "Tocca un cubo per farglielo indossare. Una foto caricata sul web resta mostrata al suo posto.", pickCube: "Scegli un cubo", saveFailed: "Impossibile salvare il cubo. Riprova." }, shareLink: { failed: "Impossibile creare il link di condivisione" } }, mobileSettings: { preferences: { licenses: 'Licenze', holidayTheme: 'Temi stagionali' } }, mobileProviders: { oauth: { useBrowser: "Problemi ad accedere? Usa il browser" } } },
    ru: { mobileCoworker: { look: { cubeHint: "Коснитесь куба, чтобы надеть его. Фото, загруженное в веб-версии, по-прежнему показывается вместо него.", pickCube: "Выберите куб", saveFailed: "Не удалось сохранить куб. Попробуйте ещё раз." }, shareLink: { failed: "Не удалось создать ссылку для отправки" } }, mobileSettings: { preferences: { licenses: 'Лицензии', holidayTheme: 'Сезонные темы' } }, mobileProviders: { oauth: { useBrowser: "Не получается войти? Используйте браузер" } } },
    bg: { mobileCoworker: { look: { cubeHint: "Докосни куб, за да го сложиш. Снимка, качена в уеб версията, продължава да се показва на негово място.", pickCube: "Избери куб", saveFailed: "Кубът не можа да се запази. Опитай отново." }, shareLink: { failed: "Връзката за споделяне не можа да се създаде" } }, mobileSettings: { preferences: { licenses: 'Лицензи', holidayTheme: 'Сезонни теми' } }, mobileProviders: { oauth: { useBrowser: "Проблем с влизането? Използвай браузъра" } } },
    sr: { mobileCoworker: { look: { cubeHint: "Додирни коцку да је ставиш. Слика отпремљена на вебу и даље се приказује уместо ње.", pickCube: "Изабери коцку", saveFailed: "Коцка није сачувана. Покушај поново." }, shareLink: { failed: "Линк за дељење није направљен" } }, mobileSettings: { preferences: { licenses: 'Лиценце', holidayTheme: 'Сезонске теме' } }, mobileProviders: { oauth: { useBrowser: "Проблем са пријавом? Користи свој прегледач" } } },
    mk: { mobileCoworker: { look: { cubeHint: "Допри коцка за да ја ставиш. Фотографија прикачена на веб и натаму се прикажува на нејзино место.", pickCube: "Избери коцка", saveFailed: "Коцката не се зачува. Обиди се повторно." }, shareLink: { failed: "Врската за споделување не се создаде" } }, mobileSettings: { preferences: { licenses: 'Лиценци', holidayTheme: 'Сезонски теми' } }, mobileProviders: { oauth: { useBrowser: "Проблем со најавувањето? Користи го прелистувачот" } } },
    cs: { mobileCoworker: { look: { cubeHint: "Klepnutím na kostku ji nasadíš. Fotka nahraná na webu se dál zobrazuje místo ní.", pickCube: "Vyber kostku", saveFailed: "Kostku se nepodařilo uložit. Zkus to znovu." }, shareLink: { failed: "Odkaz ke sdílení se nepodařilo vytvořit" } }, mobileSettings: { preferences: { licenses: 'Licence', holidayTheme: 'Sezónní motivy' } }, mobileProviders: { oauth: { useBrowser: "Potíže s přihlášením? Použij prohlížeč" } } },
    pl: { mobileCoworker: { look: { cubeHint: "Dotknij kostki, aby ją założyć. Zdjęcie przesłane w wersji webowej nadal jest pokazywane zamiast niej.", pickCube: "Wybierz kostkę", saveFailed: "Nie udało się zapisać kostki. Spróbuj ponownie." }, shareLink: { failed: "Nie udało się utworzyć linku do udostępniania" } }, mobileSettings: { preferences: { licenses: 'Licencje', holidayTheme: 'Motywy sezonowe' } }, mobileProviders: { oauth: { useBrowser: "Problem z logowaniem? Użyj przeglądarki" } } },
    id: { mobileCoworker: { look: { cubeHint: "Ketuk kubus untuk memakainya. Foto yang diunggah di web tetap ditampilkan sebagai gantinya.", pickCube: "Pilih kubus", saveFailed: "Kubus tidak dapat disimpan. Coba lagi." }, shareLink: { failed: "Tautan berbagi tidak dapat dibuat" } }, mobileSettings: { preferences: { licenses: 'Lisensi', holidayTheme: 'Tema musiman' } }, mobileProviders: { oauth: { useBrowser: "Kesulitan masuk? Gunakan browser Anda" } } },
    ms: { mobileCoworker: { look: { cubeHint: "Ketik kubus untuk memakainya. Foto yang dimuat naik di web masih dipaparkan di tempatnya.", pickCube: "Pilih kubus", saveFailed: "Kubus tidak dapat disimpan. Cuba lagi." }, shareLink: { failed: "Pautan kongsi tidak dapat dibuat" } }, mobileSettings: { preferences: { licenses: 'Lesen', holidayTheme: 'Tema bermusim' } }, mobileProviders: { oauth: { useBrowser: "Masalah log masuk? Guna pelayar anda" } } },
}

// A pack with the Crew Cubed texts of its language added, typed so `t()` knows their keys.
export function withCrewCubedTexts<T extends object>(locale: Locale, pack: T): T & CrewCubedTexts {
    const extra: CrewCubedTexts = { ...CREW_CUBED_MESSAGES[locale], mobileCollab: COLLAB_TEXTS[locale], mobileTimeZone: TIME_ZONE_TEXTS, mobileTemplates: TEMPLATE_TEXTS, mobileHq: CREW_HQ_EN, mobileUpgrades: UPGRADES_TEXTS, mobileInvite: INVITE_TEXTS, mobileSharedCopy: SHARED_COPY_TEXTS, mobileCubeMaker: CUBE_MAKER_TEXTS, mobileChiefRequests: CHIEF_REQUEST_TEXTS, mobileOtherWorkspace: OTHER_WORKSPACE_TEXTS, mobileWorkspaceName: WORKSPACE_NAME_TEXTS }
    const merged = { ...pack } as Record<string, unknown>
    for (const [namespace, groups] of Object.entries(extra)) {
        const current = (merged[namespace] ?? {}) as Record<string, unknown>
        const next: Record<string, unknown> = { ...current }
        for (const [key, texts] of Object.entries(groups as Record<string, string | object>)) next[key] = typeof texts === 'string' ? texts : { ...((current[key] as object) ?? {}), ...texts }
        merged[namespace] = next
    }
    return merged as T & CrewCubedTexts
}
