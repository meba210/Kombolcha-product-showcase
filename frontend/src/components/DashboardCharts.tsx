export interface ChartDatum {
  label: string;
  value: number;
  color: string;
}

interface ChartProps {
  data: ChartDatum[];
  formatValue?: (value: number) => string;
  emptyMessage: string;
}

interface DonutChartProps extends ChartProps {
  totalCaption: string;
  totalValue: string;
}

interface LineChartProps {
  data: ChartDatum[];
  accentColor?: string;
  orderLabel: (value: number) => string;
  averageLabel: (value: number) => string;
  language?: string;
}

export function MonthlyBarChart({
  data,
  orderLabel,
  averageLabel,
  language,
  accentColor = '#0891b2',
}: LineChartProps) {
  const width = 720;
  const height = 280;
  const left = 44;
  const right = 18;
  const top = 28;
  const bottom = 42;
  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;
  const chartData = data.length > 0
    ? data
    : Array.from({ length: 12 }, (_, index) => {
      const date = new Date();
      date.setUTCDate(1);
      date.setUTCHours(0, 0, 0, 0);
      date.setUTCMonth(date.getUTCMonth() - 11 + index);
      return { label: date.toISOString().slice(0, 7), value: 0, color: accentColor };
    });
  const average = chartData.reduce((sum, item) => sum + item.value, 0) / chartData.length;
  const maxValue = Math.max(...chartData.map((item) => item.value));
  const axisMax = Math.max(4, Math.ceil(maxValue / 4) * 4);
  const tickStep = axisMax / 4;
  const slotWidth = chartWidth / chartData.length;
  const barWidth = Math.min(38, slotWidth * 0.58);
  const gradientId = `monthly-bars-${accentColor.replace('#', '')}`;

  return (
    <div
      role="img"
      title={averageLabel(average)}
      aria-label={`${averageLabel(average)}. ${chartData.map((item) => `${item.label}: ${orderLabel(item.value)}`).join(', ')}`}
    >
      <svg className="h-64 w-full overflow-visible" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        <defs>
          <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={accentColor} />
            <stop offset="100%" stopColor={accentColor} stopOpacity="0.55" />
          </linearGradient>
        </defs>
        {Array.from({ length: 5 }, (_, index) => {
          const value = axisMax - index * tickStep;
          const y = top + index * (chartHeight / 4);
          return (
            <g key={value}>
              <line x1={left} x2={width - right} y1={y} y2={y} stroke="#e2e8f0" strokeDasharray="4 6" />
              <text x={left - 10} y={y + 4} textAnchor="end" className="fill-slate-400" fontSize="11">
                {value}
              </text>
            </g>
          );
        })}
        {chartData.map((item, index) => {
          const barHeight = (item.value / axisMax) * chartHeight;
          const x = left + index * slotWidth + (slotWidth - barWidth) / 2;
          const y = top + chartHeight - barHeight;
          return (
            <g key={item.label}>
              <rect
                x={x}
                y={item.value === 0 ? top + chartHeight - 2 : y}
                width={barWidth}
                height={item.value === 0 ? 2 : barHeight}
                rx="5"
                fill={`url(#${gradientId})`}
              />
              <title>{`${item.label}: ${orderLabel(item.value)}`}</title>
              <text
                x={left + index * slotWidth + slotWidth / 2}
                y={height - 12}
                textAnchor="middle"
                className="fill-slate-500"
                fontSize="11"
              >
                {new Date(`${item.label}-01T00:00:00Z`).toLocaleDateString(language, {
                  timeZone: 'UTC',
                  month: 'short',
                })}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

export function LineChart({
  data,
  orderLabel,
  averageLabel,
  language,
  accentColor = '#4f46e5',
}: LineChartProps) {
  const width = 720;
  const height = 280;
  const left = 44;
  const right = 18;
  const top = 28;
  const bottom = 42;
  const chartWidth = width - left - right;
  const chartHeight = height - top - bottom;
  const chartData = data.length > 0
    ? data
    : Array.from({ length: 12 }, (_, index) => {
      const date = new Date();
      date.setUTCDate(1);
      date.setUTCHours(0, 0, 0, 0);
      date.setUTCMonth(date.getUTCMonth() - 11 + index);
      return { label: date.toISOString().slice(0, 7), value: 0, color: accentColor };
    });
  const average = chartData.reduce((sum, item) => sum + item.value, 0) / chartData.length;
  const maxValue = Math.max(...chartData.map((item) => item.value));
  const axisMax = Math.max(4, Math.ceil(maxValue / 4) * 4);
  const points = chartData.map((item, index) => ({
    ...item,
    x: left + (chartData.length === 1 ? chartWidth / 2 : (index / (chartData.length - 1)) * chartWidth),
    y: top + chartHeight - (item.value / axisMax) * chartHeight,
  }));
  const linePath = points.map((point, index) =>
    `${index === 0 ? 'M' : 'L'} ${point.x} ${point.y}`,
  ).join(' ');
  const areaPath = `${linePath} L ${points[points.length - 1].x} ${top + chartHeight} L ${points[0].x} ${top + chartHeight} Z`;
  const tickStep = axisMax / 4;
  const gradientId = `order-trend-fill-${accentColor.replace('#', '')}`;

  return (
    <div
      role="img"
      title={averageLabel(average)}
      aria-label={`${averageLabel(average)}. ${chartData.map((item) => `${item.label}: ${orderLabel(item.value)}`).join(', ')}`}
    >
      <svg className="h-64 w-full overflow-visible" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
        <defs>
          <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={accentColor} stopOpacity="0.22" />
            <stop offset="100%" stopColor={accentColor} stopOpacity="0.015" />
          </linearGradient>
        </defs>
        {Array.from({ length: 5 }, (_, index) => {
          const value = axisMax - index * tickStep;
          const y = top + index * (chartHeight / 4);
          return (
            <g key={value}>
              <line x1={left} x2={width - right} y1={y} y2={y} stroke="#e2e8f0" strokeDasharray="4 6" />
              <text x={left - 10} y={y + 4} textAnchor="end" className="fill-slate-400" fontSize="11">
                {value}
              </text>
            </g>
          );
        })}
        <path d={areaPath} fill={`url(#${gradientId})`} />
        <path d={linePath} fill="none" stroke={accentColor} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        {points.map((point, index) => (
          <g key={point.label}>
            <circle cx={point.x} cy={point.y} r="9" fill={accentColor} opacity="0.12" />
            <circle cx={point.x} cy={point.y} r="4.5" fill={accentColor} stroke="white" strokeWidth="2" />
            <title>{`${point.label}: ${orderLabel(point.value)}`}</title>
            <text
              x={point.x}
              y={height - 12}
              textAnchor="middle"
              className="fill-slate-500"
              fontSize="11"
            >
              {new Date(`${point.label}-01T00:00:00Z`).toLocaleDateString(language, {
                timeZone: 'UTC',
                month: 'short',
              })}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
}

export function HorizontalBarChart({ data, formatValue = (value) => value.toLocaleString(), emptyMessage }: ChartProps) {
  const maxValue = Math.max(...data.map((item) => item.value), 0);

  if (maxValue === 0) {
    return <p className="py-8 text-center text-sm text-slate-400">{emptyMessage}</p>;
  }

  return (
    <div className="space-y-5" role="list">
      {data.map((item, index) => (
        <div key={`${item.label}-${index}`} role="listitem">
          <div className="mb-2 flex items-center justify-between gap-4 text-sm">
            <span className="truncate text-slate-600">{item.label}</span>
            <span className="shrink-0 font-semibold text-slate-800">{formatValue(item.value)}</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${(item.value / maxValue) * 100}%`,
                background: `linear-gradient(90deg, ${item.color}, ${item.color}bb)`,
              }}
            />
          </div>
        </div>
      ))}
    </div>
  );
}

export function DonutChart({
  data,
  formatValue = (value) => value.toLocaleString(),
  emptyMessage,
  totalCaption,
  totalValue,
}: DonutChartProps) {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div className="flex flex-col items-center gap-6 sm:flex-row sm:justify-center">
      <div className="relative h-40 w-40 shrink-0" role="img" aria-label={`${totalCaption}: ${totalValue}`}>
        <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100" aria-hidden="true">
          <circle cx="50" cy="50" r={radius} fill="none" stroke="#e2e8f0" strokeWidth="12" />
          {total > 0 && data.map((item, index) => {
            const length = (item.value / total) * circumference;
            const segment = (
              <circle
                key={`${item.label}-${index}`}
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke={item.color}
                strokeWidth="12"
                strokeLinecap="round"
                strokeDasharray={`${length} ${circumference - length}`}
                strokeDashoffset={-offset}
              />
            );
            offset += length;
            return segment;
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center px-3 text-center">
          <span className="max-w-full truncate text-lg font-bold text-slate-900">{totalValue}</span>
          <span className="text-xs text-slate-500">{totalCaption}</span>
        </div>
      </div>
      <div className="w-full space-y-3 sm:max-w-xs">
        {total === 0 ? (
          <p className="text-center text-sm text-slate-400">{emptyMessage}</p>
        ) : data.map((item, index) => (
          <div key={`${item.label}-${index}`} className="flex items-center justify-between gap-3 text-sm">
            <div className="flex min-w-0 items-center gap-2">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
              <span className="truncate text-slate-600">{item.label}</span>
            </div>
            <span className="shrink-0 font-medium text-slate-800">{formatValue(item.value)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
