import { Loader2 } from 'lucide-react';
import { ScoreHistoryEntry } from '../types/cpns';

interface ScoreProgressChartProps {
  history: ScoreHistoryEntry[];
  isClearing?: boolean;
  onClearHistory: () => void;
}

export function ScoreProgressChart({
  history,
  isClearing = false,
  onClearHistory,
}: ScoreProgressChartProps) {
  const width = 760;
  const height = 250;
  const padLeft = 52;
  const padRight = 48;
  const padTop = 24;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const recent = history.slice(-10);

  const buildPath = (extractor: (item: ScoreHistoryEntry) => number | null) => {
    const points: Array<{ x: number; y: number; val: number; label: string }> = [];
    recent.forEach((entry, idx) => {
      const val = extractor(entry);
      if (val !== null) {
        const x =
          recent.length === 1
            ? padLeft + plotW / 2
            : padLeft + (idx / (recent.length - 1)) * plotW;
        const y = padTop + plotH - (Math.max(0, Math.min(100, val)) / 100) * plotH;
        points.push({ x, y, val, label: entry.label });
      }
    });

    if (points.length === 0) return { d: '', points };
    const d = points
      .map((pt, i) => `${i === 0 ? 'M' : 'L'} ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`)
      .join(' ');
    return { d, points };
  };

  const tiuSeries = buildPath((e) => e.tiuPercent);
  const twkSeries = buildPath((e) => e.twkPercent);
  const tkpSeries = buildPath((e) => e.tkpPercent);

  const yTicks = [0, 25, 50, 75, 100];

  return (
    <section
      id="perkembangan-skor"
      className="rounded-xl border border-[#e2dfd7] bg-[#fbfaf7] p-6 dark:border-[#26322d] dark:bg-[#171f1c]"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#e8e5dd] pb-4 dark:border-[#24302b]">
        <div>
          <h2 className="font-display text-xl font-bold text-[#18221e] dark:text-[#edf2ef]">
            Perkembangan Skor per Kategori
          </h2>
          <p className="mt-1 text-sm text-[#5c6660] dark:text-[#9aa8a2]">
            Persentase capaian skor TIU, TWK, dan TKP dari sesi latihan yang telah diselesaikan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[#4a5550] dark:text-[#b4c2bc]">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-4 rounded-xs bg-[#1d5b4c] dark:bg-[#34d399]" aria-hidden="true" />
            TIU
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-4 rounded-xs bg-[#b45309] dark:bg-[#fbbf24]" aria-hidden="true" />
            TWK
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-4 rounded-xs bg-[#1d4ed8] dark:bg-[#60a5fa]" aria-hidden="true" />
            TKP
          </span>
          {recent.length > 0 && (
            <button
              type="button"
              disabled={isClearing}
              onClick={onClearHistory}
              className="ml-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[#991b1b] hover:underline disabled:opacity-60 dark:text-[#f87171] cursor-pointer"
            >
              {isClearing && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />}
              <span>{isClearing ? 'Menghapus...' : 'Reset Grafik'}</span>
            </button>
          )}
        </div>
      </div>

      {recent.length === 0 ? (
        <div className="mt-6 flex flex-col items-center justify-center rounded-lg border border-dashed border-[#d6d2c7] bg-[#f6f4ef] px-4 py-10 text-center dark:border-[#2c3a34] dark:bg-[#121816]">
          <p className="text-sm font-medium text-[#4a5550] dark:text-[#a8b5af]">
            Belum ada riwayat sesi latihan.
          </p>
          <p className="mt-1 text-xs text-[#6e7772] dark:text-[#86948e]">
            Selesaikan satu paket latihan subtes atau Try Out SKD untuk memantau grafik progres skor Anda di sini.
          </p>
        </div>
      ) : (
        <div className="mt-5 w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            role="img"
            aria-label="Grafik perkembangan persentase skor TIU, TWK, dan TKP"
            className="h-auto w-full min-w-[480px]"
          >
            {/* Horizontal Grid Lines */}
            {yTicks.map((tick) => {
              const y = padTop + plotH - (tick / 100) * plotH;
              return (
                <g key={tick}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    className="stroke-[#e2dfd7] dark:stroke-[#26322d]"
                    strokeDasharray={tick === 0 ? undefined : '4 4'}
                    strokeWidth="1"
                  />
                  <text
                    x={padLeft - 8}
                    y={y + 4}
                    textAnchor="end"
                    className="fill-[#6e7772] font-mono text-[11px] tabular-nums dark:fill-[#8f9d97]"
                  >
                    {tick}%
                  </text>
                </g>
              );
            })}

            {/* X-Axis Session Labels */}
            {recent.map((entry, idx) => {
              const x =
                recent.length === 1
                  ? padLeft + plotW / 2
                  : padLeft + (idx / (recent.length - 1)) * plotW;
              return (
                <text
                  key={entry.id}
                  x={x}
                  y={height - 10}
                  textAnchor="middle"
                  className="fill-[#5c6660] font-mono text-[11px] dark:fill-[#9aa8a2]"
                >
                  #{idx + 1} · {entry.mode}
                </text>
              );
            })}

            {/* Series Lines */}
            {tiuSeries.d && (
              <path
                d={tiuSeries.d}
                fill="none"
                className="stroke-[#1d5b4c] dark:stroke-[#34d399]"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {twkSeries.d && (
              <path
                d={twkSeries.d}
                fill="none"
                className="stroke-[#b45309] dark:stroke-[#fbbf24]"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {tkpSeries.d && (
              <path
                d={tkpSeries.d}
                fill="none"
                className="stroke-[#1d4ed8] dark:stroke-[#60a5fa]"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Data Points */}
            {tiuSeries.points.map((pt, i) => (
              <g key={`tiu-${i}`}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r="4.5"
                  className="fill-[#1d5b4c] stroke-[#fbfaf7] dark:fill-[#34d399] dark:stroke-[#171f1c]"
                  strokeWidth="2"
                />
                <title>{`TIU: ${pt.val}% (${pt.label})`}</title>
              </g>
            ))}
            {twkSeries.points.map((pt, i) => (
              <g key={`twk-${i}`}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r="4.5"
                  className="fill-[#b45309] stroke-[#fbfaf7] dark:fill-[#fbbf24] dark:stroke-[#171f1c]"
                  strokeWidth="2"
                />
                <title>{`TWK: ${pt.val}% (${pt.label})`}</title>
              </g>
            ))}
            {tkpSeries.points.map((pt, i) => (
              <g key={`tkp-${i}`}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r="4.5"
                  className="fill-[#1d4ed8] stroke-[#fbfaf7] dark:fill-[#60a5fa] dark:stroke-[#171f1c]"
                  strokeWidth="2"
                />
                <title>{`TKP: ${pt.val}% (${pt.label})`}</title>
              </g>
            ))}
          </svg>
        </div>
      )}
    </section>
  );
}
