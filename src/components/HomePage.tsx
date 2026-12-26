import React, { useMemo } from 'react';
import { Play, Volume2, VolumeX } from 'lucide-react';
import {
  ChessIcon,
  FreeCellIcon,
  MahjongIcon,
  MatchIcon,
  SpiderIcon,
  SudokuIcon,
} from './GameIcons';
import '../styles/home.css';

export type GameId = 'spider' | 'freecell' | 'mahjong' | 'sudoku' | 'match' | 'chess';

interface GameEntry {
  id: GameId;
  name: string;
  desc: string;
  ready: boolean;
  Icon: React.FC<{ className?: string }>;
}

const GAMES: GameEntry[] = [
  {
    id: 'spider',
    name: '蜘蛛纸牌',
    desc: '经典理牌 · 舒心益智',
    ready: true,
    Icon: SpiderIcon,
  },
  {
    id: 'freecell',
    name: '空当接龙',
    desc: '步步为营 · 轻松接龙',
    ready: false,
    Icon: FreeCellIcon,
  },
  {
    id: 'mahjong',
    name: '麻将连连看',
    desc: '大字麻将 · 配对消除',
    ready: false,
    Icon: MahjongIcon,
  },
  {
    id: 'sudoku',
    name: '经典数独',
    desc: '数字填格 · 活络脑筋',
    ready: false,
    Icon: SudokuIcon,
  },
  {
    id: 'match',
    name: '开心消消乐',
    desc: '三消闯关 · 色彩明快',
    ready: false,
    Icon: MatchIcon,
  },
  {
    id: 'chess',
    name: '中国象棋',
    desc: '悠闲对弈 · 残局解闷',
    ready: false,
    Icon: ChessIcon,
  },
];

interface HomePageProps {
  hasSavedSpider: boolean;
  soundEnabled: boolean;
  onToggleSound: () => void;
  onOpenGame: (id: GameId) => void;
  onComingSoon: (name: string) => void;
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
      sub: '不赶时间，慢慢理几副牌最舒心。',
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
  hasSavedSpider,
  soundEnabled,
  onToggleSound,
  onOpenGame,
  onComingSoon,
}) => {
  const greeting = useMemo(() => getTimeGreeting(), []);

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
          {hasSavedSpider && (
            <button
              type="button"
              className="greeting-resume-btn"
              onClick={() => onOpenGame('spider')}
            >
              <Play size={18} fill="currentColor" />
              <span>继续蜘蛛纸牌</span>
            </button>
          )}
        </section>

        <main>
          <div className="section-heading">
            <h2>选择游戏</h2>
            <span>点击图标即可开始</span>
          </div>

          <div className="app-grid">
            {GAMES.map(({ id, name, desc, ready, Icon }) => {
              const isResume = id === 'spider' && hasSavedSpider;
              return (
                <button
                  key={id}
                  type="button"
                  className={`app-tile ${ready ? 'app-tile--ready' : 'app-tile--soon'}`}
                  onClick={() => (ready ? onOpenGame(id) : onComingSoon(name))}
                >
                  <div className="app-icon-wrap">
                    <Icon className="app-icon-svg" />
                  </div>
                  <h3 className="app-name">{name}</h3>
                  <p className="app-desc">{desc}</p>
                  {ready ? (
                    <span
                      className={`app-badge ${isResume ? 'app-badge--resume' : 'app-badge--play'}`}
                    >
                      {isResume ? '继续上局' : '立即开始'}
                    </span>
                  ) : (
                    <span className="app-badge app-badge--soon">敬请期待</span>
                  )}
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
