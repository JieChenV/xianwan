import React from 'react';
import { TILE_KIND_MAP } from './types';

const RED = '#c72c2a';
const GREEN = '#1b7a4b';
const BLUE = '#1f5699';
const INK = '#202630';

/** Classic concentric Mahjong circle dot (筒子) */
const Dot: React.FC<{ cx: number; cy: number; r: number; color: string }> = ({
  cx,
  cy,
  r,
  color,
}) => (
  <g>
    <circle cx={cx} cy={cy} r={r} fill={color} />
    <circle cx={cx} cy={cy} r={r * 0.68} fill="none" stroke="#fffdf8" strokeWidth={Math.max(1.2, r * 0.16)} />
    <circle cx={cx} cy={cy} r={r * 0.3} fill="#fffdf8" />
    <circle cx={cx} cy={cy} r={r * 0.14} fill={color} />
  </g>
);

/** Classic segmented Mahjong bamboo stalk (条子) */
const BambooStick: React.FC<{
  x: number;
  y: number;
  h: number;
  w?: number;
  color: string;
  rotate?: number;
}> = ({ x, y, h, w = 8.4, color, rotate = 0 }) => (
  <g transform={`translate(${x}, ${y}) rotate(${rotate})`}>
    {/* Top, middle, bottom bamboo nodes */}
    <rect x={-w * 0.5} y={-h * 0.5} width={w} height={h} rx={w * 0.48} fill={color} />
    <rect x={-w * 0.62} y={-h * 0.5} width={w * 1.24} height={h * 0.19} rx={w * 0.35} fill={color} />
    <rect x={-w * 0.6} y={-h * 0.08} width={w * 1.2} height={h * 0.16} rx={w * 0.3} fill={color} />
    <rect x={-w * 0.62} y={h * 0.31} width={w * 1.24} height={h * 0.19} rx={w * 0.35} fill={color} />
    {/* Crisp ivory vertical highlight */}
    <line
      x1={0}
      y1={-h * 0.36}
      x2={0}
      y2={h * 0.36}
      stroke="#fffdf8"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeOpacity={0.85}
    />
  </g>
);

/** Traditional 筒子 (1-9 Dots) SVG face */
const TongFace: React.FC<{ num: number }> = ({ num }) => {
  const renderDots = () => {
    switch (num) {
      case 1:
        // Iconic ornate 一筒 floral wheel
        return (
          <g>
            <circle cx={40} cy={50} r={25} fill={GREEN} />
            <circle cx={40} cy={50} r={21} fill="none" stroke="#fffdf8" strokeWidth={2} strokeDasharray="4 3" />
            <circle cx={40} cy={50} r={14.5} fill={RED} />
            <circle cx={40} cy={50} r={10} fill="none" stroke="#fffdf8" strokeWidth={1.8} />
            <circle cx={40} cy={50} r={5.2} fill="#fffdf8" />
            <circle cx={40} cy={50} r={2.5} fill={RED} />
          </g>
        );
      case 2:
        return (
          <>
            <Dot cx={40} cy={30} r={13} color={GREEN} />
            <Dot cx={40} cy={70} r={13} color={BLUE} />
          </>
        );
      case 3:
        return (
          <>
            <Dot cx={24} cy={25} r={10.5} color={BLUE} />
            <Dot cx={40} cy={50} r={10.5} color={RED} />
            <Dot cx={56} cy={75} r={10.5} color={GREEN} />
          </>
        );
      case 4:
        return (
          <>
            <Dot cx={25} cy={30} r={11} color={BLUE} />
            <Dot cx={55} cy={30} r={11} color={GREEN} />
            <Dot cx={25} cy={70} r={11} color={GREEN} />
            <Dot cx={55} cy={70} r={11} color={BLUE} />
          </>
        );
      case 5:
        return (
          <>
            <Dot cx={23} cy={25} r={9.8} color={BLUE} />
            <Dot cx={57} cy={25} r={9.8} color={GREEN} />
            <Dot cx={40} cy={50} r={10} color={RED} />
            <Dot cx={23} cy={75} r={9.8} color={GREEN} />
            <Dot cx={57} cy={75} r={9.8} color={BLUE} />
          </>
        );
      case 6:
        return (
          <>
            <Dot cx={25} cy={22} r={9.6} color={GREEN} />
            <Dot cx={55} cy={22} r={9.6} color={GREEN} />
            <Dot cx={25} cy={52} r={9.6} color={RED} />
            <Dot cx={55} cy={52} r={9.6} color={RED} />
            <Dot cx={25} cy={77} r={9.6} color={RED} />
            <Dot cx={55} cy={77} r={9.6} color={RED} />
          </>
        );
      case 7:
        return (
          <>
            <Dot cx={22} cy={20} r={8.4} color={GREEN} />
            <Dot cx={40} cy={27} r={8.4} color={GREEN} />
            <Dot cx={58} cy={34} r={8.4} color={GREEN} />
            <Dot cx={25} cy={58} r={9} color={RED} />
            <Dot cx={55} cy={58} r={9} color={RED} />
            <Dot cx={25} cy={80} r={9} color={RED} />
            <Dot cx={55} cy={80} r={9} color={RED} />
          </>
        );
      case 8:
        return (
          <>
            {[20, 40, 60, 80].map((y) => (
              <React.Fragment key={y}>
                <Dot cx={26} cy={y} r={8.5} color={BLUE} />
                <Dot cx={54} cy={y} r={8.5} color={BLUE} />
              </React.Fragment>
            ))}
          </>
        );
      case 9:
      default:
        return (
          <>
            {[22, 50, 78].map((y, rowIdx) =>
              [19, 40, 61].map((x) => (
                <Dot
                  key={`${rowIdx}-${x}`}
                  cx={x}
                  cy={y}
                  r={8.4}
                  color={rowIdx === 0 ? GREEN : rowIdx === 1 ? RED : BLUE}
                />
              ))
            )}
          </>
        );
    }
  };

  return (
    <svg viewBox="0 0 80 100" className="mj-face-svg" aria-hidden="true">
      {renderDots()}
    </svg>
  );
};

