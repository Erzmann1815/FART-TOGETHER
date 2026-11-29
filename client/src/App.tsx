import React from 'react';
import { useGameStore } from './stores/gameStore';
import { HomeScreen } from './ui/HomeScreen';
import { Lobby } from './ui/Lobby';
import { Game } from './components/Game';
import { GameOver } from './ui/GameOver';

export const App: React.FC = () => {
  const screen = useGameStore((s) => s.screen);

  switch (screen) {
    case 'home':
      return <HomeScreen />;
    case 'lobby':
      return <Lobby />;
    case 'game':
      return <Game />;
    case 'gameOver':
      return <GameOver />;
    default:
      return <HomeScreen />;
  }
};

export default App;
