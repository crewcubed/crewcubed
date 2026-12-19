// [CREW-CUBED] Added by Crew Cubed to its fork of Rerun (AGPL-3.0-only); not part of Rerun.
//
// The words of the email-link bar (email-link-bar.ts), kept here rather than in Rerun's desktopApp.json so a
// sync of Rerun never clashes with them.
import type { Locale } from '@rerun/i18n'

export type EmailLinkTexts = { hint: string; button: string; noLink: string }

export const EMAIL_LINK_TEXTS: Record<Locale, EmailLinkTexts> = {
    en: { hint: 'Signing in with an email link? Copy the link from the email, then:', button: 'Open link from email', noLink: 'Copy the link from the email first.' },
    fr: { hint: 'Connexion par lien e-mail ? Copiez le lien de l’e-mail, puis :', button: 'Ouvrir le lien de l’e-mail', noLink: 'Copiez d’abord le lien de l’e-mail.' },
    es: { hint: '¿Inicias sesión con un enlace por correo? Copia el enlace del correo y luego:', button: 'Abrir enlace del correo', noLink: 'Primero copia el enlace del correo.' },
    pt: { hint: 'Entrando com um link por e-mail? Copie o link do e-mail e depois:', button: 'Abrir link do e-mail', noLink: 'Copie primeiro o link do e-mail.' },
    de: { hint: 'Anmeldung per E-Mail-Link? Kopiere den Link aus der E-Mail, dann:', button: 'Link aus E-Mail öffnen', noLink: 'Kopiere zuerst den Link aus der E-Mail.' },
    tr: { hint: 'E-posta bağlantısıyla mı giriş yapıyorsunuz? Bağlantıyı e-postadan kopyalayın, sonra:', button: 'E-postadaki bağlantıyı aç', noLink: 'Önce e-postadaki bağlantıyı kopyalayın.' },
    ar: { hint: 'تسجيل الدخول برابط البريد؟ انسخ الرابط من البريد، ثم:', button: 'فتح الرابط من البريد', noLink: 'انسخ الرابط من البريد أولاً.' },
    zh: { hint: '用邮件链接登录？先从邮件中复制链接，然后：', button: '打开邮件中的链接', noLink: '请先复制邮件中的链接。' },
    'zh-TW': { hint: '用郵件連結登入？先從郵件中複製連結，然後：', button: '開啟郵件中的連結', noLink: '請先複製郵件中的連結。' },
    he: { hint: 'נכנסים עם קישור במייל? העתיקו את הקישור מהמייל, ואז:', button: 'פתיחת הקישור מהמייל', noLink: 'קודם העתיקו את הקישור מהמייל.' },
    ko: { hint: '이메일 링크로 로그인하나요? 이메일에서 링크를 복사한 뒤:', button: '이메일 링크 열기', noLink: '먼저 이메일의 링크를 복사하세요.' },
    ro: { hint: 'Te conectezi cu un link pe e-mail? Copiază linkul din e-mail, apoi:', button: 'Deschide linkul din e-mail', noLink: 'Copiază mai întâi linkul din e-mail.' },
    uk: { hint: 'Вхід за посиланням з листа? Скопіюйте посилання з листа, а потім:', button: 'Відкрити посилання з листа', noLink: 'Спершу скопіюйте посилання з листа.' },
    nl: { hint: 'Inloggen met een e-maillink? Kopieer de link uit de e-mail en dan:', button: 'Link uit e-mail openen', noLink: 'Kopieer eerst de link uit de e-mail.' },
    vi: { hint: 'Đăng nhập bằng liên kết qua email? Sao chép liên kết trong email, rồi:', button: 'Mở liên kết từ email', noLink: 'Hãy sao chép liên kết trong email trước.' },
    ja: { hint: 'メールのリンクでサインインしますか？メールのリンクをコピーしてから：', button: 'メールのリンクを開く', noLink: '先にメールのリンクをコピーしてください。' },
    it: { hint: 'Accedi con un link via email? Copia il link dall’email, poi:', button: 'Apri il link dell’email', noLink: 'Copia prima il link dall’email.' },
    ru: { hint: 'Вход по ссылке из письма? Скопируйте ссылку из письма, затем:', button: 'Открыть ссылку из письма', noLink: 'Сначала скопируйте ссылку из письма.' },
}
