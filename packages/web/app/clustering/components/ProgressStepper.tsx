"use client";

import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

type Stage = "eda" | "preprocessing" | "clustering" | "results";

interface ProgressStepperProps {
  currentStage: Stage;
  completedStages: Set<Stage>;
  onStageClick: (stage: Stage) => void;
}

const stages: { id: Stage; label: string; description: string }[] = [
  {
    id: "eda",
    label: "Exploratory Data Analysis",
    description: "Explore and understand the dataset",
  },
  {
    id: "preprocessing",
    label: "Preprocessing",
    description: "Configure data preprocessing",
  },
  {
    id: "clustering",
    label: "Clustering",
    description: "Select and run clustering algorithm",
  },
  {
    id: "results",
    label: "Results",
    description: "View and analyze clustering results",
  },
];

export function ProgressStepper({
  currentStage,
  completedStages,
  onStageClick,
}: ProgressStepperProps) {
  return (
    <nav aria-label="Progress">
      <ol className="flex items-center justify-between">
        {stages.map((stage, index) => {
          const isCompleted = completedStages.has(stage.id);
          const isCurrent = currentStage === stage.id;
          const isAccessible =
            index === 0 || completedStages.has(stages[index - 1].id);

          return (
            <li key={stage.id} className="flex-1 relative">
              <div
                className={cn(
                  "absolute top-4 left-0 -ml-px h-0.5 w-full",
                  isCompleted ? "bg-primary" : "bg-muted"
                )}
                aria-hidden="true"
              />

              <button
                onClick={() => onStageClick(stage.id)}
                disabled={!isAccessible}
                className={cn(
                  "relative flex flex-col items-center group",
                  isAccessible
                    ? "cursor-pointer"
                    : "cursor-not-allowed opacity-50"
                )}
              >
                <span
                  className={cn(
                    "h-9 w-9 rounded-full flex items-center justify-center border-2 transition-colors relative z-10",
                    isCurrent &&
                      "border-primary bg-primary text-primary-foreground",
                    isCompleted && !isCurrent && "border-primary bg-primary",
                    !isCurrent && !isCompleted && "border-muted bg-background"
                  )}
                >
                  {isCompleted ? (
                    <Check className="w-5 h-5 text-primary-foreground" />
                  ) : (
                    <span className="text-sm font-medium">{index + 1}</span>
                  )}
                </span>
                <span className="mt-2 text-sm font-medium text-center">
                  {stage.label}
                </span>
                <span className="mt-1 text-xs text-muted-foreground text-center max-w-[120px]">
                  {stage.description}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
