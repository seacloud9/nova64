import { ArtPicker, IconStylePicker, SaverPicker } from '../../components/StylePickers';
import { useThemeStore } from '../os/stores';

export function StyleView() {
  const { theme, setTheme } = useThemeStore();
  return (
    <div className="m-view m-style">
      <section>
        <h2>Theme</h2>
        <div className="m-segmented" role="radiogroup" aria-label="Theme">
          {(['dark', 'light'] as const).map((t) => (
            <button key={t} type="button" role="radio" data-nav aria-checked={theme === t} onClick={() => setTheme(t)}>
              {t === 'dark' ? 'Dark' : 'Light'}
            </button>
          ))}
        </div>
      </section>
      <section>
        <h2>Wallpaper</h2>
        <ArtPicker light={theme === 'light'} />
      </section>
      <section>
        <h2>Screensavers</h2>
        <SaverPicker />
      </section>
      <section>
        <h2>Icons</h2>
        <IconStylePicker />
      </section>
    </div>
  );
}
