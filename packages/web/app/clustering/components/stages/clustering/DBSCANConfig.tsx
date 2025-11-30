/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Loader2 } from "lucide-react";
import { PreprocessingConfig } from "@/lib/types";
import { ClusteringParams, ClusteringResults } from "../Stage3Clustering";

interface DBSCANConfigProps {
  preprocessingConfig: PreprocessingConfig;
  params: ClusteringParams;
  onParamsChange: (updates: Partial<ClusteringParams>) => void;
  onClusteringComplete: (results: ClusteringResults) => void;
}

export function DBSCANConfig({
  preprocessingConfig,
  params,
  onParamsChange,
  onClusteringComplete,
}: DBSCANConfigProps) {
  const [showParamSearch, setShowParamSearch] = useState(false);

  // Fetch DBSCAN parameter search
  const {
    data: paramSearchData,
    isLoading: paramSearchLoading,
    refetch: fetchParamSearch,
  } = useQuery({
    queryKey: ["dbscan-params", preprocessingConfig],
    queryFn: () => api.clustering.dbscanParams(preprocessingConfig),
    enabled: false,
  });

  // Clustering execution mutation
  const clusteringMutation = useMutation({
    mutationFn: () =>
      api.clustering.perform({
        preprocessing_config: preprocessingConfig,
        method: "dbscan",
        eps: params.eps,
        min_samples: params.min_samples,
      }),
    onSuccess: (data) => {
      const results: ClusteringResults = {
        method: "dbscan",
        n_clusters: data.n_clusters,
        labels: data.cluster_labels,
        n_samples: data.cluster_labels.length,
        silhouette_score: data.metrics.silhouette_score,
        calinski_harabasz_score: data.metrics.calinski_harabasz_score,
        davies_bouldin_score: data.metrics.davies_bouldin_score,
        preprocessing_config: preprocessingConfig,
        algorithm_params: params,
      };
      onClusteringComplete(results);
    },
  });

  const handleShowParamSearch = () => {
    setShowParamSearch(true);
    fetchParamSearch();
  };

  const handleRunClustering = () => {
    clusteringMutation.mutate();
  };

  const handleUseParams = (eps: number, min_samples: number) => {
    onParamsChange({ eps, min_samples });
  };

  return (
    <div className="space-y-6">
      {/* Algorithm Description */}
      <Card className="p-4 bg-muted/50">
        <h3 className="font-semibold text-sm mb-2">About DBSCAN</h3>
        <p className="text-xs text-muted-foreground">
          DBSCAN (Density-Based Spatial Clustering) finds clusters based on
          density. It can discover clusters of arbitrary shape and automatically
          identifies outliers. Does not require specifying K, but needs eps
          (neighborhood radius) and min_samples (minimum points per cluster).
        </p>
      </Card>

      {/* Configuration */}
      <div className="space-y-4">
        {/* Epsilon */}
        <div className="space-y-2">
          <label className="text-sm font-medium">
            Epsilon (eps) - Neighborhood Radius
          </label>
          <input
            type="number"
            min={0.1}
            max={10}
            step={0.1}
            value={params.eps || 0.5}
            onChange={(e) =>
              onParamsChange({ eps: parseFloat(e.target.value) })
            }
            className="w-full px-3 py-2 border rounded-md text-sm"
          />
          <p className="text-xs text-muted-foreground">
            Maximum distance between two points to be considered neighbors
          </p>
        </div>

        {/* Min Samples */}
        <div className="space-y-2">
          <label className="text-sm font-medium">
            Min Samples - Minimum Cluster Size
          </label>
          <input
            type="number"
            min={2}
            max={50}
            value={params.min_samples || 5}
            onChange={(e) =>
              onParamsChange({ min_samples: parseInt(e.target.value) })
            }
            className="w-full px-3 py-2 border rounded-md text-sm"
          />
          <p className="text-xs text-muted-foreground">
            Minimum number of points required to form a dense region (cluster)
          </p>
        </div>

        {/* Parameter Search Button */}
        <Button
          variant="outline"
          onClick={handleShowParamSearch}
          disabled={paramSearchLoading}
          className="w-full"
        >
          {paramSearchLoading && (
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
          )}
          Find Optimal Parameters
        </Button>
      </div>

      {/* Parameter Search Results */}
      {showParamSearch && paramSearchData && (
        <Card className="p-4">
          <h3 className="font-semibold text-sm mb-4">
            Parameter Search Results
          </h3>

          {/* Recommended Parameters */}
          <div className="mb-4 p-3 bg-blue-50 dark:bg-blue-950/20 rounded-lg">
            <p className="text-xs font-medium text-blue-900 dark:text-blue-100 mb-2">
              💡 Recommended Parameters:
            </p>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-blue-700 dark:text-blue-300">
                  Epsilon:
                </span>{" "}
                <span className="font-medium">
                  {paramSearchData.best_params.eps?.toFixed(2)}
                </span>
              </div>
              <div>
                <span className="text-blue-700 dark:text-blue-300">
                  Min Samples:
                </span>{" "}
                <span className="font-medium">
                  {paramSearchData.best_params.min_samples}
                </span>
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                handleUseParams(
                  paramSearchData.best_params.eps,
                  paramSearchData.best_params.min_samples
                )
              }
              className="mt-2 w-full"
            >
              Use These Parameters
            </Button>
          </div>

          {/* Parameter Grid */}
          <div className="border rounded-lg overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Eps</TableHead>
                  <TableHead>Min Samples</TableHead>
                  <TableHead>Clusters</TableHead>
                  <TableHead>Noise Points</TableHead>
                  <TableHead>Silhouette</TableHead>
                  <TableHead></TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {paramSearchData.parameter_search_results
                  ?.slice(0, 10)
                  .map((row: any, idx: number) => (
                    <TableRow key={idx}>
                      <TableCell className="text-xs">
                        {row.eps?.toFixed(2)}
                      </TableCell>
                      <TableCell className="text-xs">
                        {row.min_samples}
                      </TableCell>
                      <TableCell className="text-xs">
                        {row.n_clusters}
                      </TableCell>
                      <TableCell className="text-xs">
                        {row.n_noise || "N/A"}
                      </TableCell>
                      <TableCell className="text-xs">
                        {row.silhouette_score >= 0
                          ? row.silhouette_score.toFixed(3)
                          : "N/A"}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() =>
                            handleUseParams(row.eps, row.min_samples)
                          }
                        >
                          Use
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </div>
          <p className="text-xs text-muted-foreground mt-2">
            Showing top 10 parameter combinations. Higher silhouette scores are
            better.
          </p>
        </Card>
      )}

      {/* Run Clustering Button */}
      <Card className="p-4 bg-primary/5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">Ready to cluster?</p>
            <p className="text-xs text-muted-foreground">
              DBSCAN with eps={params.eps || 0.5}, min_samples=
              {params.min_samples || 5}
            </p>
          </div>
          <Button
            onClick={handleRunClustering}
            disabled={clusteringMutation.isPending}
          >
            {clusteringMutation.isPending && (
              <Loader2 className="h-4 w-4 animate-spin mr-2" />
            )}
            Run Clustering
          </Button>
        </div>

        {/* Results Preview */}
        {clusteringMutation.isSuccess && clusteringMutation.data && (
          <div className="mt-4 p-3 bg-green-50 dark:bg-green-950/20 rounded-lg">
            <p className="text-xs font-medium text-green-900 dark:text-green-100 mb-2">
              ✓ Clustering completed!
            </p>
            <div className="grid grid-cols-4 gap-4 text-xs">
              <div>
                <span className="text-muted-foreground">Clusters:</span>{" "}
                <span className="font-medium">
                  {clusteringMutation.data.n_clusters}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">Noise:</span>{" "}
                <span className="font-medium">
                  {clusteringMutation.data.n_noise || 0}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">Silhouette:</span>{" "}
                <span className="font-medium">
                  {clusteringMutation.data.metrics.silhouette_score?.toFixed(3)}
                </span>
              </div>
              <div>
                <span className="text-muted-foreground">Samples:</span>{" "}
                <span className="font-medium">
                  {clusteringMutation.data.cluster_labels.length}
                </span>
              </div>
            </div>
          </div>
        )}

        {clusteringMutation.isError && (
          <div className="mt-4 p-3 bg-red-50 dark:bg-red-950/20 rounded-lg">
            <p className="text-xs font-medium text-red-900 dark:text-red-100">
              ✗ Error: {String(clusteringMutation.error)}
            </p>
          </div>
        )}
      </Card>
    </div>
  );
}
