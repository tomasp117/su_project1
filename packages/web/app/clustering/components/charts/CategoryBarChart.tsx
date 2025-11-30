"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import {
  ChartConfig,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { Loader2 } from "lucide-react";
import { DataTableModal } from "../DataTableModal";
import type { FilterCarsRequest } from "@/lib/types";

interface CategoryBarChartProps {
  column: string;
}

const chartConfig = {
  count: {
    label: "Count",
    color: "hsl(var(--chart-1))",
  },
} satisfies ChartConfig;

export function CategoryBarChart({ column }: CategoryBarChartProps) {
  const [modalOpen, setModalOpen] = useState(false);
  const [modalFilters, setModalFilters] = useState<FilterCarsRequest>({});
  const [modalTitle, setModalTitle] = useState("");

  const { data, isLoading, error } = useQuery({
    queryKey: ["count-by-category", column],
    queryFn: () => api.getCountByCategory(column, 15),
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
        Failed to load category data
      </div>
    );
  }

  // Handle click on bar
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleBarClick = (entry: any) => {
    if (entry && entry.category) {
      setModalFilters({
        column: column,
        values: entry.category,
      });
      setModalTitle(`${column}: ${entry.category}`);
      setModalOpen(true);
    }
  };

  // Key forces complete remount when column changes to ensure onClick works
  return (
    <>
      <ChartContainer
        key={`${column}-${data?.length || 0}`}
        config={chartConfig}
        className="h-[300px] w-full"
      >
        <BarChart data={data} layout="horizontal">
          <CartesianGrid strokeDasharray="3 3" />
          <YAxis type="number" dataKey="count" />
          <XAxis
            type="category"
            dataKey="category"
            width={150}
            tick={{ fontSize: 11 }}
          />
          <ChartTooltip content={<ChartTooltipContent />} />
          <Bar
            dataKey="count"
            fill="var(--color-count)"
            radius={4}
            onClick={handleBarClick}
            className="cursor-pointer"
          />
        </BarChart>
      </ChartContainer>

      <DataTableModal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        filters={modalFilters}
        title={modalTitle}
      />
    </>
  );
}
