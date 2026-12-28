import { AppIcon } from '../../components/AppIcon';
import { CATEGORIES, GAMES, featuredGame, playGame, recentGames, type Game } from '../games';
import { tvContext } from '../os/context';
import { useAppStore } from '../os/stores';
import { Cover, GameCard } from './GameCard';

function Shelf({ title, games }: { title: string; games: Game[] }) {
  return (
    <section className="m-shelf">
      <h2>{title}</h2>
      <div className="m-shelf-row">
        {games.map((game) => (
          <GameCard key={game.id} game={game} />
        ))}
      </div>
    </section>
  );
}

export function HomeView() {
  // The Arcade tab is the game launcher, so it isn't repeated as an app here.
  const apps = Array.from(useAppStore((s) => s.apps).values()).filter((app) => app.id !== 'game-launcher');
  const featured = featuredGame();
  const recent = recentGames();

  return (
    <div className="m-view">
      <button type="button" className="m-hero" data-nav onClick={() => playGame(featured)}>
        <Cover game={featured} />
        <span className="m-hero-text">
          <span className="m-hero-name">{featured.name}</span>
          <span className="m-hero-blurb">{featured.description}</span>
          <span className="m-hero-play">Play</span>
        </span>
      </button>

      {recent.length > 0 && <Shelf title="Jump back in" games={recent} />}

      <section className="m-shelf">
        <h2>Apps</h2>
        <div className="m-apps">
          {apps.map((app) => (
            <button key={app.id} type="button" className="m-app" data-nav onClick={() => tvContext.launchApp(app.id)}>
              <AppIcon id={app.id} emoji={app.icon} size={60} />
              <span>{app.name}</span>
            </button>
          ))}
        </div>
      </section>

      {CATEGORIES.map((category) => (
        <Shelf key={category} title={category} games={GAMES.filter((g) => g.category === category)} />
      ))}
    </div>
  );
}