/** Traditional 条子 (1-9 Bamboos) SVG face */
const TiaoFace: React.FC<{ num: number }> = ({ num }) => {
  const renderSticks = () => {
    switch (num) {
      case 1:
        // Iconic 一条 (Sparrow / Little Peacock)
        return (
          <g>
            {/* Tail feathers */}
            <ellipse cx={28} cy={70} rx={11} ry={5} transform="rotate(-35 28 70)" fill={GREEN} />
            <ellipse cx={36} cy={75} rx={11} ry={5} transform="rotate(-15 36 75)" fill={RED} />
            <ellipse cx={45} cy={77} rx={10} ry={4.8} transform="rotate(10 45 77)" fill={BLUE} />
            {/* Body */}
            <ellipse cx={42} cy={53} rx={15} ry={18} fill={GREEN} />
            {/* Wing */}
            <ellipse cx={45} cy={54} rx={10} ry={12} transform="rotate(-16 45 54)" fill={RED} />
            <ellipse cx={46} cy={55} rx={5.5} ry={7} transform="rotate(-16 46 55)" fill="#f8d264" />
            {/* Head & crest */}
            <circle cx={40} cy={29} r={10.5} fill={GREEN} />
            <path d="M35 20 Q40 12 46 19" fill="none" stroke={RED} strokeWidth={3} strokeLinecap="round" />
            {/* Beak & eye */}
            <polygon points="50,27 60,30 50,33" fill="#e59a24" />
            <circle cx={43} cy={27.5} r={2.4} fill="#fffdf8" />
            <circle cx={43.6} cy={27.5} r={1.2} fill={INK} />
            {/* Legs */}
            <path d="M37 70 L35 84 M46 70 L49 84" stroke="#b5711d" strokeWidth={2.6} strokeLinecap="round" />
          </g>
        );
      case 2:
        return (
          <>
            <BambooStick x={40} y={30} h={30} w={9.5} color={BLUE} />
            <BambooStick x={40} y={70} h={30} w={9.5} color={GREEN} />
          </>
        );
      case 3:
        return (
          <>
            <BambooStick x={40} y={29} h={28} w={9} color={BLUE} />
            <BambooStick x={25} y={69} h={28} w={9} color={GREEN} />
            <BambooStick x={55} y={69} h={28} w={9} color={GREEN} />
          </>
        );
      case 4:
        return (
          <>
            <BambooStick x={25} y={30} h={28} w={8.8} color={BLUE} />
            <BambooStick x={55} y={30} h={28} w={8.8} color={GREEN} />
            <BambooStick x={25} y={70} h={28} w={8.8} color={GREEN} />
            <BambooStick x={55} y={70} h={28} w={8.8} color={BLUE} />
          </>
        );
      case 5:
        return (
          <>
            <BambooStick x={22} y={28} h={26} w={8.2} color={GREEN} />
            <BambooStick x={58} y={28} h={26} w={8.2} color={BLUE} />
            <BambooStick x={40} y={50} h={26} w={8.2} color={RED} />
            <BambooStick x={22} y={72} h={26} w={8.2} color={BLUE} />
            <BambooStick x={58} y={72} h={26} w={8.2} color={GREEN} />
          </>
        );
      case 6:
        return (
          <>
            {[20, 40, 60].map((x) => (
              <React.Fragment key={x}>
                <BambooStick x={x} y={30} h={28} w={8} color={GREEN} />
                <BambooStick x={x} y={70} h={28} w={8} color={BLUE} />
              </React.Fragment>
            ))}
          </>
        );
      case 7:
        return (
          <>
            <BambooStick x={40} y={21} h={22} w={7.6} color={RED} />
            {[20, 40, 60].map((x) => (
              <React.Fragment key={x}>
                <BambooStick x={x} y={50} h={22} w={7.6} color={GREEN} />
                <BambooStick x={x} y={79} h={22} w={7.6} color={BLUE} />
              </React.Fragment>
            ))}
          </>
        );
      case 8:
        return (
          <>
            <BambooStick x={20} y={29} h={26} w={7.6} color={GREEN} />
            <BambooStick x={60} y={29} h={26} w={7.6} color={GREEN} />
            <BambooStick x={32} y={32} h={25} w={7.4} color={GREEN} rotate={-24} />
            <BambooStick x={48} y={32} h={25} w={7.4} color={GREEN} rotate={24} />
            <BambooStick x={20} y={71} h={26} w={7.6} color={BLUE} />
            <BambooStick x={60} y={71} h={26} w={7.6} color={BLUE} />
            <BambooStick x={32} y={68} h={25} w={7.4} color={BLUE} rotate={24} />
            <BambooStick x={48} y={68} h={25} w={7.4} color={BLUE} rotate={-24} />
          </>
        );
      case 9:
      default:
        return (
          <>
            {[21, 50, 79].map((y, rowIdx) =>
              [20, 40, 60].map((x, colIdx) => (
                <BambooStick
                  key={`${rowIdx}-${colIdx}`}
                  x={x}
                  y={y}
                  h={22}
                  w={7.4}
                  color={colIdx === 1 ? RED : rowIdx === 1 ? BLUE : GREEN}
                />
              ))
            )}
          </>
        );
    }
  };

  return (
    <svg viewBox="0 0 80 100" className="mj-face-svg" aria-hidden="true">
      {renderSticks()}
    </svg>
  );
};

