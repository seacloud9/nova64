import { useState } from 'react';
import { coverUrl, playGame, type Game } from '../games';

export function Cover({ game }: { game: Game }) {
  const [failed, setFailed] = useState(false);
  return (
    <span className="m-cover" style={{ background: `linear-gradient(145deg, ${game.color}, #14162a)` }}>
      {failed ? (
        <span className="m-cover-fallback">{game.emoji}</span>
      ) : (
        <img src={coverUrl(game)} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
      )}
    </span>
  );
}

export function GameCard({ game }: { game: Game }) {
  return (
    <button type="button" className="m-game" data-nav onClick={() => playGame(game)}>
      <Cover game={game} />
      <span className="m-game-name">{game.name}</span>
      <span className="m-game-blurb">{game.description}</span>
    </button>
  );
}
