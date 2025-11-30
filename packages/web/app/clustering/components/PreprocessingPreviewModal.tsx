/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

interface PreprocessingPreviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  previewType: "encoding" | "scaling" | "outliers" | "missing";
  title: string;
  selectedColumns: string[]; // Columns to preview
  encodingStrategy?: string; // For encoding preview
  scalingMethod?: string; // For scaling preview
  outlierMethod?: string; // For outlier preview
  missingStrategy?: string; // For missing value preview
}

export function PreprocessingPreviewModal({
  isOpen,
  onClose,
  previewType,
  title,
  selectedColumns,
  encodingStrategy,
  scalingMethod,
  outlierMethod,
  missingStrategy,
}: PreprocessingPreviewModalProps) {
  // Fetch preview data from backend
  const { data, isLoading, error } = useQuery({
    queryKey: [
      "preprocessing-preview",
      previewType,
      selectedColumns,
      encodingStrategy,
      scalingMethod,
      outlierMethod,
      missingStrategy,
    ],
    queryFn: async () => {
      const params: any = {
        columns: selectedColumns,
        preview_type: previewType,
      };

      if (previewType === "encoding")
        params.encoding_strategy = encodingStrategy;
      if (previewType === "scaling") params.scaling_method = scalingMethod;
      if (previewType === "outliers") params.outlier_method = outlierMethod;
      if (previewType === "missing") params.missing_strategy = missingStrategy;

      return api.previewPreprocessing(params);
    },
    enabled: isOpen && selectedColumns.length > 0,
  });

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="max-w-[95vw] sm:max-w-[95vw] w-[95vw] max-h-[95vh] overflow-y-auto flex flex-col">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>

        {selectedColumns.length === 0 && (
          <div className="text-sm text-muted-foreground py-4">
            No columns selected for preview. Please select at least one column.
          </div>
        )}

        {selectedColumns.length > 0 && isLoading && (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        )}

        {error && (
          <div className="text-sm text-red-500 py-4">
            Failed to load preview: {String(error)}
          </div>
        )}

        {data && (
          <div className="space-y-4">
            {/* Categorical Encoding Preview */}
            {previewType === "encoding" && data.encoding_preview && (
              <div className="space-y-4">
                <div className="bg-muted p-4 rounded-lg">
                  <h3 className="font-semibold text-sm mb-2">
                    Encoding Summary
                  </h3>
                  <p className="text-xs text-muted-foreground mb-2">
                    Strategy:{" "}
                    <span className="font-medium">{encodingStrategy}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {encodingStrategy === "label" && (
                      <>
                        <strong>Label Encoding:</strong> Each unique value gets
                        a number (1, 2, 3...). ⚠️ Warning: This implies ordering
                        which may not be appropriate for clustering.
                      </>
                    )}
                    {encodingStrategy === "onehot" && (
                      <>
                        <strong>One-Hot Encoding:</strong> Each unique value
                        becomes a separate binary column. Recommended for
                        clustering as it doesn&apos;t imply ordering.
                      </>
                    )}
                    {encodingStrategy === "auto" && (
                      <>
                        <strong>Auto Encoding:</strong> One-hot for low
                        cardinality (&lt;10 unique values), label encoding for
                        high cardinality.
                      </>
                    )}
                  </p>
                </div>

                {Object.entries(data.encoding_preview).map(
                  ([column, info]: [string, any]) => (
                    <div key={column} className="border rounded-lg p-4">
                      <h4 className="text-sm font-semibold mb-2">{column}</h4>
                      <div className="space-y-2">
                        <div className="flex justify-between text-xs">
                          <span className="text-muted-foreground">
                            Unique values:
                          </span>
                          <span className="font-medium">
                            {info.unique_count}
                          </span>
                        </div>
                        <div className="flex justify-between text-xs">
                          <span className="text-muted-foreground">
                            Encoding used:
                          </span>
                          <span className="font-medium">
                            {info.encoding_used}
                          </span>
                        </div>

                        {info.encoding_used === "label" && info.mapping && (
                          <div className="mt-3">
                            <p className="text-xs font-medium mb-2">
                              Value → Number mapping:
                            </p>
                            <div className="grid grid-cols-2 gap-1 text-xs">
                              {Object.entries(info.mapping)
                                .slice(0, 10)
                                .map(([val, num]: [string, any]) => (
                                  <div
                                    key={val}
                                    className="flex justify-between bg-muted px-2 py-1 rounded"
                                  >
                                    <span>{val}</span>
                                    <span className="font-mono">{num}</span>
                                  </div>
                                ))}
                              {Object.keys(info.mapping).length > 10 && (
                                <div className="text-muted-foreground col-span-2 text-center">
                                  ... and{" "}
                                  {Object.keys(info.mapping).length - 10} more
                                </div>
                              )}
                            </div>
                          </div>
                        )}

                        {info.encoding_used === "onehot" &&
                          info.new_columns && (
                            <div className="mt-3">
                              <p className="text-xs font-medium mb-2">
                                New columns created ({info.new_columns.length}):
                              </p>
                              <div className="flex flex-wrap gap-1">
                                {info.new_columns
                                  .slice(0, 15)
                                  .map((col: string) => (
                                    <span
                                      key={col}
                                      className="text-xs bg-muted px-2 py-1 rounded"
                                    >
                                      {col}
                                    </span>
                                  ))}
                                {info.new_columns.length > 15 && (
                                  <span className="text-xs text-muted-foreground">
                                    +{info.new_columns.length - 15} more
                                  </span>
                                )}
                              </div>
                            </div>
                          )}
                      </div>
                    </div>
                  )
                )}
              </div>
            )}

            {/* Scaling Preview */}
            {previewType === "scaling" && data.scaling_preview && (
              <div className="space-y-4">
                <div className="bg-muted p-4 rounded-lg">
                  <h3 className="font-semibold text-sm mb-2">
                    Scaling Summary
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Method: <span className="font-medium">{scalingMethod}</span>
                  </p>
                  <p className="text-xs text-muted-foreground mt-2">
                    {scalingMethod === "standard" && (
                      <>
                        StandardScaler: transforms features to have mean=0 and
                        std=1. Good for most clustering algorithms.
                      </>
                    )}
                    {scalingMethod === "minmax" && (
                      <>
                        MinMaxScaler: scales features to range [0, 1]. Good when
                        you need bounded values.
                      </>
                    )}
                  </p>
                </div>

                <div className="border rounded-lg overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Column</TableHead>
                        <TableHead>Original Min</TableHead>
                        <TableHead>Original Max</TableHead>
                        <TableHead>Original Mean</TableHead>
                        <TableHead>Scaled Min</TableHead>
                        <TableHead>Scaled Max</TableHead>
                        <TableHead>Scaled Mean</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {Object.entries(data.scaling_preview).map(
                        ([column, stats]: [string, any]) => (
                          <TableRow key={column}>
                            <TableCell className="text-xs font-medium">
                              {column}
                            </TableCell>
                            <TableCell className="text-xs">
                              {stats.original_min?.toFixed(2)}
                            </TableCell>
                            <TableCell className="text-xs">
                              {stats.original_max?.toFixed(2)}
                            </TableCell>
                            <TableCell className="text-xs">
                              {stats.original_mean?.toFixed(2)}
                            </TableCell>
                            <TableCell className="text-xs">
                              {stats.scaled_min?.toFixed(2)}
                            </TableCell>
                            <TableCell className="text-xs">
                              {stats.scaled_max?.toFixed(2)}
                            </TableCell>
                            <TableCell className="text-xs">
                              {stats.scaled_mean?.toFixed(2)}
                            </TableCell>
                          </TableRow>
                        )
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}

            {/* Outliers Preview */}
            {previewType === "outliers" && data.outliers_preview && (
              <div className="space-y-4">
                <div className="bg-muted p-4 rounded-lg">
                  <h3 className="font-semibold text-sm mb-2">
                    Outlier Detection Summary
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Method: <span className="font-medium">{outlierMethod}</span>
                  </p>
                  <p className="text-xs text-muted-foreground mt-2">
                    Total outliers detected:{" "}
                    <span className="font-medium">{data.total_outliers}</span>{" "}
                    rows (
                    {(
                      ((data.total_outliers ?? 0) / (data.total_rows ?? 1)) *
                      100
                    ).toFixed(1)}
                    % of dataset)
                  </p>
                </div>

                <div className="border rounded-lg overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Column</TableHead>
                        <TableHead>Outliers Found</TableHead>
                        <TableHead>Min Outlier</TableHead>
                        <TableHead>Max Outlier</TableHead>
                        <TableHead>Normal Range</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {Object.entries(data.outliers_preview).map(
                        ([column, info]: [string, any]) => (
                          <TableRow key={column}>
                            <TableCell className="text-xs font-medium">
                              {column}
                            </TableCell>
                            <TableCell className="text-xs">
                              {info.count}
                            </TableCell>
                            <TableCell className="text-xs">
                              {info.min_outlier?.toFixed(0)}
                            </TableCell>
                            <TableCell className="text-xs">
                              {info.max_outlier?.toFixed(0)}
                            </TableCell>
                            <TableCell className="text-xs">
                              {info.lower_bound?.toFixed(0)} -{" "}
                              {info.upper_bound?.toFixed(0)}
                            </TableCell>
                          </TableRow>
                        )
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}

            {/* Missing Values Preview */}
            {previewType === "missing" && data.missing_preview && (
              <div className="space-y-4">
                <div className="bg-muted p-4 rounded-lg">
                  <h3 className="font-semibold text-sm mb-2">
                    Missing Values Summary
                  </h3>
                  <p className="text-xs text-muted-foreground">
                    Strategy:{" "}
                    <span className="font-medium">{missingStrategy}</span>
                  </p>
                  <p className="text-xs text-muted-foreground mt-2">
                    Total missing values:{" "}
                    <span className="font-medium">{data.total_missing}</span>
                  </p>
                </div>

                <div className="border rounded-lg overflow-hidden">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Column</TableHead>
                        <TableHead>Missing Count</TableHead>
                        <TableHead>Percentage</TableHead>
                        <TableHead>Action</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {Object.entries(data.missing_preview).map(
                        ([column, info]: [string, any]) => (
                          <TableRow key={column}>
                            <TableCell className="text-xs font-medium">
                              {column}
                            </TableCell>
                            <TableCell className="text-xs">
                              {info.count}
                            </TableCell>
                            <TableCell className="text-xs">
                              {info.percentage?.toFixed(1)}%
                            </TableCell>
                            <TableCell className="text-xs">
                              {info.action}
                            </TableCell>
                          </TableRow>
                        )
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex justify-end pt-4">
          <Button onClick={onClose}>Close</Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
