/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Eye } from "lucide-react";
import { PreprocessingPreviewModal } from "../PreprocessingPreviewModal";
import { PreprocessingConfig } from "@/lib/types";

interface Stage2PreprocessingProps {
  onComplete: () => void;
  onConfigChange?: (config: PreprocessingConfig) => void;
}

// Local extended config for UI state management
interface LocalConfig {
  // UI-specific fields
  use_all_numeric?: boolean;
  extract_brand?: boolean;
  remove_outliers?: boolean;
  outlier_columns?: string[];
  encode_categoricals?: boolean;
  categorical_strategy?: "auto" | "onehot" | "label" | "drop";
  max_cardinality?: number;
  drop_columns?: string[];
}

export function Stage2Preprocessing({
  onComplete,
  onConfigChange,
}: Stage2PreprocessingProps) {
  // API-compatible config
  const [config, setConfig] = useState<PreprocessingConfig>({
    scaling_method: "standard",
    feature_selection: "manual",
    outlier_method: "iqr",
    outlier_threshold: 1.5,
    missing_value_strategy: "median",
    selected_features: [],
  });

  // Local UI state
  const [localConfig, setLocalConfig] = useState<LocalConfig>({
    use_all_numeric: false,
    extract_brand: true,
    remove_outliers: false,
    encode_categoricals: true,
    categorical_strategy: "auto",
    max_cardinality: 10,
  });

  const [selectedFeatures, setSelectedFeatures] = useState<string[]>([]);
  const [kBestK, setKBestK] = useState<number>(10);

  // Preview modal state
  const [previewModalOpen, setPreviewModalOpen] = useState(false);
  const [previewType, setPreviewType] = useState<
    "encoding" | "scaling" | "outliers" | "missing"
  >("encoding");
  const [previewTitle, setPreviewTitle] = useState("");
  const [previewColumns, setPreviewColumns] = useState<string[]>([]);

  // Fetch dataset info to get column names
  const { data: datasetInfo } = useQuery({
    queryKey: ["dataset-info"],
    queryFn: () => api.getDatasetInfo(),
  });

  const updateConfig = (updates: Partial<PreprocessingConfig>) => {
    const newConfig = { ...config, ...updates };
    setConfig(newConfig);
    onConfigChange?.(newConfig);
  };

  const updateLocalConfig = (updates: Partial<LocalConfig>) => {
    setLocalConfig({ ...localConfig, ...updates });
  };

  const handleFeatureModeChange = (mode: string) => {
    if (mode === "all_numeric") {
      updateConfig({
        feature_selection: "all_numeric",
        selected_features: undefined,
      });
      updateLocalConfig({ use_all_numeric: true });
    } else if (mode === "all_features") {
      updateConfig({
        feature_selection: "manual",
        selected_features: undefined,
      });
      updateLocalConfig({ use_all_numeric: false });
    } else if (mode === "manual") {
      updateConfig({ feature_selection: "manual", selected_features: [] });
      updateLocalConfig({ use_all_numeric: false });
    } else if (mode === "selectkbest") {
      updateConfig({
        feature_selection: "selectkbest",
        k_best: kBestK,
        score_func: "f_classif",
      });
    }
  };

  const toggleFeature = (feature: string) => {
    const newFeatures = selectedFeatures.includes(feature)
      ? selectedFeatures.filter((f) => f !== feature)
      : [...selectedFeatures, feature];
    setSelectedFeatures(newFeatures);
    updateConfig({ selected_features: newFeatures });
  };

  const openPreview = (
    type: "encoding" | "scaling" | "outliers" | "missing",
    title: string,
    columns: string[]
  ) => {
    setPreviewType(type);
    setPreviewTitle(title);
    setPreviewColumns(columns);
    setPreviewModalOpen(true);
  };

  const numericColumns = datasetInfo?.dtypes
    ? Object.entries(datasetInfo.dtypes)
        .filter(([, dtype]) => dtype === "int64" || dtype === "float64")
        .map(([name]) => name)
    : [];

  const categoricalColumns = datasetInfo?.dtypes
    ? Object.entries(datasetInfo.dtypes)
        .filter(([, dtype]) => dtype === "object")
        .map(([name]) => name)
    : [];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Data Preprocessing Configuration</CardTitle>
          <p className="text-sm text-muted-foreground">
            Configure preprocessing steps for clustering analysis
          </p>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Categorical Encoding */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Categorical Encoding</h3>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  openPreview(
                    "encoding",
                    "Categorical Encoding Preview",
                    categoricalColumns
                  )
                }
              >
                <Eye className="h-4 w-4 mr-1" />
                Preview
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Categorical features will be encoded before feature selection
            </p>
            <Select
              value={localConfig.categorical_strategy}
              onValueChange={(value) =>
                updateLocalConfig({ categorical_strategy: value as any })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="auto">
                  Auto (One-hot for low cardinality, label for high)
                </SelectItem>
                <SelectItem value="onehot">One-Hot Encoding</SelectItem>
                <SelectItem value="label">Label Encoding</SelectItem>
                <SelectItem value="drop">Drop Categorical Features</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Feature Selection */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Feature Selection</h3>
            </div>
            <p className="text-xs text-muted-foreground">
              Select which features to include for clustering
            </p>
            <Select
              value={
                config.feature_selection === "all_numeric"
                  ? "all_numeric"
                  : config.feature_selection === "selectkbest"
                  ? "selectkbest"
                  : config.selected_features === undefined
                  ? "all_features"
                  : "manual"
              }
              onValueChange={handleFeatureModeChange}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all_features">
                  All Features (Numeric + Encoded Categorical)
                </SelectItem>
                <SelectItem value="all_numeric">
                  Only Numeric Features
                </SelectItem>
                <SelectItem value="manual">Manual Selection</SelectItem>
                <SelectItem value="selectkbest">
                  SelectKBest (Automatic Feature Selection)
                </SelectItem>
              </SelectContent>
            </Select>

            {config.feature_selection === "manual" &&
              config.selected_features !== undefined && (
                <div className="border rounded-lg p-4 space-y-4">
                  <div>
                    <p className="text-sm font-medium mb-2">
                      Numeric Features:
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {numericColumns.map((colName: string) => (
                        <label
                          key={colName}
                          className="flex items-center space-x-2 text-sm"
                        >
                          <input
                            type="checkbox"
                            checked={selectedFeatures.includes(colName)}
                            onChange={() => toggleFeature(colName)}
                            className="rounded"
                          />
                          <span>{colName}</span>
                        </label>
                      ))}
                    </div>
                  </div>

                  {localConfig.categorical_strategy !== "drop" && (
                    <div>
                      <p className="text-sm font-medium mb-2">
                        Categorical Features (will be encoded):
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        {categoricalColumns
                          .filter(
                            (col) =>
                              col !== "title" &&
                              col !== "url" &&
                              col !== "additional_info" &&
                              col !== "scraped_at" &&
                              col !== "listing_id"
                          )
                          .map((colName: string) => (
                            <label
                              key={colName}
                              className="flex items-center space-x-2 text-sm"
                            >
                              <input
                                type="checkbox"
                                checked={selectedFeatures.includes(colName)}
                                onChange={() => toggleFeature(colName)}
                                className="rounded"
                              />
                              <span>{colName}</span>
                            </label>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

            {config.feature_selection === "selectkbest" && (
              <div className="border rounded-lg p-4 space-y-3">
                <p className="text-sm text-muted-foreground">
                  Number of top features to select:
                </p>
                <input
                  type="number"
                  min="1"
                  max={numericColumns.length}
                  value={kBestK}
                  onChange={(e) => {
                    const k = parseInt(e.target.value);
                    setKBestK(k);
                    updateConfig({ k_best: k });
                  }}
                  className="w-full px-3 py-2 border rounded"
                />
                <Select
                  value={config.score_func || "f_classif"}
                  onValueChange={(value) =>
                    updateConfig({ score_func: value as "chi2" | "f_classif" })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="f_classif">
                      F-Statistic (ANOVA)
                    </SelectItem>
                    <SelectItem value="chi2">Chi-Squared Test</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
          </div>

          {/* Scaling Method */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Scaling Method</h3>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  openPreview("scaling", "Scaling Preview", numericColumns)
                }
              >
                <Eye className="h-4 w-4 mr-1" />
                Preview
              </Button>
            </div>
            <Select
              value={config.scaling_method}
              onValueChange={(value) =>
                updateConfig({
                  scaling_method: value as "standard" | "minmax" | "power" | "none",
                })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="standard">
                  Standard Scaler (Z-score)
                </SelectItem>
                <SelectItem value="minmax">MinMax Scaler (0-1)</SelectItem>
                <SelectItem value="power">
                  Power Transformer (Yeo-Johnson)
                </SelectItem>
                <SelectItem value="none">No Scaling</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Outlier Handling */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Outlier Handling</h3>
              {config.outlier_method !== "none" && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    openPreview(
                      "outliers",
                      "Outlier Detection Preview",
                      localConfig.outlier_columns || numericColumns
                    )
                  }
                >
                  <Eye className="h-4 w-4 mr-1" />
                  Preview
                </Button>
              )}
            </div>
            <label className="flex items-center space-x-2">
              <input
                type="checkbox"
                checked={config.outlier_method !== "none"}
                onChange={(e) => {
                  updateConfig({
                    outlier_method: e.target.checked ? "iqr" : "none",
                  });
                  updateLocalConfig({ remove_outliers: e.target.checked });
                }}
                className="rounded"
              />
              <span className="text-sm">Remove outliers</span>
            </label>

            {config.outlier_method !== "none" && (
              <div className="space-y-3 border rounded-lg p-4">
                <Select
                  value={config.outlier_method}
                  onValueChange={(value) =>
                    updateConfig({
                      outlier_method: value as "iqr" | "zscore" | "none",
                    })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="iqr">IQR Method</SelectItem>
                    <SelectItem value="zscore">Z-Score Method</SelectItem>
                  </SelectContent>
                </Select>

                <div>
                  <label className="text-sm text-muted-foreground">
                    Threshold: {config.outlier_threshold}
                  </label>
                  <input
                    type="range"
                    min="1"
                    max="3"
                    step="0.1"
                    value={config.outlier_threshold}
                    onChange={(e) =>
                      updateConfig({
                        outlier_threshold: parseFloat(e.target.value),
                      })
                    }
                    className="w-full"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Missing Value Handling */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold">Missing Value Handling</h3>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  openPreview("missing", "Missing Values Preview", [
                    ...numericColumns,
                    ...categoricalColumns,
                  ])
                }
              >
                <Eye className="h-4 w-4 mr-1" />
                Preview
              </Button>
            </div>
            <Select
              value={config.missing_value_strategy}
              onValueChange={(value) =>
                updateConfig({
                  missing_value_strategy: value as
                    | "drop"
                    | "mean"
                    | "median"
                    | "mode",
                })
              }
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="drop">
                  Drop rows with missing values
                </SelectItem>
                <SelectItem value="mean">Fill with mean</SelectItem>
                <SelectItem value="median">Fill with median</SelectItem>
                <SelectItem value="mode">Fill with mode</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      {/* Action Buttons */}
      <div className="flex justify-between">
        <Button variant="outline" onClick={() => window.history.back()}>
          Back to EDA
        </Button>
        <Button onClick={onComplete}>Continue to Clustering</Button>
      </div>

      {/* Preview Modal */}
      <PreprocessingPreviewModal
        isOpen={previewModalOpen}
        onClose={() => setPreviewModalOpen(false)}
        previewType={previewType}
        title={previewTitle}
        selectedColumns={previewColumns}
        encodingStrategy={localConfig.categorical_strategy || "auto"}
        scalingMethod={config.scaling_method}
        outlierMethod={config.outlier_method}
        missingStrategy={config.missing_value_strategy}
      />
    </div>
  );
}
