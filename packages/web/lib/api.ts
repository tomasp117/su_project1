import type {
  DatasetInfo,
  SummaryStatistics,
  MissingValues,
  CorrelationMatrix,
  DistributionData,
  CategoryCount,
  BrandAnalysis,
  PreprocessingConfig,
  PreprocessingResult,
  ClusteringConfig,
  ClusteringResult,
  ClusterAnalysis,
  Visualization2D,
  FilterCarsRequest,
  FilterCarsResponse,
  PreprocessingPreviewResult,
} from "./types";

const API_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

// Generic fetch wrapper with error handling
async function fetchAPI<T>(
  endpoint: string,
  options?: RequestInit
): Promise<T> {
  const response = await fetch(`${API_URL}${endpoint}`, {
    headers: {
      "Content-Type": "application/json",
      ...options?.headers,
    },
    ...options,
  });

  if (!response.ok) {
    const error = await response
      .json()
      .catch(() => ({ detail: "Unknown error" }));
    throw new Error(error.detail || `API error: ${response.status}`);
  }

  return response.json();
}

// EDA Endpoints
export const api = {
  // Dataset Information
  getDatasetInfo: () => fetchAPI<DatasetInfo>("/api/dataset-info"),

  getSummaryStatistics: () =>
    fetchAPI<SummaryStatistics>("/api/summary-statistics"),

  getMissingValues: () => fetchAPI<MissingValues>("/api/missing-values"),

  getCorrelationMatrix: () =>
    fetchAPI<CorrelationMatrix>("/api/correlation-matrix"),

  getDistribution: (column: string, bins: number = 30) =>
    fetchAPI<DistributionData>(`/api/distribution/${column}?bins=${bins}`),

  getCountByCategory: (column: string, topN: number = 15) =>
    fetchAPI<CategoryCount[]>(`/api/count-by-category/${column}?top_n=${topN}`),

  getBrandAnalysis: (topN: number = 15) =>
    fetchAPI<BrandAnalysis>(`/api/brand-analysis?top_n=${topN}`),

  filterCars: (
    filters: FilterCarsRequest,
    limit: number = 100,
    offset: number = 0
  ) =>
    fetchAPI<FilterCarsResponse>(
      `/api/filter-cars?limit=${limit}&offset=${offset}`,
      {
        method: "POST",
        body: JSON.stringify(filters),
      }
    ),

  // Clustering Endpoints
  clustering: {
    preprocess: (config: PreprocessingConfig) =>
      fetchAPI<PreprocessingResult>("/api/clustering/preprocess", {
        method: "POST",
        body: JSON.stringify(config),
      }),

    elbowMethod: (config: PreprocessingConfig, maxK: number = 10) =>
      fetchAPI<{
        k_values: number[];
        sse_values: number[];
        silhouette_scores: number[];
      }>("/api/clustering/elbow-method", {
        method: "POST",
        body: JSON.stringify({ preprocessing_config: config, max_k: maxK }),
      }),

    dendrogram: (config: PreprocessingConfig) =>
      fetchAPI<{
        icoord: number[][];
        dcoord: number[][];
        ivl: string[];
        leaves: number[];
        color_list: string[];
        linkage_matrix: number[][];
        n_samples: number;
      }>("/api/clustering/dendrogram", {
        method: "POST",
        body: JSON.stringify({ preprocessing_config: config }),
      }),

    dbscanParams: (config: PreprocessingConfig) =>
      fetchAPI<{
        parameter_search_results: {
          eps: number;
          min_samples: number;
          n_clusters: number;
          n_noise: number;
          silhouette_score: number;
          noise_percentage: number;
        }[];
        best_params: { eps: number; min_samples: number };
        best_silhouette_score: number;
        recommendation: string;
      }>("/api/clustering/dbscan-params", {
        method: "POST",
        body: JSON.stringify({ preprocessing_config: config }),
      }),

    perform: (config: ClusteringConfig) =>
      fetchAPI<ClusteringResult>("/api/clustering/perform", {
        method: "POST",
        body: JSON.stringify(config),
      }),

    analyze: (params: {
      preprocessing_config: PreprocessingConfig;
      clustering_result: ClusteringResult;
      interpretation_features?: string[];
    }) =>
      fetchAPI<{
        analysis: {
          n_clusters: number;
          method: string;
          cluster_profiles: ClusterAnalysis[];
          total_clustered_samples: number;
        };
        interpretation: {
          interpretations: Array<{
            cluster_id: number;
            interpretation: string;
            size: number;
            key_characteristics: Record<string, { mean: number; vs_overall: string }>;
          }>;
          method: string;
        };
      }>("/api/clustering/analyze", {
        method: "POST",
        body: JSON.stringify(params),
      }),

    visualize2D: (params: {
      preprocessing_config: PreprocessingConfig;
      clustering_result: ClusteringResult;
      method: "pca" | "tsne";
    }) =>
      fetchAPI<Visualization2D>("/api/clustering/visualize-2d", {
        method: "POST",
        body: JSON.stringify(params),
      }),

    silhouetteAnalysis: (params: {
      preprocessing_config: PreprocessingConfig;
      clustering_result: ClusteringResult;
    }) =>
      fetchAPI<{
        overall_silhouette_score: number;
        cluster_silhouette_scores: Record<
          string,
          {
            mean: number;
            min: number;
            max: number;
            std: number;
          }
        >;
        interpretation: string;
        warning?: string;
      }>("/api/clustering/silhouette", {
        method: "POST",
        body: JSON.stringify(params),
      }),
  },
  testPreprocessing: (
    config: PreprocessingConfig & {
      preview_type: "encoding" | "features" | "outliers" | "missing";
      limit: number;
      offset: number;
    }
  ) =>
    fetchAPI<PreprocessingPreviewResult>("/api/clustering/test-preprocessing", {
      method: "POST",
      body: JSON.stringify(config),
    }),

  previewPreprocessing: (params: {
    columns: string[];
    preview_type: "encoding" | "scaling" | "outliers" | "missing";
    encoding_strategy?: string;
    scaling_method?: string;
    outlier_method?: string;
    missing_strategy?: string;
  }) =>
    fetchAPI<{
      encoding_preview?: Record<string, unknown>;
      scaling_preview?: Record<string, unknown>;
      outliers_preview?: Record<string, unknown>;
      missing_preview?: Record<string, unknown>;
      total_outliers?: number;
      total_rows?: number;
      total_missing?: number;
    }>("/api/clustering/preview", {
      method: "POST",
      body: JSON.stringify(params),
    }),
};
