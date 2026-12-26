import React, { useMemo } from 'react';
import { Play, Volume2, VolumeX } from 'lucide-react';
import {
  BubbleIcon,
  ChessIcon,
  FreeCellIcon,
  GomokuIcon,
  IdiomIcon,
  KlondikeIcon,
  MahjongIcon,
  MatchIcon,
  SpiderIcon,
  SudokuIcon,
  WoodBlockIcon,
} from './GameIcons';
import '../styles/home.css';

export type GameId =
  | 'spider'
  | 'freecell'
  | 'klondike'
  | 'mahjong'
  | 'woodblock'
  | 'sudoku'
  | 'match'
  | 'idiom'
  | 'gomoku'
  | 'chess'
  | 'bubble';

interface GameEntry {
  id: GameId;
  name: string;
  desc: string;
  Icon: React.FC<{ className?: string }>;
}

const GAMES: GameEntry[] = [
  { id: 'spider', name: '蜘蛛纸牌', desc: '经典理牌 · 舒心益智', Icon: SpiderIcon },
  { id: 'freecell', name: '空当接龙', desc: '步步为营 · 轻松接龙', Icon: FreeCellIcon },
  { id: 'klondike', name: '经典接龙', desc: '怀旧接龙 · 翻牌解闷', Icon: KlondikeIcon },
  { id: 'mahjong', name: '麻将连连看', desc: '大字麻将 · 配对消除', Icon: MahjongIcon },
  { id: 'woodblock', name: '木块拼图', desc: '温润木块 · 解压消除', Icon: WoodBlockIcon },
  { id: 'sudoku', name: '经典数独', desc: '数字填格 · 活络脑筋', Icon: SudokuIcon },
  { id: 'match', name: '开心消消乐', desc: '三消闯关 · 色彩明快', Icon: MatchIcon },
  { id: 'idiom', name: '成语填字', desc: '经典成语 · 雅致益智', Icon: IdiomIcon },
  { id: 'bubble', name: '轻松泡泡龙', desc: '瞄准发射 · 轻松解压', Icon: BubbleIcon },
  { id: 'gomoku', name: '五子棋', desc: '五子连珠 · 轻松上手', Icon: GomokuIcon },
  { id: 'chess', name: '中国象棋', desc: '悠闲对弈 · 轻松下棋', Icon: ChessIcon },
];

const GAME_NAME_MAP: Record<GameId, string> = Object.fromEntries(
  GAMES.map((g) => [g.id, g.name])
) as Record<GameId, string>;

interface HomePageProps {
  savedGames: Record<GameId, boolean>;
  lastPlayedGame: GameId | null;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onOpenGame: (id: GameId) => void;
}

function getTimeGreeting(): { title: string; sub: string } {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 11) {
    return {
      title: '早上好，新的一天精神满满',
      sub: '泡一杯热茶，挑个喜欢的小游戏轻松玩一局吧。',
    };
  }
  if (hour >= 11 && hour < 14) {
    return {
      title: '中午好，饭后歇一歇',
      sub: '不赶时间，慢慢玩几局最舒心。',
    };
  }
  if (hour >= 14 && hour < 18) {
    return {
      title: '下午好，午后好时光',
      sub: '点开下面任意图标，随时随地轻松来一局。',
    };
  }
  return {
    title: '晚上好，放松心情',
    sub: '字大清晰不伤眼，玩完记得早点休息哦。',
  };
}

export const HomePage: React.FC<HomePageProps> = ({
  savedGames,
  lastPlayedGame,
  soundEnabled,
  onToggleSound,
  onOpenGame,
}) => {
  const greeting = useMemo(() => getTimeGreeting(), []);

  const resumeGame: GameId | null = useMemo(() => {
    if (lastPlayedGame && savedGames[lastPlayedGame]) return lastPlayedGame;
    const found = GAMES.find((g) => savedGames[g.id]);
    return found ? found.id : null;
  }, [lastPlayedGame, savedGames]);

  return (
    <div className="home-shell">
      <div className="home-container">
        <header className="home-header">
          <div className="brand-group">
            <div className="brand-seal" aria-hidden="true">
              <span className="brand-seal-char">闲</span>
            </div>
            <div className="brand-text">
              <h1 className="brand-title">闲玩</h1>
              <p className="brand-subtitle">闲暇时光 · 轻松一局</p>
            </div>
          </div>

          <button
            type="button"
            className="home-sound-btn"
            onClick={onToggleSound}
            aria-label={soundEnabled ? '关闭音效' : '开启音效'}
          >
            {soundEnabled ? <Volume2 size={19} /> : <VolumeX size={19} />}
            <span>{soundEnabled ? '音效开' : '音效关'}</span>
          </button>
        </header>

        <section className="home-greeting" aria-label="问候语">
          <div className="greeting-left">
            <p className="greeting-title">{greeting.title}</p>
            <p className="greeting-sub">{greeting.sub}</p>
          </div>
          {resumeGame && (
            <button
              type="button"
              className="greeting-resume-btn"
              onClick={() => onOpenGame(resumeGame)}
            >
              <Play size={18} fill="currentColor" />
              <span>继续{GAME_NAME_MAP[resumeGame]}</span>
            </button>
          )}
        </section>

        <main>
          <div className="section-heading">
            <h2>选择游戏</h2>
            <span>十一款经典 · 点击即玩</span>
          </div>

          <div className="app-grid">
            {GAMES.map(({ id, name, desc, Icon }) => {
              const isResume = savedGames[id];
              return (
                <button
                  key={id}
                  type="button"
                  className="app-tile app-tile--ready"
                  onClick={() => onOpenGame(id)}
                >
                  <div className="app-icon-wrap">
                    <Icon className="app-icon-svg" />
                  </div>
                  <h3 className="app-name">{name}</h3>
                  <p className="app-desc">{desc}</p>
                  <span
                    className={`app-badge ${isResume ? 'app-badge--resume' : 'app-badge--play'}`}
                  >
                    {isResume ? '继续上局' : '立即开始'}
                  </span>
                </button>
              );
            })}
          </div>
        </main>

        <footer className="home-footer">
          闲玩 · 专为轻松时光打造 · 纯净无广告
        </footer>
      </div>
    </div>
  );
};
