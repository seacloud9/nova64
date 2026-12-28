import { useState } from 'react';
import { CATEGORIES, GAMES } from '../games';
import { GameCard } from './GameCard';

export function ArcadeView() {
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const games = GAMES.filter(
    (g) =>
      (category === 'All' || g.category === category) &&
      (g.name.toLowerCase().includes(query) || g.description.toLowerCase().includes(query))
  );

  return (
    <div className="m-view">
      <div className="m-filters">
        <input
          type="search"
          className="m-search"
          placeholder={`Search ${GAMES.length} games`}
          aria-label="Search games"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="m-chips">
          {['All', ...CATEGORIES].map((c) => (
            <button key={c} type="button" className="m-chip" data-nav aria-pressed={category === c} onClick={() => setCategory(c)}>
              {c}
            </button>
          ))}
        </div>
      </div>
      {games.length > 0 ? (
        <div className="m-grid">
          {games.map((game) => (
            <GameCard key={game.id} game={game} />
          ))}
        </div>
      ) : (
        <p className="m-empty">No games match. Try a shorter search or another category.</p>
      )}
    </div>
  );
}
