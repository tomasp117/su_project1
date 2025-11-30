/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Loader2 } from "lucide-react";
import dynamic from "next/dynamic";
import { PreprocessingConfig } from "@/lib/types";
import { ClusteringParams, ClusteringResults } from "../Stage3Clustering";

const Plot = dynamic(() => import("react-plotly.js"), { ssr: false });

interface HierarchicalConfigProps {
  preprocessingConfig: PreprocessingConfig;
  params: ClusteringParams;
  onParamsChange: (updates: Partial<ClusteringParams>) => void;
  onClusteringComplete: (results: ClusteringResults) => void;
}

export function HierarchicalConfig({
  preprocessingConfig,
  params,
  onParamsChange,
  onClusteringComplete,
}: HierarchicalConfigProps) {
  const [showDendrogram, setShowDendrogram] = useState(false);

  // Fetch dendrogram data
  const {
    data: dendrogramData,
    isLoading: dendrogramLoading,
    refetch: fetchDendrogram,
  } = useQuery({
    queryKey: ["dendrogram", preprocessingConfig],
    queryFn: () => api.clustering.dendrogram(preprocessingConfig),
    enabled: false,
  });

  // Clustering execution mutation
  const clusteringMutation = useMutation({
    mutationFn: () =>
      api.clustering.perform({
        preprocessing_config: preprocessingConfig,
        method: "hierarchical",
        n_clusters: params.n_clusters,
        linkage: params.linkage_method,
      }),
    onSuccess: (data) => {
      const results: ClusteringResults = {
        method: "hierarchical",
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

  const handleShowDendrogram = () => {
    setShowDendrogram(true);
    fetchDendrogram();
  };

  const handleRunClustering = () => {
    clusteringMutation.mutate();
  };

  return (
    <div className="space-y-6">
      {/* Algorithm Description */}
      <Card className="p-4 bg-muted/50">
        <h3 className="font-semibold text-sm mb-2">
          About Hierarchical Clustering
        </h3>
        <p className="text-xs text-muted-foreground">
          Hierarchical (Agglomerative) clustering builds a tree of clusters by
          iteratively merging the closest pairs. The dendrogram shows the
          merging process, helping you decide where to cut the tree to get K
          clusters.
        </p>
      </Card>

      {/* Configuration */}
      <div className="space-y-4">
        {/* Number of Clusters */}
        <div className="space-y-2">
          <label className="text-sm font-medium">Number of Clusters (K)</label>
          <input
            type="number"
            min={2}
            max={20}
            value={params.n_clusters || 3}
            onChange={(e) =>
              onParamsChange({ n_clusters: parseInt(e.target.value) })
            }
            className="w-full px-3 py-2 border rounded-md text-sm"
          />
          <p className="text-xs text-muted-foreground">
            Use the dendrogram to decide where to cut the tree
          </p>
        </div>

        {/* Linkage Method */}
        <div className="space-y-2">
          <label className="text-sm font-medium">Linkage Method</label>
          <Select
            value={params.linkage_method || "ward"}
            onValueChange={(value: any) =>
              onParamsChange({ linkage_method: value })
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ward">
                Ward (minimizes variance - recommended)
              </SelectItem>
              <SelectItem value="complete">
                Complete (maximum distance)
              </SelectItem>
              <SelectItem value="average">Average (mean distance)</SelectItem>
              <SelectItem value="single">Single (minimum distance)</SelectItem>
            </SelectContent>
          </Select>
          <p className="text-xs text-muted-foreground">
            Ward linkage usually produces the most balanced clusters
          </p>
        </div>

        {/* Distance Metric */}
        <div className="space-y-2">
          <label className="text-sm font-medium">Distance Metric</label>
          <Select
            value={params.metric || "euclidean"}
            onValueChange={(value: any) => onParamsChange({ metric: value })}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="euclidean">
                Euclidean (straight-line distance)
              </SelectItem>
              <SelectItem value="manhattan">
                Manhattan (city-block distance)
              </SelectItem>
              <SelectItem value="cosine">Cosine (angle similarity)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Show Dendrogram Button */}
        <Button
          variant="outline"
          onClick={handleShowDendrogram}
          disabled={dendrogramLoading}
          className="w-full"
        >
          {dendrogramLoading && (
            <Loader2 className="h-4 w-4 animate-spin mr-2" />
          )}
          Show Dendrogram
        </Button>
      </div>

      {/* Dendrogram Visualization */}
      {showDendrogram && dendrogramData && (
        <Card className="p-4">
          <h3 className="font-semibold text-sm mb-4">Dendrogram</h3>
          <Plot
            data={dendrogramData.icoord.map((xCoords: number[], idx: number) => ({
              x: xCoords,
              y: dendrogramData.dcoord[idx],
              type: "scatter",
              mode: "lines",
              line: {
                color: dendrogramData.color_list[idx] || "rgb(99, 102, 241)",
                width: 2,
              },
              showlegend: false,
              hoverinfo: "y",
            }))}
            layout={{
              title: { text: "Hierarchical Clustering Dendrogram" },
              xaxis: {
                title: { text: "Sample Index" },
                showticklabels: false,
              },
              yaxis: { title: { text: "Distance" } },
              showlegend: false,
              height: 500,
              margin: { l: 60, r: 20, t: 60, b: 40 },
            }}
            config={{
              responsive: true,
              displayModeBar: true,
              displaylogo: false,
            }}
            className="w-full"
          />
          <div className="mt-3 p-3 bg-blue-50 dark:bg-blue-950/20 rounded-lg">
            <p className="text-xs font-medium text-blue-900 dark:text-blue-100 mb-1">
              💡 How to read the dendrogram:
            </p>
            <ul className="text-xs text-blue-700 dark:text-blue-300 space-y-1 list-disc list-inside">
              <li>
                Height of the U-shaped links represents the distance between
                clusters
              </li>
              <li>
                Large jumps in height suggest natural cluster boundaries
              </li>
              <li>
                Draw a horizontal line at a specific height to determine the
                number of clusters
              </li>
              <li>Used {dendrogramData.n_samples} samples for visualization</li>
            </ul>
          </div>
        </Card>
      )}

      {/* Run Clustering Button */}
      <Card className="p-4 bg-primary/5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium">Ready to cluster?</p>
            <p className="text-xs text-muted-foreground">
              Hierarchical with {params.n_clusters || 3} clusters (
              {params.linkage_method || "ward"} linkage)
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
