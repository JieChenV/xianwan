import React, { useCallback, useEffect, useRef, useState } from 'react';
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

interface DragCharState {
  uid: string;
  char: string;
  pointerId: number;
  pointerType: string;
  startX: number;
  startY: number;
  x: number;
  y: number;
  active: boolean;
  hoverKey: string | null;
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
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [selectedTrayUid, setSelectedTrayUid] = useState<string | null>(null);
  const [drag, setDrag] = useState<DragCharState | null>(null);
  const [showNewModal, setShowNewModal] = useState(false);
  const [pickedDiff, setPickedDiff] = useState<IdiomDifficulty>(state.difficulty);
  const [celebrateKeys, setCelebrateKeys] = useState<Set<string>>(new Set());

  const tileRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const suppressClickRef = useRef(false);

  useEffect(() => {
    saveIdiomState(state);
  }, [state]);

  const commitPlacement = useCallback(
    (targetKey: string, trayUid: string, advanceSelectedCell: boolean) => {
      const res = placeCharFromTray(state, targetKey, trayUid);
      if (!res) return false;

      setState(res.state);
      setSelectedTrayUid(null);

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

      if (advanceSelectedCell) {
        setSelectedKey(findNextBlankKey(res.state, targetKey));
      } else {
        setSelectedKey(null);
      }
      return true;
    },
    [state, onShowToast]
  );

  // Find editable board tile under floating dragged character (with touch lift & generous hit area)
  const findHoverCellKey = useCallback(
    (clientX: number, clientY: number, pointerType: string): string | null => {
      const liftY = pointerType === 'touch' ? 56 : 0;
      const px = clientX;
      const py = clientY - liftY;
      const pad = 6;

      let bestKey: string | null = null;
      let bestDist = Infinity;

      for (const [k, el] of Object.entries(tileRefs.current)) {
        if (!el) continue;
        const cell = state.cells[k];
        if (!cell || cell.locked) continue;
        const rect = el.getBoundingClientRect();
        if (
          px >= rect.left - pad &&
          px <= rect.right + pad &&
          py >= rect.top - pad &&
          py <= rect.bottom + pad
        ) {
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const d = Math.hypot(px - cx, py - cy);
          if (d < bestDist) {
            bestDist = d;
            bestKey = k;
          }
        }
      }
      return bestKey;
    },
    [state.cells]
  );

  const handleTrayPointerDown = (
    e: React.PointerEvent<HTMLButtonElement>,
    uid: string,
    char: string,
    disabled: boolean
  ) => {
    if (disabled || state.won) return;
    if (e.button !== 0 && e.pointerType === 'mouse') return;

    setDrag({
      uid,
      char,
      pointerId: e.pointerId,
      pointerType: e.pointerType,
      startX: e.clientX,
      startY: e.clientY,
      x: e.clientX,
      y: e.clientY,
      active: false,
      hoverKey: null,
    });
  };

  useEffect(() => {
    if (!drag) return;

    const onMove = (e: PointerEvent) => {
      if (e.pointerId !== drag.pointerId) return;
      const moved =
        drag.active || Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 7;
      const hoverKey = moved
        ? findHoverCellKey(e.clientX, e.clientY, drag.pointerType)
        : null;
      setDrag((prev) =>
        prev
          ? { ...prev, x: e.clientX, y: e.clientY, active: moved, hoverKey }
          : null
      );
    };

    const onUp = (e: PointerEvent) => {
      if (e.pointerId !== drag.pointerId) return;
      if (drag.active) {
        suppressClickRef.current = true;
        if (drag.hoverKey) {
          commitPlacement(drag.hoverKey, drag.uid, false);
        } else {
          playGentleNudge();
        }
      }
      setDrag(null);
    };

    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
  }, [drag, findHoverCellKey, commitPlacement]);

