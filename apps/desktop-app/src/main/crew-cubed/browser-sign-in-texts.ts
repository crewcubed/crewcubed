// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The words of the sign-in window's browser bar (browser-sign-in.ts), kept here rather than in Rerun's
// desktopApp.json so a sync of Rerun never clashes with them.
import type { Locale } from '@rerun/i18n'

export type BrowserSignInTexts = { hint: string; button: string }

export const BROWSER_SIGN_IN_TEXTS: Record<Locale, BrowserSignInTexts> = {
    en: { hint: 'Trouble signing in?', button: 'Use your browser' },
    fr: { hint: 'Un problème pour vous connecter ?', button: 'Utiliser votre navigateur' },
    es: { hint: '¿Problemas para iniciar sesión?', button: 'Usar tu navegador' },
    pt: { hint: 'Problemas para entrar?', button: 'Usar seu navegador' },
    de: { hint: 'Probleme bei der Anmeldung?', button: 'Browser verwenden' },
    tr: { hint: 'Giriş yapamıyor musunuz?', button: 'Tarayıcınızı kullanın' },
    ar: { hint: 'تواجه مشكلة في تسجيل الدخول؟', button: 'استخدم متصفحك' },
    zh: { hint: '登录遇到问题？', button: '使用浏览器' },
    'zh-TW': { hint: '登入遇到問題？', button: '使用瀏覽器' },
    he: { hint: 'בעיה בהתחברות?', button: 'שימוש בדפדפן' },
    ko: { hint: '로그인이 안 되나요?', button: '브라우저 사용' },
    ro: { hint: 'Probleme la conectare?', button: 'Folosește browserul' },
    uk: { hint: 'Не вдається увійти?', button: 'Скористатися браузером' },
    nl: { hint: 'Problemen met inloggen?', button: 'Je browser gebruiken' },
    vi: { hint: 'Không đăng nhập được?', button: 'Dùng trình duyệt' },
    ja: { hint: 'サインインできませんか？', button: 'ブラウザを使う' },
    it: { hint: 'Problemi ad accedere?', button: 'Usa il browser' },
    ru: { hint: 'Не получается войти?', button: 'Использовать браузер' },
    bg: { hint: 'Проблем с влизането?', button: 'Използвай браузъра' },
    sr: { hint: 'Проблем са пријавом?', button: 'Користи свој прегледач' },
    mk: { hint: 'Проблем со најавувањето?', button: 'Користи го прелистувачот' },
    cs: { hint: 'Potíže s přihlášením?', button: 'Použít prohlížeč' },
    pl: { hint: 'Problem z logowaniem?', button: 'Użyj przeglądarki' },
    id: { hint: 'Kesulitan masuk?', button: 'Gunakan browser Anda' },
    ms: { hint: 'Masalah log masuk?', button: 'Guna pelayar anda' },
}
