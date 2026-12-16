"use client";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import { colorsFor, chromeFor } from "@/lib/chart-colors";
import { useTheme } from "@/lib/use-theme";

function useChartChrome() {
  const { theme } = useTheme();
  const chrome = chromeFor(theme);
  return {
    colors: colorsFor(theme),
    chrome,
    axisTick: { fill: chrome.mutedText, fontSize: 12 },
    tooltipStyle: {
      background: chrome.tooltipBg,
      border: `1px solid ${chrome.tooltipBorder}`,
      borderRadius: 8,
      fontSize: 12,
      color: chrome.primaryText,
    },
  };
}

/**
 * Multi-series trend line by period. Gaps (null) are left as breaks rather
 * than interpolated, so a quarter with no data never shows a made-up value.
 */
export function TrendLineChart({
  data,
  series,
  suffix = "",
  digits = 1,
  height = 280,
}: {
  data: Record<string, string | number | null>[];
  series: { key: string; label: string }[];
  suffix?: string;
  digits?: number;
  height?: number;
}) {
  const { colors, chrome, axisTick, tooltipStyle } = useChartChrome();
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ left: 0, right: 12, top: 8 }}>
        <CartesianGrid stroke={chrome.grid} vertical={false} />
        <XAxis dataKey="label" tick={axisTick} axisLine={{ stroke: chrome.axis }} />
        <YAxis
          tick={axisTick}
          axisLine={{ stroke: chrome.axis }}
          tickFormatter={(v) => `${Number(v).toFixed(digits)}${suffix}`}
          domain={["auto", "auto"]}
          width={56}
        />
        <Tooltip
          contentStyle={tooltipStyle}
          formatter={(v, name) => [v == null ? "—" : `${Number(v).toFixed(digits)}${suffix}`, name]}
        />
        <Legend wrapperStyle={{ fontSize: 12, color: chrome.mutedText }} />
        {series.map((s, i) => (
          <Line
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.label}
            stroke={colors[i % colors.length]}
            strokeWidth={2}
            dot={{ r: 3 }}
            connectNulls={false}
            isAnimationActive={false}
          />
        ))}
      </LineChart>
    </ResponsiveContainer>
  );
}

export function CountBarChart({
  data,
  dataKey = "count",
  label = "Count",
  height = 220,
}: {
  data: Record<string, string | number | null>[];
  dataKey?: string;
  label?: string;
  height?: number;
}) {
  const { colors, chrome, axisTick, tooltipStyle } = useChartChrome();
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ left: 0, right: 8 }}>
        <CartesianGrid stroke={chrome.grid} vertical={false} />
        <XAxis dataKey="label" tick={axisTick} axisLine={{ stroke: chrome.axis }} />
        <YAxis allowDecimals={false} tick={axisTick} axisLine={{ stroke: chrome.axis }} width={40} />
        <Tooltip cursor={{ fill: "rgba(128,128,128,0.08)" }} contentStyle={tooltipStyle} />
        <Bar dataKey={dataKey} name={label} fill={colors[0]} radius={[4, 4, 0, 0]} maxBarSize={28} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  );
}

export function MacroSparkline({
  points,
  digits = 2,
}: {
  points: { date: string; value: number }[];
  digits?: number;
}) {
  const { colors, chrome, tooltipStyle } = useChartChrome();
  return (
    <ResponsiveContainer width="100%" height={64}>
      <LineChart data={points} margin={{ left: 0, right: 0, top: 4, bottom: 4 }}>
        <YAxis hide domain={["auto", "auto"]} />
        <XAxis dataKey="date" hide />
        <Tooltip
          contentStyle={tooltipStyle}
          labelStyle={{ color: chrome.mutedText }}
          formatter={(v) => [Number(v).toFixed(digits), ""]}
        />
        <Line type="monotone" dataKey="value" stroke={colors[0]} strokeWidth={1.75} dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  );
}
