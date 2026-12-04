import React from 'react';

export interface SparklineProps {
  data: number[];
  min?: number;
  max?: number;
  /** Optional horizontal reference line (e.g. the 16.6ms frame budget). */
  target?: number;
  stroke?: string;
  targetStroke?: string;
  /** viewBox height; the SVG stretches to its container width. */
  height?: number;
  className?: string;
  title?: string;
}

const VB_W = 228;

/**
 * Frame-time style polyline. Uses a fixed viewBox with
 * preserveAspectRatio="none" so it scales fluidly with its panel.
 */
export const Sparkline: React.FC<SparklineProps> = ({
  data,
  min = 4,
  max = 45,
  target,
  stroke = '#00F0FF',
  targetStroke = 'rgba(0, 240, 255, 0.25)',
  height = 38,
  className,
  title,
}) => {
  const samples = data.length > 0 ? data : [(min + max) / 2];
  const clamped = samples.map((v) => Math.min(max, Math.max(min, v)));
  const y = (v: number) => height - ((v - min) / (max - min)) * (height - 6) - 3;
  const points = clamped
    .map(
      (v, i) =>
        ((i / Math.max(1, clamped.length - 1)) * VB_W).toFixed(1) + ',' + y(v).toFixed(1)
    )
    .join(' ');

  return (
    <svg
      viewBox={'0 0 ' + VB_W + ' ' + height}
      preserveAspectRatio="none"
      className={className}
      role="img"
      aria-label={title}
    >
      {target !== undefined && (
        <line
          x1={0}
          x2={VB_W}
          y1={y(target)}
          y2={y(target)}
          stroke={targetStroke}
          strokeDasharray="3 3"
          strokeWidth="1"
          vectorEffect="non-scaling-stroke"
        />
      )}
      <polyline
        fill="none"
        stroke={stroke}
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
};
