// Language, theme and clock: the corner every desktop style has somewhere.
import { useEffect, useState } from 'react';
import { useI18n, type Lang } from '../i18n';
import { useDesktopThemeStore } from '../os/stores';

export function Clock() {
  const [time, setTime] = useState(new Date());
  const { lang } = useI18n();
  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const locale = lang === 'ja' ? 'ja-JP' : lang === 'es' ? 'es-ES' : 'en-US';
  return (
    <div className="menu-time">
      {time.toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit', hour12: lang !== 'ja' })}
    </div>
  );
}

export function TrayControls() {
  const { theme, toggle } = useDesktopThemeStore();
  const { lang, setLang, t } = useI18n();
  return (
    <>
      <select
        value={lang}
        onChange={(e) => setLang(e.target.value as Lang)}
        aria-label={t('lang.label')}
        style={{
          background: 'transparent',
          border: '1px solid rgba(0,0,0,0.2)',
          borderRadius: 3,
          color: 'inherit',
          fontSize: 11,
          fontFamily: 'inherit',
          padding: '2px 4px',
          cursor: 'pointer',
        }}
      >
        <option value="en">EN</option>
        <option value="es">ES</option>
        <option value="ja">JA</option>
      </select>
      <button
        className="theme-toggle-btn"
        onClick={toggle}
        title={theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}
        aria-label="Toggle theme"
      >
        {theme === 'dark' ? '☀️' : '🌙'}
      </button>
    </>
  );
}
