/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Loader2, Download, ArrowLeft } from "lucide-react";
import dynamic from "next/dynamic";
import { ClusteringResults } from "./Stage3Clustering";
import { PreprocessingConfig } from "@/lib/types";

const Plot = dynamic(() => import("react-plotly.js"), { ssr: false });

interface Stage4ResultsProps {
  clusteringResults: ClusteringResults | null;
  preprocessingConfig: PreprocessingConfig | null;
  onBack: () => void;
}

export function Stage4Results({
  clusteringResults,
  preprocessingConfig,
  onBack,
}: Stage4ResultsProps) {
  // Convert ClusteringResults to backend ClusteringResult format
  const getClusteringResult = () => {
    if (!clusteringResults) return null;
    return {
      method: clusteringResults.method,
      n_clusters: clusteringResults.n_clusters,
      cluster_labels: clusteringResults.labels, // Convert labels to cluster_labels
      cluster_sizes: {}, // Will be calculated by backend
      metrics: {
        silhouette_score: clusteringResults.silhouette_score || 0,
        calinski_harabasz_score: clusteringResults.calinski_harabasz_score || 0,
        davies_bouldin_score: clusteringResults.davies_bouldin_score || 0,
      },
    };
  };

  // Fetch detailed cluster analysis
  const { data: analysisData, isLoading: analysisLoading } = useQuery({
    queryKey: ["cluster-analysis", clusteringResults],
    queryFn: () =>
      api.clustering.analyze({
        preprocessing_config: preprocessingConfig!,
        clustering_result: getClusteringResult()!,
        interpretation_features: ["price", "year", "mileage"],
      }),
    enabled: !!clusteringResults && !!preprocessingConfig,
  });

  // Fetch 2D visualization data
  const { data: visualizationData, isLoading: vizLoading } = useQuery({
    queryKey: ["cluster-visualization", clusteringResults],
    queryFn: () =>
      api.clustering.visualize2D({
        preprocessing_config: preprocessingConfig!,
        clustering_result: getClusteringResult()!,
        method: "pca",
      }),
    enabled: !!clusteringResults && !!preprocessingConfig,
  });

  // Fetch silhouette analysis
  const { data: silhouetteData, isLoading: silhouetteLoading } = useQuery({
    queryKey: ["silhouette-analysis", clusteringResults],
    queryFn: () =>
      api.clustering.silhouetteAnalysis({
        preprocessing_config: preprocessingConfig!,
        clustering_result: getClusteringResult()!,
      }),
    enabled: !!clusteringResults && !!preprocessingConfig,
  });

  if (!clusteringResults) {
    return (
      <Card>
        <CardHeader>
          <h2 className="text-2xl font-bold">Clustering Results</h2>
          <p className="text-muted-foreground">
            No clustering results available. Please run clustering first.
          </p>
        </CardHeader>
        <CardContent>
          <Button onClick={onBack}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Back to Clustering
          </Button>
        </CardContent>
      </Card>
    );
  }

  const isLoading = analysisLoading || vizLoading || silhouetteLoading;

  console.log("Analysis Data:", analysisData);

  console.log("Visualization Data:", visualizationData);
  return (
    <div className="space-y-6">
      {/* Header with Summary */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-2xl font-bold">Clustering Results</h2>
              <p className="text-muted-foreground">
                {clusteringResults.method.toUpperCase()} -{" "}
                {clusteringResults.n_clusters} clusters found
              </p>
            </div>
            <Button variant="outline" onClick={onBack}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              Back to Configuration
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-4 border rounded-lg">
              <p className="text-sm text-muted-foreground">Total Samples</p>
              <p className="text-2xl font-bold">
                {clusteringResults.n_samples}
              </p>
            </div>
            <div className="p-4 border rounded-lg">
              <p className="text-sm text-muted-foreground">Clusters</p>
              <p className="text-2xl font-bold">
                {clusteringResults.n_clusters}
              </p>
            </div>
            <div className="p-4 border rounded-lg">
              <p className="text-sm text-muted-foreground">Silhouette Score</p>
              <p className="text-2xl font-bold">
                {clusteringResults.silhouette_score?.toFixed(3) || "N/A"}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {clusteringResults.silhouette_score
                  ? clusteringResults.silhouette_score > 0.5
                    ? "Good separation"
                    : clusteringResults.silhouette_score > 0.25
                    ? "Weak structure"
                    : "Poor separation"
                  : ""}
              </p>
            </div>
            <div className="p-4 border rounded-lg">
              <p className="text-sm text-muted-foreground">Calinski-Harabasz</p>
              <p className="text-2xl font-bold">
                {clusteringResults.calinski_harabasz_score?.toFixed(1) || "N/A"}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Higher is better
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      {isLoading ? (
        <Card>
          <CardContent className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin mr-2" />
            <span>Loading detailed analysis...</span>
          </CardContent>
        </Card>
      ) : (
        <Tabs defaultValue="overview" className="w-full">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="visualization">Visualization</TabsTrigger>
            <TabsTrigger value="analysis">Detailed Analysis</TabsTrigger>
            <TabsTrigger value="quality">Quality Metrics</TabsTrigger>
          </TabsList>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-4">
            <Card>
              <CardHeader>
                <h3 className="text-lg font-semibold">Cluster Distribution</h3>
              </CardHeader>
              <CardContent>
                {analysisData && analysisData.analysis && (
                  <>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Cluster</TableHead>
                          <TableHead>Size</TableHead>
                          <TableHead>Percentage</TableHead>
                          <TableHead>Description</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {analysisData.analysis.cluster_profiles?.map(
                          (profile: any) => {
                            const interp =
                              analysisData.interpretation?.interpretations?.find(
                                (i: any) => i.cluster_id === profile.cluster_id
                              );
                            return (
                              <TableRow key={profile.cluster_id}>
                                <TableCell className="font-medium">
                                  Cluster {profile.cluster_id}
                                </TableCell>
                                <TableCell>{profile.size}</TableCell>
                                <TableCell>
                                  {profile.percentage.toFixed(1)}%
                                </TableCell>
                                <TableCell className="text-sm text-muted-foreground">
                                  {interp?.interpretation || "—"}
                                </TableCell>
                              </TableRow>
                            );
                          }
                        )}
                      </TableBody>
                    </Table>

                    {/* Cluster Size Bar Chart */}
                    <div className="mt-6">
                      <Plot
                        data={[
                          {
                            x: analysisData.analysis.cluster_profiles.map(
                              (p: any) => `Cluster ${p.cluster_id}`
                            ),
                            y: analysisData.analysis.cluster_profiles.map(
                              (p: any) => p.size
                            ),
                            type: "bar",
                            marker: {
                              color: "rgb(59, 130, 246)",
                            },
                            text: analysisData.analysis.cluster_profiles.map(
                              (p: any) => `${p.size} cars`
                            ),
                            textposition: "auto",
                          },
                        ]}
                        layout={{
                          title: { text: "Cluster Sizes" },
                          xaxis: { title: { text: "Cluster" } },
                          yaxis: { title: { text: "Number of Cars" } },
                          height: 400,
                          margin: { l: 50, r: 20, t: 40, b: 40 },
                        }}
                        config={{
                          responsive: true,
                          displayModeBar: true,
                          displaylogo: false,
                        }}
                        className="w-full"
                      />
                    </div>
                  </>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Visualization Tab */}
          <TabsContent value="visualization" className="space-y-4">
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-semibold">
                      2D Cluster Visualization
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      PCA dimensionality reduction to 2D for visualization
                    </p>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {visualizationData && (
                  <Plot
                    data={[
                      {
                        x: visualizationData.x,
                        y: visualizationData.y,
                        mode: "markers",
                        type: "scatter",
                        marker: {
                          color: visualizationData.labels,
                          size: 8,
                          colorscale: "Viridis",
                          showscale: true,
                        },
                        text:
                          visualizationData.labels?.map(
                            (l: number) => `Cluster ${l}`
                          ) || [],

                        hovertemplate:
                          "%{text}<br>PC1: %{x:.2f}<br>PC2: %{y:.2f}<extra></extra>",
                      },
                    ]}
                    layout={{
                      title: { text: "Clusters in 2D Space (PCA)" },
                      xaxis: {
                        title: {
                          text: `PC1 (${
                            visualizationData.explained_variance?.[0]?.toFixed(
                              1
                            ) || "—"
                          }% variance)`,
                        },
                      },
                      yaxis: {
                        title: {
                          text: `PC2 (${
                            visualizationData.explained_variance?.[1]?.toFixed(
                              1
                            ) || "—"
                          }% variance)`,
                        },
                      },
                      height: 600,
                      hovermode: "closest",
                      margin: { l: 60, r: 60, t: 40, b: 60 },
                    }}
                    config={{
                      responsive: true,
                      displayModeBar: true,
                      displaylogo: false,
                    }}
                    className="w-full"
                  />
                )}
                <p className="text-xs text-muted-foreground mt-4">
                  💡 This visualization shows your high-dimensional clusters
                  projected into 2D space using PCA. Points close together are
                  similar, points far apart are different. The total variance
                  explained indicates how well this 2D representation captures
                  the original data structure.
                </p>
              </CardContent>
            </Card>
          </TabsContent>

          {/* Detailed Analysis Tab */}
          <TabsContent value="analysis" className="space-y-4">
            <Card>
              <CardHeader>
                <h3 className="text-lg font-semibold">
                  Cluster Characteristics
                </h3>
                <p className="text-sm text-muted-foreground">
                  Average feature values for each cluster
                </p>
              </CardHeader>
              <CardContent>
                {analysisData && analysisData.analysis && (
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Feature</TableHead>
                          {analysisData.analysis.cluster_profiles.map(
                            (profile: any) => (
                              <TableHead key={profile.cluster_id}>
                                Cluster {profile.cluster_id}
                              </TableHead>
                            )
                          )}
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {analysisData.analysis.cluster_profiles.length > 0 &&
                          Object.keys(
                            analysisData.analysis.cluster_profiles[0]
                              .feature_statistics || {}
                          ).map((feature: string) => (
                            <TableRow key={feature}>
                              <TableCell className="font-medium">
                                {feature}
                              </TableCell>
                              {analysisData.analysis.cluster_profiles.map(
                                (profile: any) => (
                                  <TableCell key={profile.cluster_id}>
                                    {profile.feature_statistics[feature]
                                      ? profile.feature_statistics[
                                          feature
                                        ].mean.toFixed(2)
                                      : "—"}
                                  </TableCell>
                                )
                              )}
                            </TableRow>
                          ))}
                      </TableBody>
                    </Table>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Cluster Interpretations */}
            {analysisData &&
              analysisData.interpretation &&
              analysisData.interpretation.interpretations && (
                <Card>
                  <CardHeader>
                    <h3 className="text-lg font-semibold">
                      Cluster Interpretations
                    </h3>
                    <p className="text-sm text-muted-foreground">
                      Human-readable descriptions of each cluster
                    </p>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-4">
                      {analysisData.interpretation.interpretations.map(
                        (interp: any) => (
                          <div
                            key={interp.cluster_id}
                            className="p-4 border rounded-lg"
                          >
                            <h4 className="font-semibold mb-2">
                              Cluster {interp.cluster_id}
                            </h4>
                            <p className="text-sm text-muted-foreground">
                              {interp.interpretation}
                            </p>
                            <p className="text-xs text-muted-foreground mt-2">
                              Size: {interp.size} cars
                            </p>
                          </div>
                        )
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}
          </TabsContent>

          {/* Quality Metrics Tab */}
          <TabsContent value="quality" className="space-y-4">
            <Card>
              <CardHeader>
                <h3 className="text-lg font-semibold">
                  Clustering Quality Metrics
                </h3>
                <p className="text-sm text-muted-foreground">
                  Various metrics to evaluate clustering quality
                </p>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Silhouette Analysis */}
                  {silhouetteData && !silhouetteData.warning && (
                    <div>
                      <h4 className="font-semibold mb-2">
                        Silhouette Analysis
                      </h4>
                      <Plot
                        data={
                          silhouetteData.cluster_silhouette_scores &&
                          Object.keys(silhouetteData.cluster_silhouette_scores).length > 0
                            ? Object.entries(
                                silhouetteData.cluster_silhouette_scores
                              ).map(([cluster, scoreData]) => ({
                                y: [`Cluster ${cluster}`],
                                x: [scoreData.mean],
                                type: "bar",
                                orientation: "h",
                                name: `Cluster ${cluster}`,
                                marker: {
                                  color:
                                    scoreData.mean > 0.5
                                      ? "green"
                                      : scoreData.mean > 0.25
                                      ? "orange"
                                      : "red",
                                },
                                error_x: {
                                  type: "data",
                                  array: [scoreData.std],
                                  visible: true,
                                },
                              }))
                            : []
                        }
                        layout={{
                          title: { text: "Silhouette Score by Cluster" },
                          xaxis: {
                            title: { text: "Silhouette Score" },
                            range: [-1, 1],
                          },
                          yaxis: { title: { text: "Cluster" } },
                          height: 300,
                          showlegend: false,
                          margin: { l: 80, r: 20, t: 40, b: 40 },
                        }}
                        config={{
                          responsive: true,
                          displayModeBar: false,
                          displaylogo: false,
                        }}
                        className="w-full"
                      />
                      <div className="mt-4 space-y-2 text-sm">
                        <p>
                          <span className="font-medium">Overall Score:</span>{" "}
                          {silhouetteData.overall_silhouette_score?.toFixed(3) || "N/A"}
                        </p>
                        <p>
                          <span className="font-medium">Interpretation:</span>{" "}
                          {silhouetteData.interpretation}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Silhouette score ranges from -1 to 1. Higher values
                          indicate better-defined clusters.
                        </p>
                      </div>
                    </div>
                  )}
                  {silhouetteData?.warning && (
                    <div className="p-4 bg-yellow-50 dark:bg-yellow-950/20 rounded-lg">
                      <p className="text-sm text-yellow-900 dark:text-yellow-100">
                        ⚠️ {silhouetteData.warning}
                      </p>
                    </div>
                  )}

                  {/* Other Quality Metrics */}
                  <div>
                    <h4 className="font-semibold mb-2">Other Metrics</h4>
                    <div className="space-y-3">
                      <div className="p-3 border rounded-lg">
                        <p className="text-sm font-medium">
                          Calinski-Harabasz Score
                        </p>
                        <p className="text-2xl font-bold">
                          {clusteringResults.calinski_harabasz_score?.toFixed(
                            1
                          ) || "N/A"}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Ratio of between-cluster to within-cluster variance.
                          Higher is better.
                        </p>
                      </div>
                      <div className="p-3 border rounded-lg">
                        <p className="text-sm font-medium">
                          Davies-Bouldin Score
                        </p>
                        <p className="text-2xl font-bold">
                          {clusteringResults.davies_bouldin_score?.toFixed(3) ||
                            "N/A"}
                        </p>
                        <p className="text-xs text-muted-foreground mt-1">
                          Average similarity between clusters. Lower is better
                          (0 is perfect).
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Quality Assessment */}
                <div className="mt-6 p-4 bg-blue-50 dark:bg-blue-950/20 rounded-lg">
                  <h4 className="font-semibold mb-2">Overall Assessment</h4>
                  <p className="text-sm">
                    {clusteringResults.silhouette_score &&
                    clusteringResults.silhouette_score > 0.5
                      ? "✅ Good clustering quality - clusters are well-separated and distinct."
                      : clusteringResults.silhouette_score &&
                        clusteringResults.silhouette_score > 0.25
                      ? "⚠️ Moderate clustering quality - clusters have weak structure. Consider trying different preprocessing or algorithms."
                      : "❌ Poor clustering quality - clusters are poorly separated. This dataset may not have strong natural clustering structure, or different preprocessing/parameters may be needed."}
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      )}

      {/* Action Buttons */}
      <Card>
        <CardContent className="flex items-center justify-between py-4">
          <Button variant="outline" onClick={onBack}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Try Different Configuration
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              // Export results as JSON
              const dataStr = JSON.stringify(clusteringResults, null, 2);
              const dataUri = `data:application/json;charset=utf-8,${encodeURIComponent(
                dataStr
              )}`;
              const exportFileDefaultName = `clustering_results_${
                clusteringResults.method
              }_${Date.now()}.json`;
              const linkElement = document.createElement("a");
              linkElement.setAttribute("href", dataUri);
              linkElement.setAttribute("download", exportFileDefaultName);
              linkElement.click();
            }}
          >
            <Download className="h-4 w-4 mr-2" />
            Export Results
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
