/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Loader2 } from "lucide-react";
import dynamic from "next/dynamic";
import { PreprocessingConfig } from "@/lib/types";
import { ClusteringParams, ClusteringResults } from "../Stage3Clustering";

const Plot = dynamic(() => import("react-plotly.js"), { ssr: false });

interface KMeansConfigProps {
  preprocessingConfig: PreprocessingConfig;
  params: ClusteringParams;
  onParamsChange: (updates: Partial<ClusteringParams>) => void;
  onClusteringComplete: (results: ClusteringResults) => void;
}

export function KMeansConfig({
  preprocessingConfig,
  params,
  onParamsChange,
  onClusteringComplete,
}: KMeansConfigProps) {
  const [showElbowChart, setShowElbowChart] = useState(false);

  // Fetch elbow method data
  const {
    data: elbowData,
    isLoading: elbowLoading,
    refetch: fetchElbowData,
  } = useQuery({
    queryKey: ["elbow-method", preprocessingConfig],
    queryFn: () => api.clustering.elbowMethod(preprocessingConfig, 10),
    enabled: false, // Only fetch when user clicks "Show Elbow Method"
  });

  // Clustering execution mutation
  const clusteringMutation = useMutation({
    mutationFn: () =>
      api.clustering.perform({
        preprocessing_config: preprocessingConfig,
        method: "kmeans",
        n_clusters: params.n_clusters,
      }),
    onSuccess: (data) => {
      // Automatically advance to results stage with the clustering data
      const results: ClusteringResults = {
        method: "kmeans",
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

  const handleShowElbow = () => {
    setShowElbowChart(true);
    fetchElbowData();
  };

  const handleRunClustering = () => {
    clusteringMutation.mutate();
  };

  return (
    <div className="space-y-6">
      {/* Algorithm Description */}
      <Card className="p-4 bg-muted/50">
        <h3 className="font-semibold text-sm mb-2">About K-Means</h3>
        <p className="text-xs text-muted-foreground">
          K-Means partitions data into K clusters by minimizing within-cluster
          variance. Each point belongs to the cluster with the nearest centroid.
          Fast and simple, but requires specifying K in advance.
        </p>
      </Card>

      {/* Number of Clusters Input */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <label className="text-sm font-medium">Number of Clusters (K)</label>
          <div className="flex items-center space-x-2">
            <input
              type="number"
              min={2}
              max={20}
              value={params.n_clusters || 3}
              onChange={(e) =>
                onParamsChange({ n_clusters: parseInt(e.target.value) })
              }
              className="w-20 px-3 py-1 border rounded-md text-sm"
            />
            <Button
              variant="outline"
              size="sm"
              onClick={handleShowElbow}
              disabled={elbowLoading}
            >
              {elbowLoading && (
                <Loader2 className="h-4 w-4 animate-spin mr-1" />
              )}
              Elbow Method
            </Button>
          </div>
        </div>
        <p className="text-xs text-muted-foreground">
          Use the Elbow Method to find the optimal number of clusters
        </p>
      </div>

      {/* Elbow Method Chart */}
      {showElbowChart && elbowData && (
        <Card className="p-4">
          <h3 className="font-semibold text-sm mb-4">Elbow Method Analysis</h3>
          <div className="space-y-4">
            {/* SSE Chart */}
            <div>
              <p className="text-xs font-medium mb-2">
                Within-Cluster Sum of Squares (SSE)
              </p>
              <Plot
                data={[
                  {
                    x: elbowData.k_values,
                    y: elbowData.sse_values,
                    type: "scatter",
                    mode: "lines+markers",
                    marker: { color: "rgb(59, 130, 246)", size: 8 },
                    line: { color: "rgb(59, 130, 246)", width: 2 },
                    name: "SSE",
                  },
                ]}
                layout={{
                  title: { text: "Elbow Curve - Find the 'elbow' point" },
                  xaxis: { title: { text: "Number of Clusters (K)" } },
                  yaxis: { title: { text: "SSE" } },
                  showlegend: false,
                  height: 300,
                  margin: { l: 50, r: 20, t: 40, b: 40 },
                }}
                config={{
                  responsive: true,
                  displayModeBar: true,
                  displaylogo: false,
                }}
                className="w-full"
              />
              <p className="text-xs text-muted-foreground mt-2">
                💡 Look for the elbow where the curve bends - that is often the
                optimal K
              </p>
            </div>

            {/* Silhouette Chart */}
            <div>
              <p className="text-xs font-medium mb-2">Silhouette Score</p>
              <Plot
                data={[
                  {
                    x: elbowData.k_values,
                    y: elbowData.silhouette_scores,
                    type: "scatter",
                    mode: "lines+markers",
                    marker: { color: "rgb(34, 197, 94)", size: 8 },
                    line: { color: "rgb(34, 197, 94)", width: 2 },
                    name: "Silhouette",
                  },
                ]}
                layout={{
                  title: { text: "Silhouette Score - Higher is better" },
                  xaxis: { title: { text: "Number of Clusters (K)" } },
                  yaxis: {
                    title: { text: "Silhouette Score" },
                    range: [-1, 1],
                  },
                  showlegend: false,
                  height: 300,
                  margin: { l: 50, r: 20, t: 40, b: 40 },
                }}
                config={{
                  responsive: true,
                  displayModeBar: true,
                  displaylogo: false,
                }}
                className="w-full"
              />
              <p className="text-xs text-muted-foreground mt-2">
                💡 Higher silhouette score means better-defined clusters (closer
                to 1.0 is ideal)
              </p>
            </div>

            {/* Recommendation */}
            <div className="bg-blue-50 dark:bg-blue-950/20 p-3 rounded-lg">
              <p className="text-xs font-medium text-blue-900 dark:text-blue-100 mb-1">
                Recommended: K ={" "}
                {elbowData.silhouette_scores.indexOf(
                  Math.max(...elbowData.silhouette_scores)
                ) + 2}
              </p>
              <p className="text-xs text-blue-700 dark:text-blue-300">
                Based on the highest silhouette score. Consider also checking
                the elbow curve.
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* Run Clustering Button */}
      <Card className="p-4 bg-primary/5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">Ready to cluster?</p>
            <p className="text-xs text-muted-foreground">
              K-Means with {params.n_clusters || 3} clusters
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
            <div className="grid grid-cols-3 gap-4 text-xs">
              <div>
                <span className="text-muted-foreground">Clusters:</span>{" "}
                <span className="font-medium">
                  {clusteringMutation.data.n_clusters}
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
