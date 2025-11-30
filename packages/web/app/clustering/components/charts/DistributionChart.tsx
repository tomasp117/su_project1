"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";
import { DataTableModal } from "../DataTableModal";
import type { FilterCarsRequest } from "@/lib/types";

const Plot = dynamic(() => import("react-plotly.js"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-[300px]">
      <Loader2 className="h-6 w-6 animate-spin" />
    </div>
  ),
});

interface DistributionChartProps {
  column: string;
}

export function DistributionChart({ column }: DistributionChartProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [modalFilters, setModalFilters] = useState<FilterCarsRequest>({});
  const [modalTitle, setModalTitle] = useState("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["distribution", column],
    queryFn: () => api.getDistribution(column, 30),
    enabled: !!column,
  });

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-[300px]">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex items-center justify-center h-[300px] text-sm text-muted-foreground">
        Failed to load distribution data
      </div>
    );
  }

  // Handle click on histogram bars
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleClick = (event: any) => {
    if (event?.points && event.points.length > 0) {
      const point = event.points[0];
      const clickedValue = point.x;
      console.log("Clicked value:", clickedValue);

      if (data.type === "numeric") {
        const binIndex = point.pointIndex;
        const bins = data.bins || [];
        const binStart = bins[binIndex];
        const binEnd = bins[binIndex + 1] || binStart + (bins[1] - bins[0]);

        // Check if this is a discrete numeric column (like year)
        // If bin width is small (≤ 1.5) and values are integers, treat as discrete
        const binWidth = binEnd - binStart;
        const isDiscrete = binWidth <= 1.5 && Number.isInteger(binStart);

        if (isDiscrete) {
          // For discrete columns like year, match exact value
          setModalFilters({
            column: column,
            values: Math.round(binStart),
          });
          setModalTitle(`${column}: ${Math.round(binStart)}`);
        } else {
          // For continuous columns, use range
          setModalFilters({
            column: column,
            min_value: binStart,
            max_value: binEnd,
          });
          setModalTitle(
            `${column}: ${binStart.toFixed(0)} - ${binEnd.toFixed(0)}`
          );
        }
      } else {
        // For categorical, match the exact category
        setModalFilters({
          column: column,
          values: String(clickedValue),
        });
        setModalTitle(`${column}: ${clickedValue}`);
      }

      setModalOpen(true);
    }
  };

  // Prepare data for Plotly
  const plotData = (() => {
    if (data.type === "numeric") {
      // We have n+1 bin edges, use the first n as x values (bin left edges)
      const bins = data.bins || [];
      return bins.slice(0, -1); // Remove the last edge for x-axis
    }
    return data.categories;
  })();

  // Key forces complete remount when column changes to ensure onClick works
  return (
    <>
      <Plot
        key={`${column}-${data?.counts?.length || 0}`}
        revision={data?.counts?.length || 0}
        data={[
          {
            x: plotData,
            y: data.counts,
            type: "bar",
            marker: {
              color: "hsl(var(--primary))",
              opacity: 0.7,
            },
            name: column,
          },
        ]}
        layout={{
          autosize: true,
          height: 300,
          margin: { l: 50, r: 20, t: 20, b: 50 },
          xaxis: {
            title: { text: column },
          },
          yaxis: {
            title: { text: "Count" },
          },
          showlegend: false,
        }}
        config={{
          responsive: true,
          displayModeBar: true,
          modeBarButtonsToRemove: ['lasso2d', 'select2d'],
          displaylogo: false,
        }}
        style={{ width: "100%" }}
        useResizeHandler
        onClick={handleClick}
      />

      <DataTableModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        filters={modalFilters}
        title={modalTitle}
      />
    </>
  );
}
