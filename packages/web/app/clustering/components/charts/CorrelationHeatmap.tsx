"use client";

import dynamic from "next/dynamic";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { CorrelationMatrix } from "@/lib/types";
import { Loader2 } from "lucide-react";

// Import Plotly dynamically (client-side only)
const Plot = dynamic(() => import("react-plotly.js"), {
  ssr: false,
  loading: () => (
    <div className="flex items-center justify-center h-[600px]">
      <Loader2 className="h-8 w-8 animate-spin text-primary" />
    </div>
  ),
});

interface CorrelationHeatmapProps {
  data: CorrelationMatrix;
}

export function CorrelationHeatmap({ data }: CorrelationHeatmapProps) {
  const { columns, data: matrix } = data;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Correlation Matrix</CardTitle>
        <CardDescription>
          Pearson correlation coefficients between numeric features
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Plot
          data={[
            {
              z: matrix,
              x: columns,
              y: columns,
              type: "heatmap",
              colorscale: "RdBu",
              reversescale: true,
              zmin: -1,
              zmax: 1,
              texttemplate: "%{z:.2f}",
              textfont: { size: 10 },
              hovertemplate:
                "%{y} vs %{x}<br>Correlation: %{z:.3f}<extra></extra>",
            },
          ]}
          layout={{
            autosize: true,
            height: 600,
            xaxis: {
              side: "bottom",
              tickangle: -45,
            },
            yaxis: {
              autorange: "reversed",
            },
            margin: { l: 100, r: 20, t: 20, b: 100 },
          }}
          config={{
            responsive: true,
            displayModeBar: true,
            displaylogo: false,
          }}
          style={{ width: "100%" }}
          useResizeHandler
        />
      </CardContent>
    </Card>
  );
}
