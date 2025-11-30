/* eslint-disable @typescript-eslint/no-explicit-any */
// TypeScript types for API responses

export interface DatasetInfo {
  total_records: number;
  total_columns: number;
  columns: string[];
  dtypes: Record<string, string>;
  memory_usage: string;
}

export interface SummaryStatistics {
  [column: string]: {
    count: number;
    mean: number | null;
    std: number | null;
    min: number | null;
    "25%": number | null;
    "50%": number | null;
    "75%": number | null;
    max: number | null;
  };
}

export interface MissingValues {
  counts: Record<string, number>;
  percentages: Record<string, number>;
}

export interface CorrelationMatrix {
  columns: string[];
  data: number[][];
}

export interface DistributionData {
  type: "numeric" | "categorical";
  bins?: number[];
  counts: number[];
  values?: number[]; // Raw values for box plots
  stats?: Record<string, number>;
  categories?: string[];
  unique_count?: number;
}

export interface CategoryCount {
  category: string;
  count: number;
}

export interface BrandAnalysis {
  total_brands: number;
  top_brands: Array<{
    brand: string;
    count: number;
  }>;
  brand_statistics: Array<{
    brand: string;
    price_mean: number;
    price_median: number;
    price_count: number;
    year_mean: number;
    mileage_mean: number;
    power_mean: number;
  }>;
  brand_statistics_top?: Array<{
    brand: string;
    price_mean: number;
    price_median: number;
    price_count: number;
    year_mean: number;
    mileage_mean: number;
    power_mean: number;
  }>;
}

export interface PreprocessingConfig {
  scaling_method: "standard" | "minmax" | "power" | "none";
  feature_selection: "manual" | "all_numeric" | "selectkbest";
  selected_features?: string[];
  k_best?: number;
  score_func?: "chi2" | "f_classif";
  outlier_method: "iqr" | "zscore" | "none";
  outlier_threshold?: number;
  outlier_columns?: string[]; // Specific columns to check for outliers
  missing_value_strategy: "drop" | "mean" | "median" | "mode" | "auto";
}

export interface PreprocessingResult {
  status: string;
  original_shape: [number, number];
  processed_shape: [number, number];
  preprocessed_shape?: [number, number]; // Alias for processed_shape
  features: string[];
  selected_features?: string[]; // Alias for features
  n_features: number;
  n_samples: number;
  scaler_type?: string;
  outliers_removed?: number;
}

export interface ClusteringConfig {
  method: "kmeans" | "hierarchical" | "dbscan";
  n_clusters?: number;
  linkage?: "ward" | "complete" | "average" | "single";
  eps?: number;
  min_samples?: number;
  preprocessing_config: PreprocessingConfig;
}

export interface ClusteringResult {
  method: string;
  n_clusters: number;
  cluster_labels: number[]; // Backend returns cluster_labels, not labels
  cluster_sizes: Record<number, number>;
  n_noise?: number; // For DBSCAN - number of noise points
  metrics: {
    silhouette_score: number;
    calinski_harabasz_score: number;
    davies_bouldin_score: number;
  };
}

export interface ClusterAnalysis {
  cluster_id: number;
  size: number;
  percentage: number;
  feature_statistics: Record<
    string,
    {
      mean: number;
      median: number;
      std: number;
      min: number;
      max: number;
    }
  >;
}

export interface Visualization2D {
  method: "pca" | "tsne";
  x: number[];
  y: number[];
  labels: number[];
  explained_variance?: number[];
}

export interface CarListing {
  listing_id?: string;
  title: string;
  price: number;
  year: number;
  mileage: number;
  fuel_type?: string;
  transmission?: string;
  body_type?: string;
  color?: string;
  engine_volume?: number;
  power?: number;
  brand?: string;
  model?: string;
  url?: string;
  [key: string]: any; // Allow additional fields
}

export interface FilterCarsRequest {
  column?: string;
  values?: string[] | string | number[] | number;
  min_value?: number;
  max_value?: number;
  indices?: number[];
}

export interface FilterCarsResponse {
  total_count: number;
  limit: number;
  offset: number;
  listings: CarListing[];
}

export interface PreprocessingPreviewResult {
  summary: Record<string, any>;
  before?: { columns: string[]; values: any[][] };
  after?: { columns: string[]; values: any[][] };
  features?: string[];
  outliers?: { count: number; columns: string[]; values: any[][] };
  missing?: Record<string, { count: number; action: string }>;
  total_pages?: number;
}
