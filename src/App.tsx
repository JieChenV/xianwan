import React, { Suspense, useCallback, useRef, useState } from 'react';
import { GameId, HomePage } from './components/HomePage';
import { hasSavedSpiderGame } from './games/spider/engine';
import { hasSavedFreeCellGame } from './games/freecell/engine';
import { hasSavedMahjongGame } from './games/mahjong/engine';
import { hasSavedSudokuGame } from './games/sudoku/engine';
import { hasSavedMatchGame } from './games/match/engine';
import { hasSavedChessGame } from './games/chess/engine';
import { getSoundEnabled, playCardSelect, setSoundEnabled } from './utils/sound';

const SpiderGame = React.lazy(() =>
  import('./games/spider/SpiderGame').then((m) => ({ default: m.SpiderGame }))
);
const FreeCellGame = React.lazy(() =>
  import('./games/freecell/FreeCellGame').then((m) => ({ default: m.FreeCellGame }))
);
const MahjongGame = React.lazy(() =>
  import('./games/mahjong/MahjongGame').then((m) => ({ default: m.MahjongGame }))
);
const SudokuGame = React.lazy(() =>
  import('./games/sudoku/SudokuGame').then((m) => ({ default: m.SudokuGame }))
);
const MatchGame = React.lazy(() =>
  import('./games/match/MatchGame').then((m) => ({ default: m.MatchGame }))
);
const ChessGame = React.lazy(() =>
  import('./games/chess/ChessGame').then((m) => ({ default: m.ChessGame }))
);

type View = 'home' | GameId;

const LAST_PLAYED_KEY = 'xianwan_last_played_game';

function readSavedGames(): Record<GameId, boolean> {
  return {
    spider: hasSavedSpiderGame(),
    freecell: hasSavedFreeCellGame(),
    mahjong: hasSavedMahjongGame(),
    sudoku: hasSavedSudokuGame(),
    match: hasSavedMatchGame(),
    chess: hasSavedChessGame(),
  };
}

function readLastPlayed(): GameId | null {
  try {
    const val = localStorage.getItem(LAST_PLAYED_KEY) as GameId | null;
    if (
      val === 'spider' ||
      val === 'freecell' ||
      val === 'mahjong' ||
      val === 'sudoku' ||
      val === 'match' ||
      val === 'chess'
    ) {
      return val;
    }
    return null;
  } catch {
    return null;
  }
}

const LoadingView: React.FC = () => (
  <div
    style={{
      minHeight: '100dvh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: '#f6f1e7',
      color: '#5a4a3a',
      fontSize: '18px',
      fontWeight: 600,
    }}
  >
    正在打开游戏…
  </div>
);

export const App: React.FC = () => {
  const [view, setView] = useState<View>('home');
  const [soundEnabled, setSoundState] = useState<boolean>(() => getSoundEnabled());
  const [savedGames, setSavedGames] = useState<Record<GameId, boolean>>(() =>
    readSavedGames()
  );
  const [lastPlayedGame, setLastPlayedGame] = useState<GameId | null>(() =>
    readLastPlayed()
  );
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, 2400);
  }, []);

  const handleToggleSound = useCallback(() => {
    setSoundState((prev) => {
      const next = !prev;
      setSoundEnabled(next);
      if (next) playCardSelect();
      showToast(next ? '已开启柔和音效' : '已关闭音效');
      return next;
    });
  }, [showToast]);

  const handleOpenGame = useCallback((id: GameId) => {
    playCardSelect();
    setLastPlayedGame(id);
    try {
      localStorage.setItem(LAST_PLAYED_KEY, id);
    } catch {
      // ignore storage errors
    }
    setView(id);
  }, []);

  const handleBackHome = useCallback(() => {
    setSavedGames(readSavedGames());
    setView('home');
  }, []);

  const commonProps = {
    soundEnabled,
    onToggleSound: handleToggleSound,
    onBackHome: handleBackHome,
    onShowToast: showToast,
  };

  return (
    <>
      {view === 'home' ? (
        <HomePage
          savedGames={savedGames}
          lastPlayedGame={lastPlayedGame}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
          onOpenGame={handleOpenGame}
        />
      ) : (
        <Suspense fallback={<LoadingView />}>
          {view === 'spider' && <SpiderGame {...commonProps} />}
          {view === 'freecell' && <FreeCellGame {...commonProps} />}
          {view === 'mahjong' && <MahjongGame {...commonProps} />}
          {view === 'sudoku' && <SudokuGame {...commonProps} />}
          {view === 'match' && <MatchGame {...commonProps} />}
          {view === 'chess' && <ChessGame {...commonProps} />}
        </Suspense>
      )}

      {toast && (
        <div className="xw-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </>
  );
};

export default App;
