import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Grid2x2,
  Lightbulb,
  Trophy,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { IDIOM_LEVELS } from './levels';
import { IdiomState } from './types';
import {
  applyIdiomHint,
  buildLevelState,
  cellKey,
  clearUnlockedCell,
  findNextBlankKey,
  getLevelDef,
  loadIdiomState,
  placeCharFromTray,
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

const LEVELS_PER_PAGE = 15;

export const IdiomGame: React.FC<IdiomGameProps> = ({
  soundEnabled,
  onToggleSound,
  onBackHome,
  onShowToast,
}) => {
  const [state, setState] = useState<IdiomState>(
    () => loadIdiomState() ?? buildLevelState(0, [])
  );
  const [selectedKey, setSelectedKey] = useState<string | null>(() => {
    const initial = loadIdiomState() ?? buildLevelState(0, []);
    const firstBlank = Object.entries(initial.cells).find(
      ([, cell]) => !cell.locked && !cell.value
    );
    return firstBlank ? firstBlank[0] : null;
  });
  const [showLevelModal, setShowLevelModal] = useState(false);
  const [modalPage, setModalPage] = useState<number>(0);

  const level = getLevelDef(state.levelIndex);
  const totalPages = Math.ceil(IDIOM_LEVELS.length / LEVELS_PER_PAGE);
  const pageStart = modalPage * LEVELS_PER_PAGE;
  const pageLevels = IDIOM_LEVELS.slice(pageStart, pageStart + LEVELS_PER_PAGE);

  useEffect(() => {
    saveIdiomState(state);
  }, [state]);

  const selectFirstBlank = useCallback((s: IdiomState) => {
    const found = Object.entries(s.cells).find(([, c]) => !c.locked && !c.value);
    setSelectedKey(found ? found[0] : null);
  }, []);

  const handleTileClick = (key: string) => {
    const cell = state.cells[key];
    if (!cell) return;
    if (cell.locked) {
      playGentleNudge();
      return;
    }

    if (selectedKey === key && cell.value) {
      // Tapping a filled unlocked cell clears it back to tray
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
      const blank = Object.entries(state.cells).find(([, c]) => !c.locked && !c.value);
      if (!blank) {
        onShowToast('请先点选一个空格或错误格子哦');
        return;
      }
      target = blank[0];
    }

    const res = placeCharFromTray(state, target, trayUid);
    if (!res) return;

    setState(res.state);
    if (res.state.won) {
      playWinFanfare();
    } else if (res.newlyCompleted.length > 0) {
      playCombo(3);
      const w = res.newlyCompleted[0];
      onShowToast(`「${w.text}」完成！${w.meaning}`);
    } else {
      playCardMove();
    }

    const nextBlank = findNextBlankKey(res.state, target);
    setSelectedKey(nextBlank);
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
      onShowToast(`完成「${res.newlyCompleted[0].text}」！`);
    } else {
      playCardSelect();
      onShowToast(`已为您填入提示字：${res.state.cells[res.targetKey].value}`);
    }
    setSelectedKey(findNextBlankKey(res.state, res.targetKey));
  };

  const handleUndo = () => {
    const prev = undoIdiom(state);
    if (!prev) return;
    playCardSelect();
    setState(prev);
  };

  const handleJumpLevel = (idx: number) => {
    const fresh = buildLevelState(idx, state.completedLevels);
    setState(fresh);
    selectFirstBlank(fresh);
    setShowLevelModal(false);
    playCardSelect();
    onShowToast(`第 ${idx + 1} 关：${IDIOM_LEVELS[idx].title}`);
  };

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
            <span className="id-level-tag">第 {state.levelIndex + 1} 关</span>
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
              setModalPage(Math.floor(state.levelIndex / LEVELS_PER_PAGE));
              setShowLevelModal(true);
            }}
          >
            <Grid2x2 size={17} />
            <span>选关</span>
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
            第 {state.levelIndex + 1} / {IDIOM_LEVELS.length} 关 ·{' '}
            <strong>{level.title}</strong>
          </span>
          <span>
            已通 {state.completedLevels.length} 关
          </span>
        </div>

        <div className="id-grid-wrap">
          <div
            className={`id-grid ${level.cols >= 8 ? 'id-grid--dense' : ''}`}
            style={{
              gridTemplateColumns: `repeat(${level.cols}, minmax(0, 1fr))`,
            }}
            role="grid"
            aria-label="成语填字棋盘"
          >
            {Array.from({ length: level.rows }).map((_, r) =>
              Array.from({ length: level.cols }).map((__, c) => {
                const k = cellKey(r, c);
                const cell = state.cells[k];
                if (!cell) {
                  return <div key={k} className="id-empty-space" />;
                }
                const isSelected = selectedKey === k;
                const isWrong = !cell.locked && cell.value !== '' && cell.value !== cell.char;
                const classes = [
                  'id-tile',
                  cell.given ? 'id-tile--given' : '',
                  cell.locked && !cell.given ? 'id-tile--locked' : '',
                  isSelected ? 'id-tile--selected' : '',
                  isWrong ? 'id-tile--wrong' : '',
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
          <p className="id-tray-label">
            先点上方空格，再点击下面汉字填入（再点已填字可取回）
          </p>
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

      {showLevelModal && (
        <div
          className="id-modal-backdrop"
          onClick={() => setShowLevelModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="id-modal" onClick={(e) => e.stopPropagation()}>
            <h2 className="id-modal-title">选择关卡</h2>
            <p className="id-modal-sub">
              共 {IDIOM_LEVELS.length} 关吉祥成语（已通 {state.completedLevels.length} 关）
            </p>
            <div className="id-page-tabs" role="tablist" aria-label="关卡分组">
              {Array.from({ length: totalPages }).map((_, p) => {
                const startNum = p * LEVELS_PER_PAGE + 1;
                const endNum = Math.min(IDIOM_LEVELS.length, (p + 1) * LEVELS_PER_PAGE);
                return (
                  <button
                    key={p}
                    type="button"
                    role="tab"
                    aria-selected={modalPage === p}
                    className={`id-page-tab ${modalPage === p ? 'id-page-tab--active' : ''}`}
                    onClick={() => setModalPage(p)}
                  >
                    {startNum}-{endNum}
                  </button>
                );
              })}
            </div>
            <div className="id-level-grid">
              {pageLevels.map((lv, offset) => {
                const idx = pageStart + offset;
                const done = state.completedLevels.includes(idx);
                const active = state.levelIndex === idx;
                return (
                  <button
                    key={lv.id}
                    type="button"
                    className={[
                      'id-lvl-btn',
                      active ? 'id-lvl-btn--active' : '',
                      done ? 'id-lvl-btn--done' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    onClick={() => handleJumpLevel(idx)}
                  >
                    <span className="id-lvl-num">
                      第 {lv.id} 关 {done ? '✓' : ''}
                    </span>
                    <span className="id-lvl-name">{lv.title}</span>
                  </button>
                );
              })}
            </div>
            <div className="id-modal-actions">
              <button
                type="button"
                className="id-btn-secondary"
                onClick={() => setShowLevelModal(false)}
              >
                关闭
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
            <h2 className="id-modal-title">妙笔生花，本关通关！</h2>
            <p className="id-modal-sub">本关成语含义：</p>
            <div className="id-meaning-list">
              {level.words.map((w) => (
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
                onClick={() =>
                  handleJumpLevel((state.levelIndex + 1) % IDIOM_LEVELS.length)
                }
              >
                {state.levelIndex + 1 < IDIOM_LEVELS.length ? '进入下一关' : '重温第 1 关'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
