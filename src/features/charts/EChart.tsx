import { BarChart, HeatmapChart } from 'echarts/charts';
import { GridComponent, TooltipComponent, VisualMapComponent } from 'echarts/components';
import { init, use as register, type EChartsCoreOption } from 'echarts/core';
import { CanvasRenderer } from 'echarts/renderers';
import { useEffect, useRef } from 'react';

register([
  BarChart,
  HeatmapChart,
  GridComponent,
  TooltipComponent,
  VisualMapComponent,
  CanvasRenderer,
]);

export function EChart({ option, label }: { option: EChartsCoreOption; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
    const chart = init(ref.current, dark ? 'dark' : undefined);
    // richText keeps cell values from the file from being read as HTML.
    chart.setOption({
      ...option,
      backgroundColor: 'transparent',
      tooltip: { renderMode: 'richText' },
    });
    // Also fires when a collapsed section is opened again.
    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(ref.current!);
    return () => {
      observer.disconnect();
      chart.dispose();
    };
  }, [option]);
  return <div ref={ref} role="img" aria-label={label} className="h-80 w-full" />;
}

export const bars = (title: string, labels: string[], values: number[]) => ({
  grid: { containLabel: true, left: 10, right: 10, bottom: 10, top: 30 },
  xAxis: {
    type: 'category',
    data: labels,
    axisLabel: { width: 100, overflow: 'truncate', rotate: 40 },
  },
  yAxis: { type: 'value', name: title },
  series: [{ type: 'bar', data: values }],
});
