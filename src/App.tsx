import React, { useCallback, useRef, useState } from 'react';
import { GameId, HomePage } from './components/HomePage';
import { SpiderGame } from './games/spider/SpiderGame';
import { hasSavedSpiderGame } from './games/spider/engine';
import { getSoundEnabled, playCardSelect, setSoundEnabled } from './utils/sound';

type View = 'home' | 'spider';

export const App: React.FC = () => {
  const [view, setView] = useState<View>('home');
  const [soundEnabled, setSoundState] = useState<boolean>(() => getSoundEnabled());
  const [hasSavedSpider, setHasSavedSpider] = useState<boolean>(() => hasSavedSpiderGame());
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
    if (id === 'spider') {
      playCardSelect();
      setView('spider');
    }
  }, []);

  const handleBackHome = useCallback(() => {
    setHasSavedSpider(hasSavedSpiderGame());
    setView('home');
  }, []);

  const handleComingSoon = useCallback(
    (name: string) => {
      showToast(`「${name}」正在精心制作中，敬请期待～`);
    },
    [showToast]
  );

  return (
    <>
      {view === 'home' ? (
        <HomePage
          hasSavedSpider={hasSavedSpider}
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
          onOpenGame={handleOpenGame}
          onComingSoon={handleComingSoon}
        />
      ) : (
        <SpiderGame
          soundEnabled={soundEnabled}
          onToggleSound={handleToggleSound}
          onBackHome={handleBackHome}
          onShowToast={showToast}
        />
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
