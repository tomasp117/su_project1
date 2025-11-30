"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, X } from "lucide-react";
import { DistributionChart } from "./DistributionChart";
import { BoxPlotChart } from "./BoxPlotChart";
import { CategoryBarChart } from "./CategoryBarChart";

type ChartType = "histogram" | "boxplot" | "bar";

interface ChartConfig {
  id: string;
  type: ChartType;
  column: string;
}

interface DynamicChartBuilderProps {
  numericColumns: string[];
  categoricalColumns: string[];
}

export function DynamicChartBuilder({
  numericColumns,
  categoricalColumns,
}: DynamicChartBuilderProps) {
  const [charts, setCharts] = useState<ChartConfig[]>([]);

  const addChart = () => {
    const newChart: ChartConfig = {
      id: `chart-${Date.now()}`,
      type: "histogram",
      column: numericColumns[0] || "",
    };
    console.log("Adding new chart:", newChart);
    setCharts([...charts, newChart]);
  };

  const removeChart = (id: string) => {
    setCharts(charts.filter((chart) => chart.id !== id));
  };

  const updateChartType = (id: string, type: ChartType) => {
    setCharts(
      charts.map((chart) =>
        chart.id === id
          ? {
              ...chart,
              type,
              // Reset column when changing type
              column:
                type === "bar"
                  ? categoricalColumns[0] || ""
                  : numericColumns[0] || "",
            }
          : chart
      )
    );
  };

  const updateChartColumn = (id: string, column: string) => {
    setCharts(
      charts.map((chart) => (chart.id === id ? { ...chart, column } : chart))
    );
  };

  const availableColumns = (type: ChartType) => {
    return type === "bar" ? categoricalColumns : numericColumns;
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-semibold">Interactive Chart Builder</h3>
          <p className="text-sm text-muted-foreground">
            Create custom visualizations by adding charts
          </p>
        </div>
        <Button onClick={addChart} size="sm">
          <Plus className="h-4 w-4 mr-2" />
          Add Chart
        </Button>
      </div>

      {charts.length === 0 && (
        <Card>
          <CardContent className="flex items-center justify-center p-12">
            <div className="text-center">
              <p className="text-muted-foreground mb-4">
                No charts added yet. Click Add Chart to get started!
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {charts.map((chart) => (
          <Card key={chart.id}>
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="text-base">Chart Configuration</CardTitle>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => removeChart(chart.id)}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-4 mt-4">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Chart Type</label>
                  <Select
                    value={chart.type}
                    onValueChange={(value) =>
                      updateChartType(chart.id, value as ChartType)
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="histogram">Histogram</SelectItem>
                      <SelectItem value="boxplot">Box Plot</SelectItem>
                      <SelectItem value="bar">Bar Chart</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Column</label>
                  <Select
                    value={chart.column}
                    onValueChange={(value) =>
                      updateChartColumn(chart.id, value)
                    }
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {availableColumns(chart.type).map((col) => (
                        <SelectItem key={col} value={col}>
                          {col}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {chart.type === "histogram" && (
                <DistributionChart column={chart.column} />
              )}
              {chart.type === "boxplot" && (
                <BoxPlotChart column={chart.column} />
              )}
              {chart.type === "bar" && (
                <CategoryBarChart column={chart.column} />
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