  const handleTileClick = (key: string) => {
    const cell = state.cells[key];
    if (!cell) return;
    if (cell.locked) {
      playGentleNudge();
      return;
    }

    // Mode 2: User already selected a tray character first -> place it into this cell!
    if (selectedTrayUid) {
      commitPlacement(key, selectedTrayUid, false);
      return;
    }

    // Tapping an already-selected filled cell returns the character back to the tray
    if (selectedKey === key && cell.value) {
      const next = clearUnlockedCell(state, key);
      if (next) {
        playCardSelect();
        setState(next);
      }
      return;
    }

    // Mode 3: Select this board cell first (tapping same empty cell toggles off)
    playCardSelect();
    setSelectedKey((prev) => (prev === key && !cell.value ? null : key));
  };

  const handleTrayCharClick = (trayUid: string) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }

    // Mode 3: If a board cell is already selected and unlocked -> fill it immediately!
    if (selectedKey && state.cells[selectedKey] && !state.cells[selectedKey].locked) {
      commitPlacement(selectedKey, trayUid, true);
      return;
    }

    // Mode 2: Select this tray character first, then tap any blank cell on the board
    playCardSelect();
    setSelectedKey(null);
    setSelectedTrayUid((prev) => (prev === trayUid ? null : trayUid));
  };

  const handleHint = () => {
    const res = applyIdiomHint(state, selectedKey);
    if (!res) {
      playGentleNudge();
      return;
    }
    setState(res.state);
    setSelectedTrayUid(null);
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
    setSelectedTrayUid(null);
    setState(prev);
  };

  const handleRetryCurrent = () => {
    const fresh = retryIdiomLevel(state);
    setState(fresh);
    setSelectedKey(null);
    setSelectedTrayUid(null);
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
      setSelectedKey(null);
      setSelectedTrayUid(null);
      setShowNewModal(false);
      playCardSelect();
    },
    [state]
  );

  const isPlacingChar = selectedTrayUid !== null || Boolean(drag?.active);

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
                const isDropHover = drag?.active && drag.hoverKey === k;
                const isDropReady = isPlacingChar && !cell.locked && !cell.value && !isDropHover;
                const classes = [
                  'id-tile',
                  cell.given ? 'id-tile--given' : '',
                  cell.locked && !cell.given ? 'id-tile--locked' : '',
                  isSelected ? 'id-tile--selected' : '',
                  isWrong ? 'id-tile--wrong' : '',
                  isCelebrate ? 'id-tile--celebrate' : '',
                  isDropReady ? 'id-tile--drop-ready' : '',
                  isDropHover ? 'id-tile--drop-hover' : '',
                ]
                  .filter(Boolean)
                  .join(' ');

                return (
                  <button
                    key={k}
                    ref={(el) => {
                      tileRefs.current[k] = el;
                    }}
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
            {selectedTrayUid
              ? '请点击上方空白格填入'
              : '拖动字块填入，或点选字与空格'}
          </p>
          <div className="id-tray-grid">
            {state.tray.map((item) => {
              const isUsed = item.usedAt !== null;
              const isSelectedChar = selectedTrayUid === item.uid;
              const isDraggingThis = drag?.active && drag.uid === item.uid;
              return (
                <button
                  key={item.uid}
                  type="button"
                  className={[
                    'id-char-btn',
                    isSelectedChar ? 'id-char-btn--selected' : '',
                    isDraggingThis ? 'id-char-btn--dragging' : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  disabled={isUsed}
                  onPointerDown={(e) =>
                    handleTrayPointerDown(e, item.uid, item.char, isUsed)
                  }
                  onClick={() => handleTrayCharClick(item.uid)}
                >
                  {item.char}
                </button>
              );
            })}
          </div>
        </section>
      </main>

      {/* Floating Dragged Character Ghost */}
      {drag && drag.active && (
        <div
          className="id-drag-ghost"
          style={{
            transform: `translate3d(${drag.x}px, ${
              drag.y - (drag.pointerType === 'touch' ? 56 : 0)
            }px, 0) translate(-50%, -50%)`,
          }}
          aria-hidden="true"
        >
          {drag.char}
        </div>
      )}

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
