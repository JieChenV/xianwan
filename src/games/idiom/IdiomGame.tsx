import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Lightbulb,
  PlusCircle,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { IDIOM_DIFF_META, IdiomDifficulty, IdiomState } from './types';
import {
  applyIdiomHint,
  cellKey,
  clearUnlockedCell,
  createEndlessIdiomLevel,
  findNextBlankKey,
  loadIdiomState,
  placeCharFromTray,
  retryIdiomLevel,
  saveIdiomState,
  undoIdiom,
} from './engine';
import {
  playCardMove,
  playCardSelect,
  playCombo,
  playGentleNudge,
  playWinFanfare,
} from '../../utils/sound';
import '../../styles/idiom.css';

interface IdiomGameProps {
  soundEnabled: boolean;
  onToggleSound: () => void;
  onBackHome: () => void;
  onShowToast: (msg: string) => void;
}

function findFirstBlank(s: IdiomState): string | null {
  const found = Object.entries(s.cells).find(([, c]) => !c.locked && !c.value);
  return found ? found[0] : null;
}

export const IdiomGame: React.FC<IdiomGameProps> = ({
  soundEnabled,
  onToggleSound,
  onBackHome,
  onShowToast,
}) => {
  const [state, setState] = useState<IdiomState>(
    () => loadIdiomState() ?? createEndlessIdiomLevel('all', { level: 1 })
  );
  const [selectedKey, setSelectedKey] = useState<string | null>(() => {
    const initial = loadIdiomState() ?? createEndlessIdiomLevel('all', { level: 1 });
    return findFirstBlank(initial);
  });
  const [showNewModal, setShowNewModal] = useState(false);
  const [pickedDiff, setPickedDiff] = useState<IdiomDifficulty>(state.difficulty);
  const [celebrateKeys, setCelebrateKeys] = useState<Set<string>>(new Set());

  useEffect(() => {
    saveIdiomState(state);
  }, [state]);

  const handleTileClick = (key: string) => {
    const cell = state.cells[key];
    if (!cell) return;
    if (cell.locked) {
      playGentleNudge();
      return;
    }

    if (selectedKey === key && cell.value) {
      const next = clearUnlockedCell(state, key);
      if (next) {
        playCardSelect();
        setState(next);
      }
      return;
    }

    playCardSelect();
    setSelectedKey(key);
  };

  const handleTrayCharClick = (trayUid: string) => {
    let target = selectedKey;
    if (!target || !state.cells[target] || state.cells[target].locked) {
      const blank = findFirstBlank(state);
      if (!blank) {
        onShowToast('请先点选一个空格或错误格子哦');
        return;
      }
      target = blank;
    }

    const res = placeCharFromTray(state, target, trayUid);
    if (!res) return;

    setState(res.state);
    if (res.newlyCompleted.length > 0) {
      const doneKeys = new Set<string>();
      for (const w of res.newlyCompleted) {
        for (let i = 0; i < w.text.length; i++) {
          const rr = w.dir === 'v' ? w.row + i : w.row;
          const cc = w.dir === 'h' ? w.col + i : w.col;
          doneKeys.add(cellKey(rr, cc));
        }
      }
      setCelebrateKeys(doneKeys);
      window.setTimeout(() => setCelebrateKeys(new Set()), 950);
    }

    if (res.state.won) {
      playWinFanfare();
    } else if (res.newlyCompleted.length > 0) {
      playCombo(3);
      const w = res.newlyCompleted[0];
      onShowToast(`🌸「${w.text}」：${w.meaning}`);
    } else {
      playCardMove();
    }

    setSelectedKey(findNextBlankKey(res.state, target));
  };

  const handleHint = () => {
    const res = applyIdiomHint(state, selectedKey);
    if (!res) {
      playGentleNudge();
      return;
    }
    setState(res.state);
    if (res.state.won) {
      playWinFanfare();
    } else if (res.newlyCompleted.length > 0) {
      playCombo(3);
      onShowToast(`🌸 完成「${res.newlyCompleted[0].text}」！`);
    } else {
      playCardSelect();
    }
    setSelectedKey(findNextBlankKey(res.state, res.targetKey));
  };

  const handleUndo = () => {
    const prev = undoIdiom(state);
    if (!prev) return;
    playCardSelect();
    setState(prev);
  };

  const handleRetryCurrent = () => {
    const fresh = retryIdiomLevel(state);
    setState(fresh);
    setSelectedKey(findFirstBlank(fresh));
    setShowNewModal(false);
    playCardSelect();
  };

  const handleStartNew = useCallback(
    (difficulty: IdiomDifficulty, nextLevel: boolean) => {
      const fresh = createEndlessIdiomLevel(difficulty, {
        level: nextLevel ? state.level + 1 : state.level,
        excludeShapeId: state.shapeId,
        solvedCount: state.solvedCount,
        learnedIdioms: state.learnedIdioms,
        recentIdioms: state.recentIdioms,
      });
      setState(fresh);
      setSelectedKey(findFirstBlank(fresh));
      setShowNewModal(false);
      playCardSelect();
    },
    [state]
  );

  return (
    <div className="id-shell">
      <header className="id-topbar">
        <div className="id-topbar-left">
          <button type="button" className="id-back-btn" onClick={onBackHome}>
            <ArrowLeft size={18} />
            <span>首页</span>
          </button>
          <div className="id-title-pill">
            <span>成语填字</span>
            <span className="id-level-tag">第 {state.level} 关</span>
          </div>
        </div>

        <div className="id-topbar-actions">
          <button
            type="button"
            className="id-action-btn"
            onClick={handleUndo}
            disabled={state.history.length === 0}
          >
            <Undo2 size={17} />
            <span>撤销</span>
          </button>
          <button type="button" className="id-action-btn" onClick={handleHint}>
            <Lightbulb size={17} />
            <span>提示</span>
          </button>
          <button
            type="button"
            className="id-action-btn"
            onClick={() => {
              setPickedDiff(state.difficulty);
              setShowNewModal(true);
            }}
          >
            <PlusCircle size={17} />
            <span>新局</span>
          </button>
          <button
            type="button"
            className="id-action-btn"
            onClick={onToggleSound}
            aria-label={soundEnabled ? '关闭音效' : '开启音效'}
          >
            {soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
        </div>
      </header>

      <main className="id-main">
        <div className="id-level-banner">
          <span>
            第 {state.level} 关 · <strong>{state.shapeName}</strong>
          </span>
          <span className="id-banner-stats">
            已通 {state.solvedCount} 关 · 集齐 {state.learnedIdioms.length} 词
          </span>
        </div>

        <div className="id-grid-wrap">
          <div
            className={`id-grid ${state.cols >= 8 ? 'id-grid--dense' : ''}`}
            style={{
              gridTemplateColumns: `repeat(${state.cols}, minmax(0, 1fr))`,
            }}
            role="grid"
            aria-label="成语填字棋盘"
          >
            {Array.from({ length: state.rows }).map((_, r) =>
              Array.from({ length: state.cols }).map((__, c) => {
                const k = cellKey(r, c);
                const cell = state.cells[k];
                if (!cell) {
                  return <div key={k} className="id-empty-space" />;
                }
                const isSelected = selectedKey === k;
                const isWrong = !cell.locked && cell.value !== '' && cell.value !== cell.char;
                const isCelebrate = celebrateKeys.has(k);
                const classes = [
                  'id-tile',
                  cell.given ? 'id-tile--given' : '',
                  cell.locked && !cell.given ? 'id-tile--locked' : '',
                  isSelected ? 'id-tile--selected' : '',
                  isWrong ? 'id-tile--wrong' : '',
                  isCelebrate ? 'id-tile--celebrate' : '',
                ]
                  .filter(Boolean)
                  .join(' ');

                return (
                  <button
                    key={k}
                    type="button"
                    className={classes}
                    onClick={() => handleTileClick(k)}
                    aria-label={cell.value || '空白格'}
                  >
                    {cell.value}
                  </button>
                );
              })
            )}
          </div>
        </div>

        <section className="id-tray-card" aria-label="候选汉字">
          <p className="id-tray-label">点选下方汉字填入空格</p>
          <div className="id-tray-grid">
            {state.tray.map((item) => (
              <button
                key={item.uid}
                type="button"
                className="id-char-btn"
                disabled={item.usedAt !== null}
                onClick={() => handleTrayCharClick(item.uid)}
              >
                {item.char}
              </button>
            ))}
          </div>
        </section>
      </main>

      {showNewModal && (
        <div
          className="id-modal-backdrop"
          onClick={() => setShowNewModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="id-modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="id-modal-title">开启新的一关</h2>
            <p className="id-modal-sub">选择难度</p>
            <div className="id-diff-list">
              {(['all', 'easy', 'normal', 'hard'] as IdiomDifficulty[]).map((d) => (
                <button
                  key={d}
                  type="button"
                  className={`id-diff-option ${
                    pickedDiff === d ? 'id-diff-option--active' : ''
                  }`}
                  onClick={() => setPickedDiff(d)}
                >
                  <div className="id-diff-title">{IDIOM_DIFF_META[d].label}</div>
                  <div className="id-diff-desc">{IDIOM_DIFF_META[d].desc}</div>
                </button>
              ))}
            </div>
            <div className="id-modal-actions id-modal-actions--wrap">
              <button
                type="button"
                className="id-btn-primary"
                onClick={() => handleStartNew(pickedDiff, false)}
              >
                开始新局
              </button>
              <button
                type="button"
                className="id-btn-secondary"
                onClick={handleRetryCurrent}
              >
                重玩本关
              </button>
              <button
                type="button"
                className="id-btn-secondary"
                onClick={() => setShowNewModal(false)}
              >
                继续当前局
              </button>
            </div>
          </div>
        </div>
      )}

      {state.won && (
        <div className="id-modal-backdrop" role="dialog" aria-modal="true">
          <div className="id-modal">
            <div className="id-win-trophy" aria-hidden="true">
              <Trophy size={36} />
            </div>
            <h2 className="id-modal-title">
              第 {state.level} 关「{state.shapeName}」通关！
            </h2>
            <p className="id-modal-sub">本关成语含义：</p>
            <div className="id-meaning-list">
              {state.words.map((w) => (
                <div key={w.text} className="id-meaning-item">
                  <strong>{w.text}</strong>
                  <span>{w.meaning}</span>
                </div>
              ))}
            </div>
            <div className="id-modal-actions">
              <button type="button" className="id-btn-secondary" onClick={onBackHome}>
                返回首页
              </button>
              <button
                type="button"
                className="id-btn-primary"
                onClick={() => handleStartNew(state.difficulty, true)}
              >
                下一关
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