export const MahjongTileFace: React.FC<{ kindKey: string }> = React.memo(({ kindKey }) => {
  const kind = TILE_KIND_MAP[kindKey];
  if (!kind) return null;

  // 筒子 (b1..b9)
  if (kindKey.startsWith('b')) {
    const num = Number(kindKey.slice(1));
    return <TongFace num={num} />;
  }

  // 条子 (t1..t9)
  if (kindKey.startsWith('t')) {
    const num = Number(kindKey.slice(1));
    return <TiaoFace num={num} />;
  }

  // 万子 (w1..w9): classic ink numeral above vermilion 萬
  if (kindKey.startsWith('w')) {
    return (
      <div className="mj-face-wan" aria-hidden="true">
        <span className="mj-wan-num">{kind.label}</span>
        <span className="mj-wan-unit">萬</span>
      </div>
    );
  }

  // 白板: authentic ornate blue Mahjong frame
  if (kindKey === 'h_bai') {
    return (
      <svg viewBox="0 0 80 100" className="mj-face-svg" aria-hidden="true">
        <rect
          x={14}
          y={15}
          width={52}
          height={70}
          rx={7}
          fill="none"
          stroke={BLUE}
          strokeWidth={4.5}
        />
        <rect
          x={21}
          y={22}
          width={38}
          height={56}
          rx={4}
          fill="none"
          stroke={BLUE}
          strokeWidth={1.6}
          strokeDasharray="4 3"
        />
      </svg>
    );
  }

  // 中 / 發 / 東 南 西 北
  return (
    <div className="mj-face-honor" style={{ color: kind.color }} aria-hidden="true">
      <span className="mj-honor-char">{kind.label}</span>
    </div>
  );
});
MahjongTileFace.displayName = 'MahjongTileFace';
