"use client";

import { useState } from "react";
import { Stage1EDA } from "./stages/Stage1EDA";
import { Stage2Preprocessing } from "./stages/Stage2Preprocessing";
import { Stage3Clustering, ClusteringResults } from "./stages/Stage3Clustering";
import { Stage4Results } from "./stages/Stage4Results";
import { ProgressStepper } from "./ProgressStepper";
import { PreprocessingConfig } from "@/lib/types";

type Stage = "eda" | "preprocessing" | "clustering" | "results";

export function ClusteringWizard() {
  const [currentStage, setCurrentStage] = useState<Stage>("eda");
  const [completedStages, setCompletedStages] = useState<Set<Stage>>(new Set());
  const [preprocessingConfig, setPreprocessingConfig] =
    useState<PreprocessingConfig | null>(null);
  const [clusteringResults, setClusteringResults] =
    useState<ClusteringResults | null>(null);

  const markStageComplete = (stage: Stage) => {
    setCompletedStages((prev) => new Set(prev).add(stage));
    // Auto-advance to next stage
    const stages: Stage[] = ["eda", "preprocessing", "clustering", "results"];
    const currentIndex = stages.indexOf(stage);
    if (currentIndex < stages.length - 1) {
      setCurrentStage(stages[currentIndex + 1]);
    }
  };

  const canAccessStage = (stage: Stage): boolean => {
    const stages: Stage[] = ["eda", "preprocessing", "clustering", "results"];
    const stageIndex = stages.indexOf(stage);
    if (stageIndex === 0) return true;
    const previousStage = stages[stageIndex - 1];
    return completedStages.has(previousStage);
  };

  return (
    <div className="space-y-6">
      <ProgressStepper
        currentStage={currentStage}
        completedStages={completedStages}
        onStageClick={(stage) => {
          if (canAccessStage(stage)) {
            setCurrentStage(stage);
          }
        }}
      />

      {currentStage === "eda" && (
        <Stage1EDA
          onComplete={() => {
            markStageComplete("eda");
          }}
        />
      )}

      {currentStage === "preprocessing" && (
        <Stage2Preprocessing
          onComplete={() => {
            markStageComplete("preprocessing");
          }}
          onConfigChange={(config) => {
            setPreprocessingConfig(config);
          }}
        />
      )}

      {currentStage === "clustering" && (
        <Stage3Clustering
          onComplete={(results) => {
            setClusteringResults(results);
            markStageComplete("clustering");
          }}
          preprocessingConfig={preprocessingConfig}
        />
      )}

      {currentStage === "results" && (
        <Stage4Results
          clusteringResults={clusteringResults}
          preprocessingConfig={preprocessingConfig}
          onBack={() => setCurrentStage("clustering")}
        />
      )}
    </div>
  );
}
