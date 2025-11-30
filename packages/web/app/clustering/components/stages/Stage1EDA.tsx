"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Loader2 } from "lucide-react";
import { CorrelationHeatmap } from "../charts/CorrelationHeatmap";
import { DynamicChartBuilder } from "../charts/DynamicChartBuilder";

interface Stage1EDAProps {
  onComplete: () => void;
}

export function Stage1EDA({ onComplete }: Stage1EDAProps) {
  const {
    data: datasetInfo,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["dataset-info"],
    queryFn: api.getDatasetInfo,
  });

  const { data: summaryStats } = useQuery({
    queryKey: ["summary-statistics"],
    queryFn: api.getSummaryStatistics,
    enabled: !!datasetInfo,
  });

  const { data: missingValues } = useQuery({
    queryKey: ["missing-values"],
    queryFn: api.getMissingValues,
    enabled: !!datasetInfo,
  });

  const { data: correlationMatrix } = useQuery({
    queryKey: ["correlation-matrix"],
    queryFn: api.getCorrelationMatrix,
    enabled: !!datasetInfo,
  });

  if (isLoading) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center p-12">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <span className="ml-3 text-lg">Loading dataset information...</span>
        </CardContent>
      </Card>
    );
  }

  if (error) {
    return (
      <Card>
        <CardContent className="p-12">
          <div className="text-center">
            <h3 className="text-lg font-semibold text-destructive mb-2">
              Failed to load dataset
            </h3>
            <p className="text-sm text-muted-foreground mb-4">
              {error instanceof Error ? error.message : "Unknown error"}
            </p>
            <p className="text-xs text-muted-foreground">
              Make sure the backend API is running at{" "}
              {process.env.NEXT_PUBLIC_API_URL}
            </p>
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Dataset Overview</CardTitle>
          <CardDescription>
            Basic information about the Sauto.cz car listings dataset
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-1">
              <p className="text-sm font-medium text-muted-foreground">
                Total Records
              </p>
              <p className="text-3xl font-bold">{datasetInfo?.total_records}</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-muted-foreground">
                Total Columns
              </p>
              <p className="text-3xl font-bold">{datasetInfo?.total_columns}</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm font-medium text-muted-foreground">
                Memory Usage
              </p>
              <p className="text-3xl font-bold">{datasetInfo?.memory_usage}</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Column Information</CardTitle>
          <CardDescription>
            Data types and columns in the dataset
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            {datasetInfo?.columns.map((column) => (
              <div
                key={column}
                className="flex justify-between items-center py-2 border-b last:border-0"
              >
                <span className="font-medium">{column}</span>
                <span className="text-sm text-muted-foreground font-mono">
                  {datasetInfo.dtypes[column]}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {summaryStats && (
        <Card>
          <CardHeader>
            <CardTitle>Summary Statistics</CardTitle>
            <CardDescription>
              Statistical summary of numeric columns
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b">
                    <th className="text-left p-2 font-medium">Metric</th>
                    {Object.keys(summaryStats).map((col) => (
                      <th key={col} className="text-right p-2 font-medium">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {["count", "mean", "std", "min", "25%", "50%", "75%", "max"].map(
                    (stat) => (
                      <tr key={stat} className="border-b">
                        <td className="p-2 font-medium text-muted-foreground">
                          {stat}
                        </td>
                        {Object.keys(summaryStats).map((col) => (
                          <td key={col} className="text-right p-2 font-mono text-xs">
                            {summaryStats[col][stat as keyof typeof summaryStats[typeof col]] !== null
                              ? typeof summaryStats[col][stat as keyof typeof summaryStats[typeof col]] === "number"
                                ? (summaryStats[col][stat as keyof typeof summaryStats[typeof col]] as number).toLocaleString(undefined, {
                                    maximumFractionDigits: 2,
                                  })
                                : summaryStats[col][stat as keyof typeof summaryStats[typeof col]]
                              : "-"}
                          </td>
                        ))}
                      </tr>
                    )
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {missingValues && (
        <Card>
          <CardHeader>
            <CardTitle>Missing Values Analysis</CardTitle>
            <CardDescription>
              Overview of missing data in the dataset
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {Object.entries(missingValues.counts)
                .filter(([_, count]) => count > 0)
                .map(([column, count]) => (
                  <div
                    key={column}
                    className="flex justify-between items-center py-2 border-b last:border-0"
                  >
                    <span className="font-medium">{column}</span>
                    <div className="flex items-center gap-4">
                      <span className="text-sm text-muted-foreground">
                        {count} missing
                      </span>
                      <span className="text-sm font-mono text-destructive">
                        {missingValues.percentages[column].toFixed(2)}%
                      </span>
                    </div>
                  </div>
                ))}
              {Object.values(missingValues.counts).every((c) => c === 0) && (
                <p className="text-center text-muted-foreground py-4">
                  No missing values detected in the dataset
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Correlation Matrix Heatmap */}
      {correlationMatrix && (
        <CorrelationHeatmap data={correlationMatrix} />
      )}

      {/* Dynamic Chart Builder */}
      {datasetInfo && (
        <DynamicChartBuilder
          numericColumns={["price", "year", "mileage", "engine_volume", "power"]}
          categoricalColumns={[
            "brand",
            "model",
            "fuel_type",
            "transmission",
            "body_type",
            "color",
            "fuel_detail",
            "gearbox",
          ]}
        />
      )}

      <div className="flex justify-end">
        <Button onClick={onComplete} size="lg">
          Continue to Preprocessing →
        </Button>
      </div>
    </div>
  );
}
