/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PreprocessingConfig } from "@/lib/types";
import { KMeansConfig } from "./clustering/KMeansConfig";
import { HierarchicalConfig } from "./clustering/HierarchicalConfig";
import { DBSCANConfig } from "./clustering/DBSCANConfig";

export interface ClusteringResults {
  method: string;
  n_clusters: number;
  labels: number[];
  n_samples: number;
  silhouette_score?: number;
  calinski_harabasz_score?: number;
  davies_bouldin_score?: number;
  cluster_centers?: number[][];
  preprocessing_config: PreprocessingConfig;
  algorithm_params: ClusteringParams;
}

interface Stage3ClusteringProps {
  onComplete: (results: ClusteringResults) => void;
  preprocessingConfig: PreprocessingConfig | null;
}

export type ClusteringAlgorithm = "kmeans" | "hierarchical" | "dbscan";

export interface ClusteringParams {
  algorithm: ClusteringAlgorithm;
  // K-Means
  n_clusters?: number;
  // Hierarchical
  linkage_method?: "ward" | "complete" | "average" | "single";
  metric?: "euclidean" | "manhattan" | "cosine";
  // DBSCAN
  eps?: number;
  min_samples?: number;
}

export function Stage3Clustering({
  onComplete,
  preprocessingConfig,
}: Stage3ClusteringProps) {
  const [algorithm, setAlgorithm] = useState<ClusteringAlgorithm>("kmeans");
  const [clusteringParams, setClusteringParams] = useState<ClusteringParams>({
    algorithm: "kmeans",
    n_clusters: 3,
  });

  const updateParams = (updates: Partial<ClusteringParams>) => {
    setClusteringParams((prev) => ({ ...prev, ...updates }));
  };

  const handleClusteringComplete = (results: ClusteringResults) => {
    onComplete(results);
  };

  if (!preprocessingConfig) {
    return (
      <Card>
        <CardHeader>
          <h2 className="text-2xl font-bold">Stage 3: Clustering</h2>
          <p className="text-muted-foreground">
            Please complete preprocessing configuration first
          </p>
        </CardHeader>
        <CardContent>
          <Button onClick={() => window.history.back()}>
            Back to Preprocessing
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div>
            <h2 className="text-2xl font-bold">Clustering Configuration</h2>
            <p className="text-muted-foreground">
              Select clustering algorithm and configure parameters
            </p>
          </div>
        </CardHeader>
        <CardContent>
          <Tabs
            value={algorithm}
            onValueChange={(value) => {
              const newAlgo = value as ClusteringAlgorithm;
              setAlgorithm(newAlgo);
              updateParams({ algorithm: newAlgo });
            }}
          >
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="kmeans">K-Means</TabsTrigger>
              <TabsTrigger value="hierarchical">Hierarchical</TabsTrigger>
              <TabsTrigger value="dbscan">DBSCAN</TabsTrigger>
            </TabsList>

            <TabsContent value="kmeans" className="mt-6">
              <KMeansConfig
                preprocessingConfig={preprocessingConfig}
                params={clusteringParams}
                onParamsChange={updateParams}
                onClusteringComplete={handleClusteringComplete}
              />
            </TabsContent>

            <TabsContent value="hierarchical" className="mt-6">
              <HierarchicalConfig
                preprocessingConfig={preprocessingConfig}
                params={clusteringParams}
                onParamsChange={updateParams}
                onClusteringComplete={handleClusteringComplete}
              />
            </TabsContent>

            <TabsContent value="dbscan" className="mt-6">
              <DBSCANConfig
                preprocessingConfig={preprocessingConfig}
                params={clusteringParams}
                onParamsChange={updateParams}
                onClusteringComplete={handleClusteringComplete}
              />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Action Buttons */}
      <div className="flex justify-between">
        <Button variant="outline" onClick={() => window.history.back()}>
          Back to Preprocessing
        </Button>
      </div>
    </div>
  );
}
