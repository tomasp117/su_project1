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

interface BoxPlotChartProps {
  column: string;
}

export function BoxPlotChart({ column }: BoxPlotChartProps) {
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

  if (error || !data || data.type !== "numeric") {
    return (
      <div className="flex items-center justify-center h-[300px] text-sm text-muted-foreground">
        Failed to load box plot data
      </div>
    );
  }

  // Calculate quartiles from the data
  const calculateQuartiles = (values: number[]) => {
    const sorted = [...values].sort((a, b) => a - b);
    const q1Index = Math.floor(sorted.length * 0.25);
    const q3Index = Math.floor(sorted.length * 0.75);
    const medianIndex = Math.floor(sorted.length * 0.5);

    return {
      q1: sorted[q1Index],
      median: sorted[medianIndex],
      q3: sorted[q3Index],
    };
  };

  // Handle click on box plot (including box parts and outliers)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleClick = (event: any) => {
    console.log("BoxPlot onClick triggered!", event);
    if (event?.points && event.points.length > 0) {
      const point = event.points[0];
      console.log("BoxPlot point:", point);

      // Calculate quartiles from the data
      const quartiles = calculateQuartiles(data.values || []);

      // Check if clicking on the box itself (not an outlier)
      if (point.hoverOnBox) {
        // Show IQR range
        setModalFilters({
          column: column,
          min_value: quartiles.q1,
          max_value: quartiles.q3,
        });
        setModalTitle(
          `${column}: Q1-Q3 (${quartiles.q1.toFixed(0)} - ${quartiles.q3.toFixed(0)}, median: ${quartiles.median.toFixed(0)})`
        );
        setModalOpen(true);
      }
      // Otherwise it's an outlier point
      else if (point.y !== undefined && typeof point.y === 'number') {
        setModalFilters({
          column: column,
          values: point.y,
        });
        setModalTitle(`${column}: ${point.y}`);
        setModalOpen(true);
      }
    }
  };

  // Use raw values for automatic outlier detection
  // Key forces complete remount when column changes to ensure onClick works
  return (
    <>
      <Plot
        key={`${column}-${data?.values?.length || 0}`}
        revision={data?.values?.length || 0}
        data={[
          {
            y: data.values || [],
            type: "box",
            name: column,
            marker: {
              color: "hsl(var(--primary))",
              outliercolor: "rgba(219, 64, 82, 0.6)",
              line: {
                outliercolor: "rgba(219, 64, 82, 1.0)",
                outlierwidth: 2,
              },
            },
            boxmean: true, // Show mean line only (no standard deviation)
            boxpoints: "suspectedoutliers", // Automatic outlier detection
            hoveron: "boxes+points", // Enable hover and click on points
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
          } as any,
        ]}
        layout={{
          autosize: true,
          height: 300,
          margin: { l: 50, r: 20, t: 20, b: 50 },
          yaxis: {
            title: {
              text: column,
            },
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
