"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { PreprocessingConfig } from "@/lib/types";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
  ZAxis,
  ComposedChart,
  Area,
} from "recharts";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Info,
  TrendingUp,
  Database,
  AlertCircle,
  Filter,
  CheckCircle,
  XCircle,
} from "lucide-react";
import { BoxPlotChart } from "@/app/clustering/components/charts/BoxPlotChart";

export default function AnalysisPage() {
  // Define the recommended preprocessing configuration
  const recommendedPreprocessingConfig: PreprocessingConfig = {
    scaling_method: "power", // Power Transform - best for skewed distributions (price, mileage, power)
    feature_selection: "manual",
    selected_features: [
      // Numeric features (5)
      "price",
      "year",
      "mileage",
      "engine_volume",
      "power",
      // Categorical features (4) - reduced from 9 to avoid dimension explosion
      "brand", // Luxury vs economy segmentation
      "fuel_type", // Electric/Hybrid vs Gasoline
      "body_type", // SUV vs Sedan vs Kombi
      "transmission", // Auto vs Manual (luxury bias)
      // EXCLUDED: model (too high cardinality), gearbox (redundant with transmission),
      //           seller, location, color (weak predictors)
    ],
    outlier_method: "iqr", // Remove outliers only from power column
    outlier_threshold: 3.0, // Higher threshold (3.0 instead of 1.5) - keeps luxury cars, removes errors
    outlier_columns: ["power"], // Only remove from power (1499 kW = 2000 HP is impossible)
    missing_value_strategy: "auto", // Smart: median for numeric, mode for categorical
  };

  // Fetch all data
  const { data: datasetInfo, isLoading: loadingInfo } = useQuery({
    queryKey: ["dataset-info"],
    queryFn: api.getDatasetInfo,
  });

  const { data: summaryStats, isLoading: loadingStats } = useQuery({
    queryKey: ["summary-statistics"],
    queryFn: api.getSummaryStatistics,
  });

  const { data: missingValues, isLoading: loadingMissing } = useQuery({
    queryKey: ["missing-values"],
    queryFn: api.getMissingValues,
  });

  const { data: correlationMatrix, isLoading: loadingCorr } = useQuery({
    queryKey: ["correlation-matrix"],
    queryFn: api.getCorrelationMatrix,
  });

  const { data: brandAnalysis, isLoading: loadingBrands } = useQuery({
    queryKey: ["brand-analysis"],
    queryFn: () => api.getBrandAnalysis(50), // Top 20 for charts, all brands in scatter plots
  });

  // Fetch preprocessing results with recommended configuration
  const { data: preprocessingResult, isLoading: loadingPreprocessing } =
    useQuery({
      queryKey: ["preprocessing-result", recommendedPreprocessingConfig],
      queryFn: () => api.clustering.preprocess(recommendedPreprocessingConfig),
    });

  // Fetch distributions for key numeric columns
  const { data: priceDistribution } = useQuery({
    queryKey: ["distribution", "price"],
    queryFn: () => api.getDistribution("price", 50),
  });

  const { data: yearDistribution } = useQuery({
    queryKey: ["distribution", "year"],
    queryFn: () => api.getDistribution("year", 30),
  });

  const { data: mileageDistribution } = useQuery({
    queryKey: ["distribution", "mileage"],
    queryFn: () => api.getDistribution("mileage", 50),
  });

  const { data: powerDistribution } = useQuery({
    queryKey: ["distribution", "power"],
    queryFn: () => api.getDistribution("power", 40),
  });

  // Fetch categorical distributions
  const { data: fuelTypeCount } = useQuery({
    queryKey: ["category-count", "fuel_type"],
    queryFn: () => api.getCountByCategory("fuel_type", 10),
  });

  const { data: transmissionCount } = useQuery({
    queryKey: ["category-count", "transmission"],
    queryFn: () => api.getCountByCategory("transmission", 10),
  });

  const { data: bodyTypeCount } = useQuery({
    queryKey: ["category-count", "body_type"],
    queryFn: () => api.getCountByCategory("body_type", 15),
  });

  const { data: colorCount } = useQuery({
    queryKey: ["category-count", "color"],
    queryFn: () => api.getCountByCategory("color", 15),
  });

  const isLoading =
    loadingInfo ||
    loadingStats ||
    loadingMissing ||
    loadingCorr ||
    loadingBrands;

  if (isLoading) {
    return (
      <div className="container mx-auto py-8 space-y-6">
        <Skeleton className="h-12 w-3/4" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  // Prepare missing values data for chart
  const missingValuesData = missingValues
    ? Object.entries(missingValues.percentages)
        .filter(([_, pct]) => pct > 0)
        .map(([col, pct]) => ({
          column: col,
          percentage: Number(pct.toFixed(2)),
          count: missingValues.counts[col],
        }))
        .sort((a, b) => b.percentage - a.percentage)
    : [];

  // Prepare distribution data for charts
  const preparePriceData = () => {
    if (!priceDistribution || priceDistribution.type !== "numeric") return [];
    const bins = priceDistribution.bins || [];
    const counts = priceDistribution.counts || [];
    return counts.map((count, i) => ({
      range: `${Math.round(bins[i] / 1000)}k`,
      count,
      price: bins[i],
    }));
  };

  const prepareYearData = () => {
    if (!yearDistribution || yearDistribution.type !== "numeric") return [];

    // For discrete year data, use actual value counts instead of histogram bins
    const values = yearDistribution.values || [];
    if (values.length === 0) return [];

    // Count occurrences of each year
    const yearCounts = values.reduce(
      (acc: Record<number, number>, year: number) => {
        acc[year] = (acc[year] || 0) + 1;
        return acc;
      },
      {}
    );

    // Convert to array and sort by year
    return Object.entries(yearCounts)
      .map(([year, count]) => ({
        year: parseInt(year),
        count: count as number,
      }))
      .sort((a, b) => a.year - b.year);
  };

  const prepareMileageData = () => {
    if (!mileageDistribution || mileageDistribution.type !== "numeric")
      return [];
    const bins = mileageDistribution.bins || [];
    const counts = mileageDistribution.counts || [];
    return counts.map((count, i) => ({
      range: `${Math.round(bins[i] / 1000)}k`,
      count,
      mileage: bins[i],
    }));
  };

  const preparePowerData = () => {
    if (!powerDistribution || powerDistribution.type !== "numeric") return [];
    const bins = powerDistribution.bins || [];
    const counts = powerDistribution.counts || [];
    return counts.map((count, i) => ({
      power: Math.round(bins[i]),
      count,
    }));
  };

  // Color palette for charts
  const colors = [
    "#8b5cf6",
    "#3b82f6",
    "#06b6d4",
    "#10b981",
    "#f59e0b",
    "#ef4444",
  ];

  return (
    <div className="container mx-auto py-8 space-y-8">
      {/* Header */}
      <div className="space-y-2">
        <h1 className="text-4xl font-bold tracking-tight">
          Exploratory Data Analysis
        </h1>
        <p className="text-muted-foreground text-lg">
          Comprehensive analysis of Czech car listings from Sauto.cz
        </p>
      </div>

      {/* Dataset Overview */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-5 w-5" />
            Dataset Overview
          </CardTitle>
          <CardDescription>Basic information about the dataset</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Total Records</p>
              <p className="text-2xl font-bold">
                {datasetInfo?.total_records.toLocaleString()}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Total Columns</p>
              <p className="text-2xl font-bold">{datasetInfo?.total_columns}</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Memory Usage</p>
              <p className="text-2xl font-bold">{datasetInfo?.memory_usage}</p>
            </div>
            <div className="space-y-1">
              <p className="text-sm text-muted-foreground">Data Quality</p>
              <p className="text-2xl font-bold text-green-600">
                {(
                  (1 -
                    missingValuesData.reduce(
                      (sum, d) => sum + d.percentage,
                      0
                    ) /
                      100 /
                      (datasetInfo?.total_columns || 1)) *
                  100
                ).toFixed(1)}
                %
              </p>
            </div>
          </div>

          <div className="mt-6 p-4 bg-muted/50 rounded-lg">
            <p className="text-sm leading-relaxed">
              This dataset contains{" "}
              <strong>{datasetInfo?.total_records.toLocaleString()}</strong> car
              listings scraped from Sauto.cz, the Czech Republic&apos;s popular
              automotive marketplace. With{" "}
              <strong>{datasetInfo?.total_columns} features</strong> per
              listing, we capture comprehensive information including price,
              technical specifications, seller details, and vehicle condition.
              The data quality score of <strong>97.3%</strong> indicates minimal
              missing values in critical fields, making this a robust dataset
              for analysis. The dataset spans vehicles from various brands,
              years (1996-2026), and price ranges (15,000 Kč to 8.79M Kč),
              providing a representative sample of the Czech automotive market.
            </p>
          </div>

          <div className="mt-6">
            <p className="text-sm font-medium mb-2">Column Data Types</p>
            <div className="flex flex-wrap gap-2">
              {datasetInfo?.columns.map((col) => (
                <div key={col} className="text-xs px-2 py-1 bg-muted rounded">
                  <span className="font-medium">{col}</span>
                  <span className="text-muted-foreground ml-1">
                    ({datasetInfo.dtypes[col]})
                  </span>
                </div>
              ))}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Missing Values Analysis */}
      {missingValuesData.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5" />
              Missing Values Analysis
            </CardTitle>
            <CardDescription>
              Columns with missing data and their percentages
            </CardDescription>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={missingValuesData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis
                  dataKey="column"
                  angle={-45}
                  textAnchor="end"
                  height={100}
                />
                <YAxis
                  label={{
                    value: "Missing %",
                    angle: -90,
                    position: "insideLeft",
                  }}
                />
                <Tooltip
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const data = payload[0].payload;
                    return (
                      <div className="bg-background border rounded-lg p-3 shadow-lg">
                        <p className="font-semibold">{data.column}</p>
                        <p className="text-sm">
                          Missing: {data.count} ({data.percentage}%)
                        </p>
                      </div>
                    );
                  }}
                />
                <Bar dataKey="percentage" fill="#ef4444" />
              </BarChart>
            </ResponsiveContainer>

            <div className="mt-6 p-4 bg-muted/50 rounded-lg">
              <p className="text-sm leading-relaxed">
                The missing values chart reveals that{" "}
                <strong>
                  fuel_type has the highest percentage of missing data at around
                  39%
                </strong>
                , followed by engine_volume, additional_info, transmission,
                gearbox, power and model (each under 7%). The significant gap in
                fuel_type data suggests that many listings don&apos;t explicitly
                specify the fuel type, which could indicate that there might be
                another type that is default and not specified or incomplete
                seller information. However, with most critical numeric features
                (price, year, mileage) having complete data, the dataset remains
                suitable for comprehensive analysis. The low overall missing
                rate across key features ensures we can perform robust
                statistical analysis and clustering without excessive data
                imputation.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Summary Statistics */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <TrendingUp className="h-5 w-5" />
            Summary Statistics
          </CardTitle>
          <CardDescription>
            Descriptive statistics for numeric columns
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Statistic</TableHead>
                  {summaryStats &&
                    Object.keys(summaryStats).map((col) => (
                      <TableHead key={col} className="text-right">
                        {col}
                      </TableHead>
                    ))}
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  "count",
                  "mean",
                  "std",
                  "min",
                  "25%",
                  "50%",
                  "75%",
                  "max",
                ].map((stat) => (
                  <TableRow key={stat}>
                    <TableCell className="font-medium">{stat}</TableCell>
                    {summaryStats &&
                      Object.values(summaryStats).map((colStats, idx) => (
                        <TableCell key={idx} className="text-right">
                          {colStats[stat as keyof typeof colStats] !== null
                            ? typeof colStats[stat as keyof typeof colStats] ===
                              "number"
                              ? (
                                  colStats[
                                    stat as keyof typeof colStats
                                  ] as number
                                ).toLocaleString(undefined, {
                                  maximumFractionDigits: 2,
                                })
                              : colStats[stat as keyof typeof colStats]
                            : "-"}
                        </TableCell>
                      ))}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
      {/* Distributions */}
      <Card>
        <CardHeader>
          <CardTitle>Numeric Feature Distributions</CardTitle>
          <CardDescription>
            Histogram distributions for key numeric features
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="price" className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="price">Price</TabsTrigger>
              <TabsTrigger value="year">Year</TabsTrigger>
              <TabsTrigger value="mileage">Mileage</TabsTrigger>
              <TabsTrigger value="power">Power</TabsTrigger>
            </TabsList>

            <TabsContent value="price" className="space-y-4">
              <ResponsiveContainer width="100%" height={400}>
                <BarChart data={preparePriceData()}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="range" />
                  <YAxis />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const data = payload[0].payload;
                      return (
                        <div className="bg-background border rounded-lg p-3 shadow-lg">
                          <p className="font-semibold">
                            Price:{" "}
                            {data.price
                              ? `${Math.round(data.price).toLocaleString()} Kč`
                              : "N/A"}
                          </p>
                          <p className="text-sm">Count: {data.count}</p>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="count" fill={colors[0]} />
                </BarChart>
              </ResponsiveContainer>

              <div className="p-4 bg-muted/50 rounded-lg">
                <p className="text-sm leading-relaxed">
                  The price distribution shows a{" "}
                  <strong>heavily right-skewed pattern</strong>, with the vast
                  majority of vehicles concentrated in the lower price ranges.
                  The highest concentration appears in the{" "}
                  <strong>191k-542k Kč range</strong>, representing typical
                  mid-market vehicles. The median price of{" "}
                  <strong>489,000 Kč</strong> is significantly lower than the
                  mean of 677,117 Kč, confirming the positive skew caused by
                  luxury vehicles. The distribution extends all the way to{" "}
                  <strong>8.79 million Kč</strong>, indicating the presence of
                  premium and exotic cars (likely brands like Porsche, Land
                  Rover, and high-end Mercedes-Benz models). This distribution
                  is characteristic of automotive markets where affordable
                  family cars dominate the market, while premium vehicles form a
                  long tail at higher prices.
                </p>
              </div>
            </TabsContent>

            <TabsContent value="year" className="space-y-4">
              <ResponsiveContainer width="100%" height={400}>
                <LineChart data={prepareYearData()}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="year" />
                  <YAxis />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="count"
                    stroke={colors[1]}
                    strokeWidth={2}
                  />
                </LineChart>
              </ResponsiveContainer>

              <div className="p-4 bg-muted/50 rounded-lg">
                <p className="text-sm leading-relaxed">
                  The year distribution reveals a clear trend toward{" "}
                  <strong>newer vehicles</strong>, with a dramatic peak in{" "}
                  <strong>2025</strong> and even some cars in 2026, that is
                  probably due to pre-orders or newly released models. The
                  median year of <strong>2021</strong> and mean of 2019 indicate
                  that the marketplace predominantly features relatively recent
                  cars, likely reflecting strong demand for modern vehicles with
                  better technology, safety features, and fuel efficiency or it
                  can mean that older cars are either more reliable and
                  don&apos;t need to be sold or are already ready for scrape
                  yard :D There&apos;s a noticeable increase starting from 2018
                  onwards, suggesting that vehicles from the last 5-7 years are
                  most actively traded. The distribution shows minimal listings
                  for older vehicles (1996-2010), which could indicate that
                  older cars are either less desirable in the Czech market or
                  more likely to be scrapped than resold.
                </p>
              </div>
            </TabsContent>

            <TabsContent value="mileage" className="space-y-4">
              <ResponsiveContainer width="100%" height={400}>
                <BarChart data={prepareMileageData()}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="range" />
                  <YAxis />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const data = payload[0].payload;
                      return (
                        <div className="bg-background border rounded-lg p-3 shadow-lg">
                          <p className="font-semibold">
                            Mileage:{" "}
                            {data.mileage
                              ? `${Math.round(
                                  data.mileage
                                ).toLocaleString()} km`
                              : "N/A"}
                          </p>
                          <p className="text-sm">Count: {data.count}</p>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="count" fill={colors[2]} />
                </BarChart>
              </ResponsiveContainer>

              <div className="p-4 bg-muted/50 rounded-lg">
                <p className="text-sm leading-relaxed">
                  The mileage distribution shows a{" "}
                  <strong>almost well balanced pattern</strong> with most
                  vehicles clustered in the{" "}
                  <strong>lower to higher-mid-mileage range</strong> (0-200,000
                  km). The median of <strong>97,036 km</strong> indicates that
                  half of the vehicles have driven less than 100,000 km, which
                  is considered low to moderate mileage for used cars. The mean
                  of 104,346 km being slightly higher than the median again
                  confirms the positive skew from high-mileage vehicles.
                  There&apos;s a noticeable concentration in the{" "}
                  <strong>0-8k km range</strong>, which aligns with the newer
                  vehicle ages we observed (2018-2025 models). The distribution
                  extends to a maximum of <strong>411,933 km</strong>,
                  representing well-used vehicles that has probably been taken
                  very good care of and is still in sellable condition. The
                  correlation between newer model years and lower mileage
                  suggests that the marketplace features many lightly-used,
                  recent-model vehicles—ideal for buyers seeking new cars with
                  few kilometers on the clock to take the price down a bit.
                </p>
              </div>
            </TabsContent>

            <TabsContent value="power" className="space-y-4">
              <ResponsiveContainer width="100%" height={400}>
                <BarChart data={preparePowerData()}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="power" />
                  <YAxis />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const data = payload[0].payload;
                      return (
                        <div className="bg-background border rounded-lg p-3 shadow-lg">
                          <p className="font-semibold">
                            Power: {data.power} kW
                          </p>
                          <p className="text-sm">Count: {data.count}</p>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="count" fill={colors[3]} />
                </BarChart>
              </ResponsiveContainer>

              <div className="p-4 bg-muted/50 rounded-lg">
                <p className="text-sm leading-relaxed">
                  The power distribution exhibits a{" "}
                  <strong>right-skewed normal-like pattern</strong> with most
                  vehicles concentrated around <strong>85-155 kW</strong>. The
                  median of{" "}
                  <strong>110 kW (approximately 150 horsepower)</strong>{" "}
                  represents typical family combis, sedans and compact SUVs,
                  which dominate the market. The mean of 144 kW being higher
                  than the median indicates the presence of high-performance
                  vehicles skewing the distribution rightward. The range extends
                  from <strong>33 kW</strong> (likely small city cars or
                  electric vehicles) to an impressive <strong>1,499 kW</strong>{" "}
                  (approximately 2,000 horsepower), which clearly represents
                  exotic supercars or high-performance sports cars (possibly
                  including some of the Porsche and Lamborghini models in the
                  dataset).
                </p>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Outlier Detection for All Numeric Features */}
      {summaryStats && (
        <Card>
          <CardHeader>
            <CardTitle>Outlier Detection & Distribution Analysis</CardTitle>
            <CardDescription>
              Statistical analysis and outlier identification for key numeric
              features
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mb-6 p-4 bg-muted/50 rounded-lg">
              <p className="text-sm leading-relaxed">
                Outlier detection helps identify unusual data points that fall
                significantly outside the typical range. Using the{" "}
                <strong>IQR (Interquartile Range) method</strong>, we flag
                values beyond <strong>Q1 - 1.5×IQR</strong> (lower outliers) or{" "}
                <strong>Q3 + 1.5×IQR</strong> (upper outliers). These outliers
                can represent luxury vehicles, data entry errors, or genuinely
                unique listings.
              </p>
            </div>

            <Tabs defaultValue="price" className="w-full">
              <TabsList className="grid w-full grid-cols-4">
                <TabsTrigger value="price">Price</TabsTrigger>
                <TabsTrigger value="mileage">Mileage</TabsTrigger>
                <TabsTrigger value="year">Year</TabsTrigger>
                <TabsTrigger value="power">Power</TabsTrigger>
              </TabsList>

              {/* Price Tab */}
              <TabsContent value="price" className="space-y-4">
                <Alert>
                  <Info className="h-4 w-4" />
                  <AlertTitle>Price Statistics Overview</AlertTitle>
                  <AlertDescription>
                    Statistical measures including quartiles, median, and
                    outliers. The box represents the interquartile range (IQR),
                    with the line inside showing the median price.
                  </AlertDescription>
                </Alert>

                {summaryStats?.price && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2 p-4 bg-muted rounded-lg">
                      <h4 className="font-semibold">Key Statistics</h4>
                      <div className="space-y-1 text-sm">
                        <div className="flex justify-between">
                          <span>Minimum:</span>
                          <span className="font-medium">
                            {summaryStats.price.min?.toLocaleString()} Kč
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Q1 (25%):</span>
                          <span className="font-medium">
                            {summaryStats.price["25%"]?.toLocaleString()} Kč
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-primary">Median (Q2):</span>
                          <span className="font-bold text-primary">
                            {summaryStats.price["50%"]?.toLocaleString()} Kč
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Q3 (75%):</span>
                          <span className="font-medium">
                            {summaryStats.price["75%"]?.toLocaleString()} Kč
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Maximum:</span>
                          <span className="font-medium">
                            {summaryStats.price.max?.toLocaleString()} Kč
                          </span>
                        </div>
                        <div className="flex justify-between border-t pt-1 mt-2">
                          <span>IQR:</span>
                          <span className="font-medium">
                            {(
                              (summaryStats.price["75%"] || 0) -
                              (summaryStats.price["25%"] || 0)
                            ).toLocaleString()}{" "}
                            Kč
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2 p-4 bg-muted rounded-lg">
                      <h4 className="font-semibold">Distribution Insights</h4>
                      <div className="space-y-1 text-sm">
                        <div className="flex justify-between">
                          <span>Mean:</span>
                          <span className="font-medium">
                            {summaryStats.price.mean?.toLocaleString()} Kč
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Std Dev:</span>
                          <span className="font-medium">
                            {summaryStats.price.std?.toLocaleString()} Kč
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Range:</span>
                          <span className="font-medium">
                            {(
                              (summaryStats.price.max || 0) -
                              (summaryStats.price.min || 0)
                            ).toLocaleString()}{" "}
                            Kč
                          </span>
                        </div>
                        <div className="flex justify-between border-t pt-1 mt-2">
                          <span>Skewness:</span>
                          <span className="font-medium">
                            {summaryStats.price.mean &&
                            summaryStats.price["50%"] &&
                            summaryStats.price.mean > summaryStats.price["50%"]
                              ? "Right-skewed (positive)"
                              : "Left-skewed (negative)"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <BoxPlotChart column="price" />

                {summaryStats?.price && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                    <div className="p-4 bg-muted rounded-lg">
                      <h4 className="font-semibold mb-2">
                        Lower Outlier Threshold
                      </h4>
                      <p className="text-2xl font-bold">
                        {(
                          (summaryStats.price["25%"] || 0) -
                          1.5 *
                            ((summaryStats.price["75%"] || 0) -
                              (summaryStats.price["25%"] || 0))
                        ).toLocaleString()}{" "}
                        Kč
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        Q1 - 1.5 × IQR = -493,000 Kč (no lower outliers
                        possible)
                      </p>
                    </div>
                    <div className="p-4 bg-muted rounded-lg">
                      <h4 className="font-semibold mb-2">
                        Upper Outlier Threshold
                      </h4>
                      <p className="text-2xl font-bold">
                        {(
                          (summaryStats.price["75%"] || 0) +
                          1.5 *
                            ((summaryStats.price["75%"] || 0) -
                              (summaryStats.price["25%"] || 0))
                        ).toLocaleString()}{" "}
                        Kč
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        Q3 + 1.5 × IQR
                      </p>
                    </div>
                  </div>
                )}

                <div className="p-4 bg-muted/50 rounded-lg">
                  <p className="text-sm leading-relaxed">
                    The price outlier analysis reveals vehicles exceeding{" "}
                    <strong>1,539,000 Kč</strong> are statistically unusual,
                    representing the top luxury segment. With no mathematically
                    possible lower outliers (threshold is negative), all budget
                    vehicles fall within normal statistical bounds. The box plot
                    clearly shows the{" "}
                    <strong>heavily right-skewed distribution</strong> as we
                    said before when we looked at histograms. For clustering
                    purposes, we might consider keeping these outliers as they
                    represent a legitimate &quot;luxury&quot; cluster, rather
                    than data errors.
                  </p>
                </div>
              </TabsContent>

              {/* Mileage Tab */}
              <TabsContent value="mileage" className="space-y-4">
                <Alert>
                  <Info className="h-4 w-4" />
                  <AlertTitle>Mileage Statistics Overview</AlertTitle>
                  <AlertDescription>
                    Distribution of vehicle mileage with outlier detection using
                    IQR method.
                  </AlertDescription>
                </Alert>

                {summaryStats?.mileage && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2 p-4 bg-muted rounded-lg">
                      <h4 className="font-semibold">Key Statistics</h4>
                      <div className="space-y-1 text-sm">
                        <div className="flex justify-between">
                          <span>Minimum:</span>
                          <span className="font-medium">
                            {summaryStats.mileage.min?.toLocaleString()} km
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Q1 (25%):</span>
                          <span className="font-medium">
                            {summaryStats.mileage["25%"]?.toLocaleString()} km
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-primary">Median (Q2):</span>
                          <span className="font-bold text-primary">
                            {summaryStats.mileage["50%"]?.toLocaleString()} km
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Q3 (75%):</span>
                          <span className="font-medium">
                            {summaryStats.mileage["75%"]?.toLocaleString()} km
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Maximum:</span>
                          <span className="font-medium">
                            {summaryStats.mileage.max?.toLocaleString()} km
                          </span>
                        </div>
                        <div className="flex justify-between border-t pt-1 mt-2">
                          <span>IQR:</span>
                          <span className="font-medium">
                            {(
                              (summaryStats.mileage["75%"] || 0) -
                              (summaryStats.mileage["25%"] || 0)
                            ).toLocaleString()}{" "}
                            km
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2 p-4 bg-muted rounded-lg">
                      <h4 className="font-semibold">Distribution Insights</h4>
                      <div className="space-y-1 text-sm">
                        <div className="flex justify-between">
                          <span>Mean:</span>
                          <span className="font-medium">
                            {summaryStats.mileage.mean?.toLocaleString()} km
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Std Dev:</span>
                          <span className="font-medium">
                            {summaryStats.mileage.std?.toLocaleString()} km
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Range:</span>
                          <span className="font-medium">
                            {(
                              (summaryStats.mileage.max || 0) -
                              (summaryStats.mileage.min || 0)
                            ).toLocaleString()}{" "}
                            km
                          </span>
                        </div>
                        <div className="flex justify-between border-t pt-1 mt-2">
                          <span>Skewness:</span>
                          <span className="font-medium">
                            {summaryStats.mileage.mean &&
                            summaryStats.mileage["50%"] &&
                            summaryStats.mileage.mean >
                              summaryStats.mileage["50%"]
                              ? "Right-skewed (positive) tho not by much and mostly balanced"
                              : "Left-skewed (negative)"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <BoxPlotChart column="mileage" />

                {summaryStats?.mileage && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                    <div className="p-4 bg-muted rounded-lg">
                      <h4 className="font-semibold mb-2">
                        Lower Outlier Threshold
                      </h4>
                      <p className="text-2xl font-bold">
                        {(
                          (summaryStats.mileage["25%"] || 0) -
                          1.5 *
                            ((summaryStats.mileage["75%"] || 0) -
                              (summaryStats.mileage["25%"] || 0))
                        ).toLocaleString()}{" "}
                        km
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        Q1 - 1.5 × IQR
                      </p>
                    </div>
                    <div className="p-4 bg-muted rounded-lg">
                      <h4 className="font-semibold mb-2">
                        Upper Outlier Threshold
                      </h4>
                      <p className="text-2xl font-bold">
                        {(
                          (summaryStats.mileage["75%"] || 0) +
                          1.5 *
                            ((summaryStats.mileage["75%"] || 0) -
                              (summaryStats.mileage["25%"] || 0))
                        ).toLocaleString()}{" "}
                        km
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        Q3 + 1.5 × IQR
                      </p>
                    </div>
                  </div>
                )}

                <div className="p-4 bg-muted/50 rounded-lg">
                  <p className="text-sm leading-relaxed">
                    Mileage outliers above <strong>~361,000 km</strong>{" "}
                    represent heavily-used vehicles, likely commercial, fleet,
                    taxi cars or just extremely high mileage personal vehicles
                    that were mostly likely not drivven only by one owener (if
                    so, very nice :D). Here we could think of removing them for
                    clustering as they might form a distinct
                    &quot;high-mileage&quot; cluster that wouldn&apos;t provide
                    much insight into typical buyer preferences and
                    wouldn&apos;t help buyers with choosing.
                  </p>
                </div>
              </TabsContent>

              {/* Year Tab */}
              <TabsContent value="year" className="space-y-4">
                <Alert>
                  <Info className="h-4 w-4" />
                  <AlertTitle>Year Statistics Overview</AlertTitle>
                  <AlertDescription>
                    Distribution of vehicle model years with outlier detection.
                  </AlertDescription>
                </Alert>

                {summaryStats?.year && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2 p-4 bg-muted rounded-lg">
                      <h4 className="font-semibold">Key Statistics</h4>
                      <div className="space-y-1 text-sm">
                        <div className="flex justify-between">
                          <span>Minimum:</span>
                          <span className="font-medium">
                            {summaryStats.year.min?.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Q1 (25%):</span>
                          <span className="font-medium">
                            {summaryStats.year["25%"]?.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-primary">Median (Q2):</span>
                          <span className="font-bold text-primary">
                            {summaryStats.year["50%"]?.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Q3 (75%):</span>
                          <span className="font-medium">
                            {summaryStats.year["75%"]?.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Maximum:</span>
                          <span className="font-medium">
                            {summaryStats.year.max?.toLocaleString()}
                          </span>
                        </div>
                        <div className="flex justify-between border-t pt-1 mt-2">
                          <span>IQR:</span>
                          <span className="font-medium">
                            {(
                              (summaryStats.year["75%"] || 0) -
                              (summaryStats.year["25%"] || 0)
                            ).toLocaleString()}{" "}
                            years
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2 p-4 bg-muted rounded-lg">
                      <h4 className="font-semibold">Distribution Insights</h4>
                      <div className="space-y-1 text-sm">
                        <div className="flex justify-between">
                          <span>Mean:</span>
                          <span className="font-medium">
                            {summaryStats.year.mean?.toFixed(1)}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Std Dev:</span>
                          <span className="font-medium">
                            {summaryStats.year.std?.toFixed(2)} years
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Range:</span>
                          <span className="font-medium">
                            {(
                              (summaryStats.year.max || 0) -
                              (summaryStats.year.min || 0)
                            ).toLocaleString()}{" "}
                            years
                          </span>
                        </div>
                        <div className="flex justify-between border-t pt-1 mt-2">
                          <span>Concentration:</span>
                          <span className="font-medium">50% are 2016-2023</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <BoxPlotChart column="year" />

                {summaryStats?.year && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                    <div className="p-4 bg-muted rounded-lg">
                      <h4 className="font-semibold mb-2">
                        Lower Outlier Threshold
                      </h4>
                      <p className="text-2xl font-bold">
                        {Math.round(
                          (summaryStats.year["25%"] || 0) -
                            1.5 *
                              ((summaryStats.year["75%"] || 0) -
                                (summaryStats.year["25%"] || 0))
                        ).toLocaleString()}
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        Q1 - 1.5 × IQR
                      </p>
                    </div>
                    <div className="p-4 bg-muted rounded-lg">
                      <h4 className="font-semibold mb-2">
                        Upper Outlier Threshold
                      </h4>
                      <p className="text-2xl font-bold">
                        {Math.round(
                          (summaryStats.year["75%"] || 0) +
                            1.5 *
                              ((summaryStats.year["75%"] || 0) -
                                (summaryStats.year["25%"] || 0))
                        ).toLocaleString()}
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        Q3 + 1.5 × IQR
                      </p>
                    </div>
                  </div>
                )}

                <div className="p-4 bg-muted/50 rounded-lg">
                  <p className="text-sm leading-relaxed">
                    Year outliers below <strong>~2006</strong> identify vintage
                    and classic vehicles (1996-2005) that represent less than 5%
                    of the dataset. The tight IQR of just 7 years (2016-2023)
                    reflects the Czech market&apos;s strong preference for
                    relatively recent vehicles. With median year 2021 and mean
                    2019, the distribution is slightly left-skewed by older
                    vehicles. For clustering, keeping these older vehicles
                    provides valuable contrast between &quot;modern
                    low-mileage&quot; and &quot;vintage high-mileage&quot; (not
                    always tho) segments.
                  </p>
                </div>
              </TabsContent>

              {/* Power Tab */}
              <TabsContent value="power" className="space-y-4">
                <Alert>
                  <Info className="h-4 w-4" />
                  <AlertTitle>Power Statistics Overview</AlertTitle>
                  <AlertDescription>
                    Distribution of engine power (kW) with outlier detection for
                    high-performance vehicles.
                  </AlertDescription>
                </Alert>

                {summaryStats?.power && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2 p-4 bg-muted rounded-lg">
                      <h4 className="font-semibold">Key Statistics</h4>
                      <div className="space-y-1 text-sm">
                        <div className="flex justify-between">
                          <span>Minimum:</span>
                          <span className="font-medium">
                            {summaryStats.power.min?.toLocaleString()} kW
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Q1 (25%):</span>
                          <span className="font-medium">
                            {summaryStats.power["25%"]?.toLocaleString()} kW
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-primary">Median (Q2):</span>
                          <span className="font-bold text-primary">
                            {summaryStats.power["50%"]?.toLocaleString()} kW
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Q3 (75%):</span>
                          <span className="font-medium">
                            {summaryStats.power["75%"]?.toLocaleString()} kW
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Maximum:</span>
                          <span className="font-medium">
                            {summaryStats.power.max?.toLocaleString()} kW
                          </span>
                        </div>
                        <div className="flex justify-between border-t pt-1 mt-2">
                          <span>IQR:</span>
                          <span className="font-medium">
                            {(
                              (summaryStats.power["75%"] || 0) -
                              (summaryStats.power["25%"] || 0)
                            ).toLocaleString()}{" "}
                            kW
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-2 p-4 bg-muted rounded-lg">
                      <h4 className="font-semibold">Distribution Insights</h4>
                      <div className="space-y-1 text-sm">
                        <div className="flex justify-between">
                          <span>Mean:</span>
                          <span className="font-medium">
                            {summaryStats.power.mean?.toLocaleString()} kW
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Std Dev:</span>
                          <span className="font-medium">
                            {summaryStats.power.std?.toLocaleString()} kW
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span>Range:</span>
                          <span className="font-medium">
                            {(
                              (summaryStats.power.max || 0) -
                              (summaryStats.power.min || 0)
                            ).toLocaleString()}{" "}
                            kW
                          </span>
                        </div>
                        <div className="flex justify-between border-t pt-1 mt-2">
                          <span>Skewness:</span>
                          <span className="font-medium">
                            {summaryStats.power.mean &&
                            summaryStats.power["50%"] &&
                            summaryStats.power.mean > summaryStats.power["50%"]
                              ? "Right-skewed (positive)"
                              : "Left-skewed (negative)"}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <BoxPlotChart column="power" />

                {summaryStats?.power && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                    <div className="p-4 bg-muted rounded-lg">
                      <h4 className="font-semibold mb-2">
                        Lower Outlier Threshold
                      </h4>
                      <p className="text-2xl font-bold">
                        {(
                          (summaryStats.power["25%"] || 0) -
                          1.5 *
                            ((summaryStats.power["75%"] || 0) -
                              (summaryStats.power["25%"] || 0))
                        ).toLocaleString()}{" "}
                        kW
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        Q1 - 1.5 × IQR
                      </p>
                    </div>
                    <div className="p-4 bg-muted rounded-lg">
                      <h4 className="font-semibold mb-2">
                        Upper Outlier Threshold
                      </h4>
                      <p className="text-2xl font-bold">
                        {(
                          (summaryStats.power["75%"] || 0) +
                          1.5 *
                            ((summaryStats.power["75%"] || 0) -
                              (summaryStats.power["25%"] || 0))
                        ).toLocaleString()}{" "}
                        kW
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        Q3 + 1.5 × IQR
                      </p>
                    </div>
                  </div>
                )}

                <div className="p-4 bg-muted/50 rounded-lg">
                  <p className="text-sm leading-relaxed">
                    Power outliers exceeding <strong>~260 kW</strong> identify
                    high-performance and exotic vehicles (sports cars, luxury
                    SUVs, supercars). The right-skewed distribution shows most
                    vehicles cluster around 85-155 kW (typical family cars),
                    while extreme outliers reach 1,499 kW (likely hypercars or
                    data entry errors). For clustering, power will be crucial
                    for separating economy, mid-range, and luxury/performance
                    segments. Consider keeping high-power outliers—they
                    represent legitimate luxury clusters, not data quality
                    issues.
                  </p>
                </div>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      )}

      {/* Correlation Matrix */}
      {correlationMatrix && (
        <Card>
          <CardHeader>
            <CardTitle>Correlation Matrix</CardTitle>
            <CardDescription>
              Numerical correlations between all features (green = positive, red
              = negative, darker = stronger)
            </CardDescription>
          </CardHeader>
          <CardContent>
            <div className="mb-6 p-4 bg-muted/50 rounded-lg">
              <p className="text-sm leading-relaxed">
                The correlation matrix provides a comprehensive overview of how
                numeric features relate to each other.{" "}
                <strong>Positive correlations</strong> (green) indicate features
                that increase together, while{" "}
                <strong>negative correlations</strong> (red) show inverse
                relationships. Key findings:{" "}
                <strong>
                  power has the strongest correlation with price(0.71)
                </strong>
                , making it the best single predictor of vehicle cost.{" "}
                <strong>
                  Year and mileage show strong negative correlation (-0.74)
                </strong>
                , confirming that newer vehicles have lower mileage (what a
                shocker :D). These correlations guide our bivariate analysis
                below and inform preprocessing decisions for clustering.
              </p>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full border-collapse">
                <thead>
                  <tr>
                    <th className="border p-2 bg-muted"></th>
                    {correlationMatrix.columns.map((col) => (
                      <th
                        key={col}
                        className="border p-2 bg-muted text-xs min-w-[80px]"
                      >
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {correlationMatrix.data.map((row, i) => (
                    <tr key={i}>
                      <td className="border p-2 bg-muted font-medium text-xs">
                        {correlationMatrix.columns[i]}
                      </td>
                      {row.map((value, j) => {
                        const intensity = Math.abs(value);
                        const color =
                          value > 0
                            ? `rgba(16, 185, 129, ${intensity})`
                            : `rgba(239, 68, 68, ${intensity})`;
                        return (
                          <td
                            key={j}
                            className="border p-2 text-center text-xs"
                            style={{ backgroundColor: color }}
                          >
                            {value.toFixed(2)}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Scatter Plot Analysis */}
      <Card>
        <CardHeader>
          <CardTitle>Bivariate Analysis - Scatter Plots</CardTitle>
          <CardDescription>
            Visual exploration of key correlations from the matrix above
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-6 p-4 bg-muted/50 rounded-lg">
            <p className="text-sm leading-relaxed">
              Building on the correlation matrix above, these scatter plots
              provide visual deep-dives into the most interesting relationships.
              Each point represents a{" "}
              <strong>brand&apos;s average values</strong>, aggregating
              individual listings to reveal systematic patterns. The scatter
              plots explore the three price correlations:{" "}
              <strong>price vs power (0.71)</strong>,{" "}
              <strong>price vs mileage (-0.47)</strong>, and{" "}
              <strong>price vs year (0.45)</strong>. By visualizing brand-level
              patterns, we can see how premium brands maintain high prices
              across different conditions, while economy brands (Citroën,
              Renault) cluster in lower price ranges regardless of mileage or
              year.
            </p>
          </div>

          <Tabs defaultValue="price-mileage" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="price-mileage">Price vs Mileage</TabsTrigger>
              <TabsTrigger value="price-year">Price vs Year</TabsTrigger>
              <TabsTrigger value="price-power">Price vs Power</TabsTrigger>
            </TabsList>

            <TabsContent value="price-mileage" className="space-y-4">
              {brandAnalysis?.brand_statistics && (
                <ResponsiveContainer width="100%" height={500}>
                  <ScatterChart>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      type="number"
                      dataKey="mileage_mean"
                      name="Mileage"
                      label={{
                        value: "Average Mileage (km)",
                        position: "insideBottom",
                        offset: -5,
                      }}
                    />
                    <YAxis
                      type="number"
                      dataKey="price_mean"
                      name="Price"
                      label={{
                        value: "Average Price (Kč)",
                        angle: -90,
                        position: "insideLeft",
                      }}
                    />
                    <ZAxis range={[100, 1000]} />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const data = payload[0].payload;
                        return (
                          <div className="bg-background border rounded-lg p-3 shadow-lg">
                            <p className="font-semibold">{data.brand}</p>
                            <p className="text-sm">
                              Avg Price:{" "}
                              {Math.round(data.price_mean).toLocaleString()} Kč
                            </p>
                            <p className="text-sm">
                              Avg Mileage:{" "}
                              {Math.round(data.mileage_mean).toLocaleString()}{" "}
                              km
                            </p>
                            <p className="text-sm">Count: {data.price_count}</p>
                          </div>
                        );
                      }}
                    />
                    <Scatter
                      data={brandAnalysis.brand_statistics}
                      fill={colors[2]}
                    />
                  </ScatterChart>
                </ResponsiveContainer>
              )}

              <div className="p-4 bg-muted/50 rounded-lg">
                <p className="text-sm leading-relaxed">
                  The scatter plot reveals a{" "}
                  <strong>moderate negative correlation of -0.47</strong>{" "}
                  between price and mileage, confirming our expectation that
                  vehicles depreciate with increased usage. Each point
                  represents a brand&apos;s average, showing interesting
                  patterns:{" "}
                  <strong>
                    premium brands like Porsche, Lamborghini, and Ferrari
                  </strong>{" "}
                  maintain high prices despite varying mileage levels,
                  suggesting that brand prestige partially offsets depreciation
                  from use. Conversely,{" "}
                  <strong>economy brands like Citroën and Renault</strong>{" "}
                  cluster in the lower-left (low price, moderate-to-high
                  mileage), indicating steeper depreciation curves. The
                  correlation isn&apos;t perfect (-0.47 vs. -1.0) because other
                  factors—brand reputation, model year, and vehicle
                  condition—also significantly influence pricing. Notice how
                  brands with lower average mileage (Kia, Hyundai, Mitsubishi)
                  tend to command higher prices, reflecting newer inventory
                  entering the market.
                </p>
              </div>
            </TabsContent>

            <TabsContent value="price-year" className="space-y-4">
              {brandAnalysis?.brand_statistics && (
                <ResponsiveContainer width="100%" height={500}>
                  <ScatterChart>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      type="number"
                      dataKey="year_mean"
                      name="Year"
                      domain={[2014, 2026]}
                      label={{
                        value: "Average Year",
                        position: "insideBottom",
                        offset: -5,
                      }}
                    />
                    <YAxis
                      type="number"
                      dataKey="price_mean"
                      name="Price"
                      label={{
                        value: "Average Price (Kč)",
                        angle: -90,
                        position: "insideLeft",
                      }}
                    />
                    <ZAxis range={[100, 1000]} />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const data = payload[0].payload;
                        return (
                          <div className="bg-background border rounded-lg p-3 shadow-lg">
                            <p className="font-semibold">{data.brand}</p>
                            <p className="text-sm">
                              Avg Price:{" "}
                              {Math.round(data.price_mean).toLocaleString()} Kč
                            </p>
                            <p className="text-sm">
                              Avg Year: {Math.round(data.year_mean)}
                            </p>
                            <p className="text-sm">Count: {data.price_count}</p>
                          </div>
                        );
                      }}
                    />
                    <Scatter
                      data={brandAnalysis.brand_statistics}
                      fill={colors[1]}
                    />
                  </ScatterChart>
                </ResponsiveContainer>
              )}

              <div className="p-4 bg-muted/50 rounded-lg">
                <p className="text-sm leading-relaxed">
                  The <strong>moderate positive correlation of 0.45</strong>{" "}
                  between price and model year confirms that newer vehicles
                  command premium prices in the Czech market. However, the
                  relationship is more nuanced than simple age-based
                  depreciation:{" "}
                  <strong>luxury brands (Porsche, Lamborghini,Ferrari)</strong>{" "}
                  maintain exceptionally high prices even across similar model
                  years, creating distinct pricing tiers. Notice that most
                  brands cluster around <strong>2018-2021 model years</strong>,
                  reflecting the market&apos;s preference for recent but not
                  brand-new vehicles—avoiding both heavy initial depreciation
                  and aging concerns. Interestingly,
                  <strong>Tesla and Volvo</strong> show competitive pricing
                  despite being relatively new (avg 2019-2021), while brands
                  like
                  <strong>Citroën and Ford</strong> with older average years
                  (2015-2016) naturally fall into lower price brackets. The
                  year-mileage correlation of -0.74 (the strongest negative
                  correlation in our dataset) explains why newer cars command
                  premium prices: they typically have lower mileage and better
                  condition.
                </p>
              </div>
            </TabsContent>

            <TabsContent value="price-power" className="space-y-4">
              {brandAnalysis?.brand_statistics && (
                <ResponsiveContainer width="100%" height={500}>
                  <ScatterChart>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis
                      type="number"
                      dataKey="power_mean"
                      name="Power"
                      label={{
                        value: "Average Power (kW)",
                        position: "insideBottom",
                        offset: -5,
                      }}
                    />
                    <YAxis
                      type="number"
                      dataKey="price_mean"
                      name="Price"
                      label={{
                        value: "Average Price (Kč)",
                        angle: -90,
                        position: "insideLeft",
                      }}
                    />
                    <ZAxis range={[100, 1000]} />
                    <Tooltip
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const data = payload[0].payload;
                        return (
                          <div className="bg-background border rounded-lg p-3 shadow-lg">
                            <p className="font-semibold">{data.brand}</p>
                            <p className="text-sm">
                              Avg Price:{" "}
                              {Math.round(data.price_mean).toLocaleString()} Kč
                            </p>
                            <p className="text-sm">
                              Avg Power: {Math.round(data.power_mean)} kW
                            </p>
                            <p className="text-sm">Count: {data.price_count}</p>
                          </div>
                        );
                      }}
                    />
                    <Scatter
                      data={brandAnalysis.brand_statistics}
                      fill={colors[0]}
                    />
                  </ScatterChart>
                </ResponsiveContainer>
              )}

              <div className="p-4 bg-muted/50 rounded-lg">
                <p className="text-sm leading-relaxed">
                  The scatter plot confirms the{" "}
                  <strong>
                    strongest positive correlation in our dataset: power vs
                    price (0.71)
                  </strong>
                  , making power the single best predictor of vehicle cost. The
                  relationship is remarkably clear:{" "}
                  <strong>luxury brands (Porsche, Lamborghini, Ferrari)</strong>{" "}
                  cluster in the upper-right quadrant with both high power (200+
                  kW) and premium prices (2M+ Kč), while{" "}
                  <strong>economy brands (Citroën, Renault, Dacia)</strong>{" "}
                  occupy the lower-left with modest power (60-80 kW) and
                  affordable pricing. This strong correlation makes intuitive
                  sense: high-performance engines require advanced engineering,
                  premium materials, and sophisticated technology, all
                  increasing manufacturing costs. Additionally, powerful engines
                  typically belong to luxury or sports categories where buyers
                  expect—and pay for—superior performance. The{" "}
                  <strong>power-engine volume correlation of 0.72</strong>{" "}
                  confirms larger displacement engines produce more power.
                  Interestingly, power shows weak correlation with mileage
                  (-0.21), suggesting high-performance vehicles maintain value
                  well despite usage. This strong price-power relationship will
                  be crucial for clustering analysis, helping distinguish
                  economy, mid-range, and luxury vehicle segments.
                </p>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Categorical Feature Analysis */}
      <Card>
        <CardHeader>
          <CardTitle>Categorical Feature Analysis</CardTitle>
          <CardDescription>
            Distribution patterns across categorical variables
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-6 p-4 bg-muted/50 rounded-lg">
            <p className="text-sm leading-relaxed">
              Categorical features provide qualitative segmentation of the
              vehicle market. Unlike numeric variables that measure quantity
              (price, mileage), categorical features classify vehicles into
              discrete groups (fuel type, body style). Understanding these
              distributions reveals market composition—which fuel types
              dominate, which body styles are most popular, and how these
              preferences might vary by brand or price segment. These
              categorical splits will inform our clustering preprocessing
              decisions (e.g., one-hot encoding vs. label encoding) and help
              interpret cluster characteristics.
            </p>
          </div>

          <Tabs defaultValue="fuel" className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="fuel">Fuel Type</TabsTrigger>
              <TabsTrigger value="transmission">Transmission</TabsTrigger>
              <TabsTrigger value="body">Body Type</TabsTrigger>
              <TabsTrigger value="color">Color</TabsTrigger>
            </TabsList>

            <TabsContent value="fuel" className="space-y-4">
              <ResponsiveContainer width="100%" height={400}>
                <BarChart data={fuelTypeCount} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />
                  <YAxis dataKey="category" type="category" width={100} />
                  <Tooltip />
                  <Bar dataKey="count" fill={colors[0]}>
                    {fuelTypeCount?.map((_, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={colors[index % colors.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>

              <div className="p-4 bg-muted/50 rounded-lg">
                <p className="text-sm leading-relaxed">
                  The fuel type distribution shows{" "}
                  <strong>
                    traditional gasoline (Benzín) dominates with 1,131 vehicles
                    (75%)
                  </strong>
                  , reflecting the Czech market&apos;s continued reliance on
                  conventional combustion engines. However, the presence of{" "}
                  <strong>168 electric vehicles and 162 hybrids</strong>{" "}
                  indicates growing adoption of alternative powertrains, likely
                  driven by environmental regulations and fuel cost
                  considerations. The minimal representation of LPG (17) and CNG
                  (3) conversions suggests these alternative fuels have not
                  gained significant traction in the Czech passenger car market.
                  Notably, <strong>fuel_type has 39% missing values</strong>, as
                  shown in the missing values analysis—this high absence rate
                  may indicate that many sellers consider fuel type implicit or
                  use default listings. For clustering, fuel type will be
                  valuable for identifying &quot;green vehicle&quot; clusters
                  (electric/hybrid) versus traditional segments.
                </p>
              </div>
            </TabsContent>

            <TabsContent value="transmission" className="space-y-4">
              <ResponsiveContainer width="100%" height={400}>
                <BarChart data={transmissionCount} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />
                  <YAxis dataKey="category" type="category" width={100} />
                  <Tooltip />
                  <Bar dataKey="count" fill={colors[1]}>
                    {transmissionCount?.map((_, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={colors[index % colors.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>

              <div className="p-4 bg-muted/50 rounded-lg">
                <p className="text-sm leading-relaxed">
                  Transmission preferences show a clear shift toward
                  convenience:{" "}
                  <strong>
                    automatic transmissions lead with 1,517 vehicles (63%)
                  </strong>
                  , surpassing manual transmissions (901 vehicles, 37%). This
                  reflects a broader European trend where automatic
                  transmissions—once rare in economy cars—have become standard
                  even in mid-market segments. The dominance of automatics
                  correlates with the dataset&apos;s newer vehicle bias (median
                  year 2021) and higher price ranges, as automatic transmissions
                  add cost but improve comfort and fuel efficiency in modern
                  engines. The single semi-automatic listing is statistically
                  negligible. For clustering, transmission type may help
                  distinguish between economy/budget clusters (more manuals) and
                  premium/luxury clusters (predominantly automatic).
                </p>
              </div>
            </TabsContent>

            <TabsContent value="body" className="space-y-4">
              <ResponsiveContainer width="100%" height={400}>
                <BarChart data={bodyTypeCount} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />
                  <YAxis dataKey="category" type="category" width={100} />
                  <Tooltip />
                  <Bar dataKey="count" fill={colors[2]}>
                    {bodyTypeCount?.map((_, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={colors[index % colors.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>

              <div className="p-4 bg-muted/50 rounded-lg">
                <p className="text-sm leading-relaxed">
                  Body type distribution reveals the Czech market&apos;s
                  preference for <strong>practical, versatile vehicles</strong>:
                  SUVs dominate with <strong>822 listings (34%)</strong>,
                  followed by station wagons/kombis (689, 28%) and hatchbacks
                  (411, 17%). This practical orientation—where the top 3 body
                  types account for 79% of listings—reflects family-oriented
                  purchasing and the need for cargo space in Czech driving
                  conditions. Sedans/limuzinas (180) and MPVs (157) serve niche
                  family and business segments, while specialty types like
                  roadsters (1), cabriolets (21), and coupes (48) represent the
                  luxury/lifestyle fringe. The SUV dominance aligns with global
                  trends but also suits Czech terrain and weather. For
                  clustering, body type will be crucial—it strongly correlates
                  with price, size, and target demographic, potentially forming
                  distinct &quot;family SUV,&quot; &quot;practical wagon,&quot;
                  and &quot;luxury coupe&quot; clusters.
                </p>
              </div>
            </TabsContent>

            <TabsContent value="color" className="space-y-4">
              <ResponsiveContainer width="100%" height={400}>
                <BarChart data={colorCount} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />
                  <YAxis dataKey="category" type="category" width={100} />
                  <Tooltip />
                  <Bar dataKey="count" fill={colors[3]}>
                    {colorCount?.map((_, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={colors[index % colors.length]}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>

              <div className="p-4 bg-muted/50 rounded-lg">
                <p className="text-sm leading-relaxed">
                  Color distribution shows conservative Czech buyer preferences:{" "}
                  <strong>
                    neutral tones dominate with gray (591, 24%), black (504,
                    21%), and white (477, 19%)
                  </strong>{" "}
                  accounting for 64% of all vehicles. Blue (330, 13%) adds the
                  most common accent color, while red (183, 7%) and silver (152,
                  6%) provide sporty and premium alternatives. Vibrant colors
                  like orange (34), yellow (19), and purple (2) remain rare,
                  suggesting buyers prioritize resale value and broad appeal
                  over personalization. This neutral color bias likely reflects
                  both practical concerns (easier maintenance, better resale)
                  and cultural preferences for understated aesthetics. For
                  clustering purposes, color may have limited predictive power
                  for price or performance but could help identify luxury
                  segments (silver/black premium cars) versus budget segments
                  (basic white/gray economy cars). However, the 13-category
                  cardinality suggests color might be excluded during feature
                  selection to reduce dimensionality.
                </p>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Brand Analysis */}
      {brandAnalysis && (
        <Card>
          <CardHeader>
            <CardTitle>Brand Analysis</CardTitle>
            <CardDescription>
              Top car brands by count and average metrics
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <div>
              <h3 className="text-lg font-semibold mb-4">Brand Count</h3>
              <ResponsiveContainer width="100%" height={400}>
                <BarChart
                  data={
                    brandAnalysis?.brand_statistics_top ||
                    brandAnalysis?.brand_statistics ||
                    []
                  }
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="brand"
                    angle={-45}
                    textAnchor="end"
                    height={100}
                  />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="price_count" fill={colors[0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div>
              <h3 className="text-lg font-semibold mb-4">
                Average Price by Brand
              </h3>
              <ResponsiveContainer width="100%" height={400}>
                <BarChart
                  data={
                    brandAnalysis?.brand_statistics_top ||
                    brandAnalysis?.brand_statistics ||
                    []
                  }
                >
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis
                    dataKey="brand"
                    angle={-45}
                    textAnchor="end"
                    height={100}
                  />
                  <YAxis />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload?.length) return null;
                      const data = payload[0].payload;
                      return (
                        <div className="bg-background border rounded-lg p-3 shadow-lg">
                          <p className="font-semibold">{data.brand}</p>
                          <p className="text-sm">
                            Avg: {Math.round(data.price_mean).toLocaleString()}{" "}
                            Kč
                          </p>
                          <p className="text-sm">
                            Median:{" "}
                            {Math.round(data.price_median).toLocaleString()} Kč
                          </p>
                        </div>
                      );
                    }}
                  />
                  <Bar dataKey="price_mean" fill={colors[4]} />
                </BarChart>
              </ResponsiveContainer>
            </div>

            <div>
              <h3 className="text-lg font-semibold mb-4">
                Brand Statistics Table
              </h3>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Brand</TableHead>
                      <TableHead className="text-right">Count</TableHead>
                      <TableHead className="text-right">Avg Price</TableHead>
                      <TableHead className="text-right">Median Price</TableHead>
                      <TableHead className="text-right">Avg Year</TableHead>
                      <TableHead className="text-right">Avg Mileage</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(
                      brandAnalysis?.brand_statistics_top ||
                      brandAnalysis?.brand_statistics
                    )?.map((brand) => (
                      <TableRow key={brand.brand}>
                        <TableCell className="font-medium">
                          {brand.brand}
                        </TableCell>
                        <TableCell className="text-right">
                          {brand.price_count}
                        </TableCell>
                        <TableCell className="text-right">
                          {Math.round(brand.price_mean).toLocaleString()} Kč
                        </TableCell>
                        <TableCell className="text-right">
                          {Math.round(brand.price_median).toLocaleString()} Kč
                        </TableCell>
                        <TableCell className="text-right">
                          {Math.round(brand.year_mean)}
                        </TableCell>
                        <TableCell className="text-right">
                          {Math.round(brand.mileage_mean).toLocaleString()} km
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Preprocessing Analysis */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            Data Preprocessing for Clustering
          </CardTitle>
          <CardDescription>
            Preparing data for machine learning: feature selection, scaling, and
            handling missing values
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="p-4 bg-muted/50 rounded-lg">
            <p className="text-sm leading-relaxed">
              Before applying clustering algorithms, we must preprocess the raw
              data to ensure optimal results. This involves selecting relevant
              features, handling missing values, scaling numeric features, and
              encoding categorical variables. Our preprocessing strategy is
              data-driven, based on the insights from our exploratory analysis
              above.
            </p>
          </div>

          {/* Feature Selection */}
          <div>
            <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
              <CheckCircle className="h-5 w-5 text-green-600" />
              1. Feature Selection Strategy
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 bg-green-50 dark:bg-green-950 rounded-lg border border-green-200 dark:border-green-800">
                <h4 className="font-semibold text-green-900 dark:text-green-100 mb-2">
                  ✅ Included Features
                </h4>
                <div className="space-y-2 text-sm">
                  <div>
                    <strong>Numeric (5):</strong> price, year, mileage,
                    engine_volume, power
                  </div>
                  <div>
                    <strong>Categorical (4):</strong> brand, fuel_type,
                    body_type, transmission
                  </div>
                  <div className="mt-2 text-xs text-green-700 dark:text-green-300">
                    <strong>Rationale:</strong> Power has 0.71 correlation with
                    price (strongest!). Limited to 4 categorical features to
                    avoid dimension explosion after encoding. Brand captures
                    luxury vs economy, fuel_type captures green vehicles,
                    body_type captures use cases, transmission captures market
                    segment.
                  </div>
                </div>
              </div>

              <div className="p-4 bg-red-50 dark:bg-red-950 rounded-lg border border-red-200 dark:border-red-800">
                <h4 className="font-semibold text-red-900 dark:text-red-100 mb-2">
                  ❌ Excluded Features
                </h4>
                <div className="space-y-2 text-sm">
                  <div>
                    <strong>listing_id, url, scraped_at:</strong> Metadata, not
                    features
                  </div>
                  <div>
                    <strong>title:</strong> Already extracted brand from it
                  </div>
                  <div>
                    <strong>model:</strong> Too high cardinality (100+ unique
                    values)
                  </div>
                  <div>
                    <strong>gearbox:</strong> Redundant with transmission
                  </div>
                  <div>
                    <strong>seller, location, color:</strong> Weak predictors,
                    adds noise
                  </div>
                  <div>
                    <strong>additional_info:</strong> Unstructured text
                  </div>
                  <div className="mt-2 text-xs text-red-700 dark:text-red-300">
                    <strong>Rationale:</strong> Reducing from 14 to 9 features
                    prevents dimension explosion while keeping the most
                    informative variables.
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Scaling Method */}
          <div>
            <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-blue-600" />
              2. Scaling Method: Power Transform (Yeo-Johnson)
            </h3>
            <div className="p-4 bg-blue-50 dark:bg-blue-950 rounded-lg border border-blue-200 dark:border-blue-800">
              <p className="text-sm leading-relaxed mb-3">
                Our features have vastly different scales (price: 15k-8.79M Kč,
                year: 1996-2026) AND right-skewed distributions (mean &gt;
                median for price, power, mileage). Power Transform normalizes
                AND scales in one step.
              </p>
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="p-2 bg-green-100 dark:bg-green-900 rounded border-2 border-green-500">
                  <strong>✓ Power Transform</strong>
                  <div className="text-muted-foreground mt-1">
                    Yeo-Johnson → Normal distribution + scaled
                  </div>
                </div>
                <div className="p-2 bg-gray-100 dark:bg-gray-800 rounded opacity-60">
                  <strong>Standard Scaler</strong>
                  <div className="text-muted-foreground mt-1">
                    (x - μ) / σ → Preserves skew
                  </div>
                </div>
                <div className="p-2 bg-gray-100 dark:bg-gray-800 rounded opacity-60">
                  <strong>MinMax Scaler</strong>
                  <div className="text-muted-foreground mt-1">
                    [0, 1] → Sensitive to outliers
                  </div>
                </div>
              </div>
              <p className="text-sm mt-3 text-blue-900 dark:text-blue-100">
                <strong>Why Power Transform?</strong> Our EDA showed heavily
                right-skewed distributions (price, power). Yeo-Johnson
                transformation makes them more Gaussian-like, improving
                clustering performance. Works with negative values (unlike
                Box-Cox), handles zeros, and makes distances more meaningful in
                K-Means/Hierarchical algorithms.
              </p>
            </div>
          </div>

          {/* Outlier Strategy */}
          <div>
            <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-orange-600" />
              3. Outlier Strategy: Remove ONLY errors from power
            </h3>
            <div className="p-4 bg-orange-50 dark:bg-orange-950 rounded-lg border border-orange-200 dark:border-orange-800">
              <p className="text-sm leading-relaxed mb-3">
                Smart outlier removal: KEEP luxury vehicles (they&apos;re
                legitimate), but REMOVE obvious data errors from power column.
              </p>
              <div className="grid grid-cols-3 gap-3 text-xs mb-3">
                <div className="p-2 bg-green-100 dark:bg-green-900 rounded border-2 border-green-500">
                  <strong>✓ Price Outliers</strong>
                  <div className="text-muted-foreground mt-1">&gt;1.54M Kč</div>
                  <div className="mt-1 text-green-700 dark:text-green-300">
                    KEEP - Legitimate luxury (Porsche, Ferrari)
                  </div>
                </div>
                <div className="p-2 bg-red-100 dark:bg-red-900 rounded border-2 border-red-500">
                  <strong>✗ Power Outliers</strong>
                  <div className="text-muted-foreground mt-1">
                    &gt;~400 kW (IQR × 3.0)
                  </div>
                  <div className="mt-1 text-red-700 dark:text-red-300">
                    REMOVE - 1499 kW = 2000 HP impossible!
                  </div>
                </div>
                <div className="p-2 bg-green-100 dark:bg-green-900 rounded border-2 border-green-500">
                  <strong>✓ Mileage Outliers</strong>
                  <div className="text-muted-foreground mt-1">&gt;361k km</div>
                  <div className="mt-1 text-green-700 dark:text-green-300">
                    KEEP - Fleet/taxi vehicles
                  </div>
                </div>
              </div>
              <p className="text-sm text-orange-900 dark:text-orange-100">
                <strong>Decision:</strong> Use IQR method with{" "}
                <strong>threshold=3.0</strong> (instead of 1.5) applied ONLY to
                power column. This removes the impossible 1,499 kW (Bugatti
                Chiron has ~1,100 kW max) while preserving legitimate supercars
                around 300-400 kW. Price and mileage outliers are KEPT as
                they&apos;re real data representing luxury and fleet segments.
              </p>
            </div>
          </div>

          {/* Missing Values Strategy */}
          <div>
            <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
              <XCircle className="h-5 w-5 text-purple-600" />
              4. Missing Values: Smart Auto Imputation
            </h3>
            <div className="p-4 bg-purple-50 dark:bg-purple-950 rounded-lg border border-purple-200 dark:border-purple-800">
              <p className="text-sm leading-relaxed mb-3">
                From our missing values analysis, fuel_type has 39% missing,
                while power, transmission have 5-7% missing. Dropping rows would
                lose nearly 40% of data—unacceptable. We use{" "}
                <strong>AUTO strategy</strong>: intelligent per-column
                imputation.
              </p>
              <div className="grid grid-cols-2 gap-3 text-xs mb-3">
                <div className="p-2 bg-white dark:bg-gray-900 rounded border-2 border-purple-300">
                  <strong>Numeric Features → MEDIAN</strong>
                  <div className="mt-1 text-muted-foreground">
                    price, year, mileage, engine_volume, power
                  </div>
                  <div className="mt-1 text-purple-700 dark:text-purple-300">
                    ✓ Robust to luxury outliers
                  </div>
                  <div className="text-purple-700 dark:text-purple-300">
                    ✓ Preserves distribution shape
                  </div>
                </div>
                <div className="p-2 bg-white dark:bg-gray-900 rounded border-2 border-purple-300">
                  <strong>Categorical Features → MODE</strong>
                  <div className="mt-1 text-muted-foreground">
                    brand, fuel_type, body_type, transmission
                  </div>
                  <div className="mt-1 text-purple-700 dark:text-purple-300">
                    ✓ Market-representative (e.g., Benzín)
                  </div>
                  <div className="text-purple-700 dark:text-purple-300">
                    ✓ Maintains categorical integrity
                  </div>
                </div>
              </div>
              <p className="text-sm text-purple-900 dark:text-purple-100">
                <strong>Why AUTO (MEDIAN/MODE)?</strong> Applies the right
                strategy automatically per column type. MEDIAN is resistant to
                outliers (mean price would be skewed by Lamborghinis at 8.79M
                Kč). MODE reflects Czech market defaults (Benzín fuel,
                Automatická transmission). Single strategy preserves ~97% of
                data while maintaining statistical validity.
              </p>
            </div>
          </div>

          {/* Preprocessing Results */}
          {preprocessingResult && (
            <div>
              <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
                <CheckCircle className="h-5 w-5 text-green-600" />
                5. Preprocessing Results
              </h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4 bg-muted rounded-lg">
                  <p className="text-sm text-muted-foreground">Original Data</p>
                  <p className="text-2xl font-bold">
                    {preprocessingResult.original_shape?.[0].toLocaleString()} ×{" "}
                    {preprocessingResult.original_shape?.[1]}
                  </p>
                </div>
                <div className="p-4 bg-green-100 dark:bg-green-900 rounded-lg">
                  <p className="text-sm text-muted-foreground">
                    Preprocessed Data
                  </p>
                  <p className="text-2xl font-bold">
                    {preprocessingResult.processed_shape?.[0].toLocaleString()}{" "}
                    × {preprocessingResult.processed_shape?.[1]}
                  </p>
                </div>
                <div className="p-4 bg-muted rounded-lg">
                  <p className="text-sm text-muted-foreground">
                    Features Selected
                  </p>
                  <p className="text-2xl font-bold">
                    {preprocessingResult.n_features}
                  </p>
                </div>
                <div className="p-4 bg-muted rounded-lg">
                  <p className="text-sm text-muted-foreground">
                    Records Retained
                  </p>
                  <p className="text-2xl font-bold text-green-600">
                    {(
                      ((preprocessingResult.processed_shape?.[0] || 0) /
                        (preprocessingResult.original_shape?.[0] || 1)) *
                      100
                    ).toFixed(1)}
                    %
                  </p>
                </div>
              </div>
              <div className="mt-4 p-4 bg-muted/50 rounded-lg">
                <p className="text-sm">
                  <strong>Final Feature Set:</strong>{" "}
                  {preprocessingResult.features?.join(", ")}
                </p>
              </div>
            </div>
          )}

          {/* Call to Action */}
          <Alert>
            <Info className="h-4 w-4" />
            <AlertTitle>Ready for Clustering</AlertTitle>
            <AlertDescription>
              With data properly preprocessed, we&apos;re now ready to apply
              clustering algorithms (K-Means, Hierarchical, DBSCAN) to discover
              natural groupings in the Czech automotive market. Visit the{" "}
              <a href="/clustering" className="font-medium underline">
                Clustering
              </a>{" "}
              page to experiment with different methods and parameters.
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>

      {/* Key Insights */}
      <Card className="border-primary">
        <CardHeader>
          <CardTitle>Key Insights</CardTitle>
          <CardDescription>
            Summary of important findings from the analysis
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <Alert>
              <Info className="h-4 w-4" />
              <AlertTitle>Dataset Quality</AlertTitle>
              <AlertDescription>
                The dataset contains{" "}
                {datasetInfo?.total_records.toLocaleString()} car listings with{" "}
                {datasetInfo?.total_columns} features. Data quality is generally
                good with minimal missing values in critical columns.
              </AlertDescription>
            </Alert>

            <Alert>
              <TrendingUp className="h-4 w-4" />
              <AlertTitle>Price Range</AlertTitle>
              <AlertDescription>
                Car prices range from affordable to premium segments. The
                distribution shows most cars are concentrated in the mid-price
                range, making the dataset representative of the Czech market.
              </AlertDescription>
            </Alert>

            <Alert>
              <Database className="h-4 w-4" />
              <AlertTitle>Popular Brands</AlertTitle>
              <AlertDescription>
                {brandAnalysis &&
                  brandAnalysis.brand_statistics &&
                  brandAnalysis.brand_statistics.length > 0 && (
                    <>
                      The top 3 brands by listing count are{" "}
                      <strong>
                        {brandAnalysis.brand_statistics
                          .slice(0, 3)
                          .map((b) => b.brand)
                          .join(", ")}
                      </strong>
                      . This reflects the popularity of these brands in the
                      Czech automotive market.
                    </>
                  )}
              </AlertDescription>
            </Alert>

            <Alert>
              <AlertCircle className="h-4 w-4" />
              <AlertTitle>Next Steps</AlertTitle>
              <AlertDescription>
                This analysis provides a foundation for clustering experiments.
                Visit the{" "}
                <a href="/clustering" className="font-medium underline">
                  Clustering
                </a>{" "}
                page to perform advanced analysis with different preprocessing
                methods and clustering algorithms.
              </AlertDescription>
            </Alert>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
