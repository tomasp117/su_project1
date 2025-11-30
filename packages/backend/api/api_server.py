from fastapi import FastAPI, HTTPException, Query, Body
from fastapi.middleware.cors import CORSMiddleware
from pathlib import Path
import sys
from typing import Optional, List, Dict, Any

import pandas as pd
import numpy as np
from math import ceil

from pydantic import BaseModel

# Add parent directory to path for imports
backend_dir = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(backend_dir))

from analysis.eda_analysis import CarDataEDA
from analysis.data_preprocessor import DataPreprocessor
from analysis.clustering_analysis import ClusteringAnalysis

# Initialize FastAPI app
app = FastAPI(
    title="Car Data Analysis API",
    description="REST API for exploratory data analysis of Sauto.cz car listings",
    version="1.0.0"
)

# Configure CORS for frontend integration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, replace with specific origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize DataFrame storage (multiple DataFrames in memory)
csv_path = backend_dir / 'scraper' / 'sauto_complete_data.csv'

# Dictionary to store multiple DataFrames
dataframes = {}
current_df_id = "original"

try:
    from datetime import datetime
    dataframes["original"] = {
        "analyzer": CarDataEDA(str(csv_path)),
        "name": "Original Dataset",
        "created_at": datetime.now().isoformat(),
        "operations": [],
        "parent_id": None,
        "records": None,  # Will be populated
        "columns": None   # Will be populated
    }
    analyzer = dataframes["original"]["analyzer"]  # For backward compatibility
    dataframes["original"]["records"] = len(analyzer.df)
    dataframes["original"]["columns"] = list(analyzer.df.columns)

    print(f"[OK] Data loaded successfully from {csv_path}")
    print(f"[OK] DataFrames in memory: {list(dataframes.keys())}")
    print(f"[OK] Current active DataFrame: {current_df_id}")
except Exception as e:
    print(f"[ERROR] Error loading data: {e}")
    analyzer = None


@app.get("/")
async def root():
    """Root endpoint with API information"""
    return {
        "message": "Car Data Analysis API",
        "version": "1.0.0",
        "status": "running" if analyzer else "error - data not loaded",
        "docs": "/docs"
    }


@app.get("/api/dataset-info")
async def get_dataset_info():
    """Get basic dataset information"""
    if not analyzer:
        raise HTTPException(status_code=500, detail="Data not loaded")
    try:
        return analyzer.get_dataset_info()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/summary-statistics")
async def get_summary_statistics():
    """Get summary statistics for all numeric columns"""
    if not analyzer:
        raise HTTPException(status_code=500, detail="Data not loaded")
    try:
        return analyzer.get_summary_statistics()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/missing-values")
async def get_missing_values():
    """Get missing values analysis"""
    if not analyzer:
        raise HTTPException(status_code=500, detail="Data not loaded")
    try:
        return analyzer.get_missing_values()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/distribution/{column}")
async def get_distribution(
    column: str,
    bins: int = Query(30, description="Number of bins for histogram", ge=5, le=100)
):
    """Get distribution data for a specific column"""
    if not analyzer:
        raise HTTPException(status_code=500, detail="Data not loaded")
    try:
        return analyzer.get_distribution_data(column, bins)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/correlation-matrix")
async def get_correlation_matrix():
    """Get correlation matrix for numeric columns"""
    if not analyzer:
        raise HTTPException(status_code=500, detail="Data not loaded")
    try:
        return analyzer.get_correlation_matrix()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/price-analysis")
async def get_price_analysis(
    group_by: Optional[str] = Query(None, description="Column to group by (e.g., fuel_detail, transmission, body_type)"),
    top_n: int = Query(10, description="Number of top groups to return", ge=1, le=50)
):
    """Get price analysis, optionally grouped by a column"""
    if not analyzer:
        raise HTTPException(status_code=500, detail="Data not loaded")
    try:
        return analyzer.get_price_analysis(group_by, top_n)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/count-by-category/{column}")
async def get_count_by_category(
    column: str,
    top_n: int = Query(15, description="Number of top categories to return", ge=1, le=50)
):
    """Get count of records by category"""
    if not analyzer:
        raise HTTPException(status_code=500, detail="Data not loaded")
    try:
        return analyzer.get_count_by_category(column, top_n)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/numeric-vs-numeric")
async def get_numeric_vs_numeric(
    x_column: str = Query(..., description="X-axis column name"),
    y_column: str = Query(..., description="Y-axis column name"),
    limit: int = Query(100, description="Maximum number of data points", ge=10, le=1000)
):
    """Generic endpoint to get relationship between any two numeric columns (for scatter plots)"""
    if not analyzer:
        raise HTTPException(status_code=500, detail="Data not loaded")
    try:
        return analyzer.get_numeric_vs_numeric(x_column, y_column, limit)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/columns-info")
async def get_columns_info():
    """Get detailed column information for feature selection"""
    if not analyzer:
        raise HTTPException(status_code=500, detail="Data not loaded")
    try:
        return analyzer.get_columns_info()
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/filter-cars")
async def filter_cars(
    filters: Dict[str, Any] = Body(..., description="Filter criteria"),
    limit: int = Query(100, description="Maximum results per page", ge=1, le=500),
    offset: int = Query(0, description="Number of results to skip", ge=0)
):
    """Filter car listings based on criteria (for drill-down from charts)"""
    if not analyzer:
        raise HTTPException(status_code=500, detail="Data not loaded")
    try:
        return analyzer.filter_cars(filters, limit, offset)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/category-analysis")
async def get_category_analysis(
    category_column: str = Query(..., description="Categorical column to analyze (e.g., fuel_detail, transmission, body_type)"),
    value_column: Optional[str] = Query('price', description="Numeric column to aggregate (default: price). Set to 'none' to skip aggregation."),
    top_n: Optional[int] = Query(None, description="Limit to top N categories", ge=1, le=50)
):
    """
    Generic endpoint to analyze any categorical column with optional aggregation.
    Examples:
    - /api/category-analysis?category_column=fuel_detail
    - /api/category-analysis?category_column=transmission&value_column=price&top_n=5
    - /api/category-analysis?category_column=body_type&value_column=none
    """
    if not analyzer:
        raise HTTPException(status_code=500, detail="Data not loaded")
    try:
        # Handle 'none' string as None
        val_col = None if value_column == 'none' else value_column
        return analyzer.get_category_analysis(category_column, val_col, top_n)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/binned-analysis")
async def get_binned_analysis(
    x_column: str = Query(..., description="Column to bin (e.g., mileage, year)"),
    y_column: str = Query(..., description="Column to aggregate (e.g., price)"),
    bins: int = Query(20, description="Number of bins to create", ge=5, le=50),
    agg_func: str = Query('mean', description="Aggregation function (mean, median, count, etc.)")
):
    """
    Generic endpoint to analyze relationship between a binned numeric column and another column.
    Examples:
    - /api/binned-analysis?x_column=mileage&y_column=price&bins=20
    - /api/binned-analysis?x_column=year&y_column=price&bins=15&agg_func=median
    """
    if not analyzer:
        raise HTTPException(status_code=500, detail="Data not loaded")
    try:
        return analyzer.get_binned_analysis(x_column, y_column, bins, agg_func)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/categorize-cars")
async def categorize_cars(
    column: str = Query(..., description="Column to categorize by (e.g., price, year, mileage)"),
    bins: Optional[int] = Query(None, description="Number of equal-width bins (e.g., 3 for low/mid/high)", ge=2, le=10),
    custom_bins: Optional[str] = Query(None, description="Custom bin edges as comma-separated values (e.g., '0,150000,300000,1000000')"),
    labels: Optional[str] = Query(None, description="Custom labels as comma-separated values (e.g., 'Budget,Mid-range,Premium')"),
    include_stats: bool = Query(True, description="Include statistics for each category")
):
    """
    Categorize cars into groups based on a numeric column.
    Examples:
    - /api/categorize-cars?column=price&bins=3&labels=Budget,Mid-range,Premium
    - /api/categorize-cars?column=price&custom_bins=0,150000,300000,500000,10000000&labels=Budget,Mid-range,Premium,Luxury
    - /api/categorize-cars?column=year&bins=3&labels=Old,Medium,New
    """
    if not analyzer:
        raise HTTPException(status_code=500, detail="Data not loaded")
    try:
        # Parse custom_bins if provided
        custom_bins_list = None
        if custom_bins:
            custom_bins_list = [float(x.strip()) for x in custom_bins.split(',')]

        # Parse labels if provided
        labels_list = None
        if labels:
            labels_list = [x.strip() for x in labels.split(',')]

        return analyzer.categorize_cars(
            column=column,
            bins=bins,
            custom_bins=custom_bins_list,
            labels=labels_list,
            include_stats=include_stats
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/cars-by-category")
async def get_cars_by_category(
    column: str = Query(..., description="Column to categorize by"),
    bins: Optional[int] = Query(None, description="Number of equal-width bins", ge=2, le=10),
    custom_bins: Optional[str] = Query(None, description="Custom bin edges as comma-separated values"),
    labels: Optional[str] = Query(None, description="Custom labels as comma-separated values"),
    limit_per_category: Optional[int] = Query(10, description="Maximum cars per category", ge=1, le=100)
):
    """
    Get actual car listings grouped by categories.
    Examples:
    - /api/cars-by-category?column=price&bins=3&labels=Budget,Mid-range,Premium&limit_per_category=5
    """
    if not analyzer:
        raise HTTPException(status_code=500, detail="Data not loaded")
    try:
        # Parse custom_bins if provided
        custom_bins_list = None
        if custom_bins:
            custom_bins_list = [float(x.strip()) for x in custom_bins.split(',')]

        # Parse labels if provided
        labels_list = None
        if labels:
            labels_list = [x.strip() for x in labels.split(',')]

        return analyzer.get_cars_by_category(
            column=column,
            bins=bins,
            custom_bins=custom_bins_list,
            labels=labels_list,
            limit_per_category=limit_per_category
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/brand-analysis")
async def get_brand_analysis(
    top_n: int = Query(15, description="Number of top brands to return", ge=1, le=50)
):
    """
    Get brand analysis with counts and statistics.
    Extracts brand from car titles and provides distribution and price analysis.
    """
    if not analyzer:
        raise HTTPException(status_code=500, detail="Data not loaded")
    try:
        return analyzer.get_brand_analysis(top_n)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/api/models-by-brand")
async def get_models_by_brand(
    brand: str = Query(..., description="Brand name (e.g., BMW, Škoda, Mercedes-Benz)"),
    top_n: int = Query(10, description="Number of top models to return", ge=1, le=50)
):
    """
    Get models for a specific brand with statistics.
    Examples:
    - /api/models-by-brand?brand=BMW&top_n=10
    - /api/models-by-brand?brand=Škoda&top_n=15
    - /api/models-by-brand?brand=Mercedes-Benz&top_n=10
    """
    if not analyzer:
        raise HTTPException(status_code=500, detail="Data not loaded")
    try:
        return analyzer.get_models_by_brand(brand, top_n)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


# ==========================================
# CLUSTERING ENDPOINTS
# ==========================================

@app.post("/api/clustering/preprocess")
async def preprocess_for_clustering(
    selected_features: Optional[List[str]] = Body(None),
    use_all_numeric: bool = Body(False),
    extract_brand: bool = Body(False),
    remove_outliers: bool = Body(False),
    outlier_columns: Optional[List[str]] = Body(None),
    outlier_method: str = Body('iqr'),
    outlier_threshold: float = Body(1.5),
    handle_missing: str = Body('drop'),
    encode_categoricals: bool = Body(True),
    categorical_strategy: str = Body('auto'),
    max_cardinality: int = Body(10),
    scale_method: str = Body('standard'),
    drop_columns: Optional[List[str]] = Body(None)
):
    """
    Preprocess data for clustering with specified parameters.
    Returns preprocessing summary and data shape.
    """
    if not analyzer:
        raise HTTPException(status_code=500, detail="Data not loaded")

    try:
        preprocessor = DataPreprocessor(str(csv_path))

        df_ready = preprocessor.get_clustering_ready(
            selected_features=selected_features,
            use_all_numeric=use_all_numeric,
            extract_brand=extract_brand,
            remove_outliers=remove_outliers,
            outlier_columns=outlier_columns,
            outlier_method=outlier_method,
            outlier_threshold=outlier_threshold,
            handle_missing=handle_missing,
            encode_categoricals=encode_categoricals,
            categorical_strategy=categorical_strategy,
            max_cardinality=max_cardinality,
            scale_method=scale_method,
            drop_columns=drop_columns
        )

        return {
            "status": "success",
            "original_shape": preprocessor.original_df.shape,
            "processed_shape": df_ready.shape,
            "features": list(df_ready.columns),
            "n_features": len(df_ready.columns),
            "n_samples": len(df_ready)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


def convert_preprocessing_config(config: Dict[str, Any]) -> Dict[str, Any]:
    """
    Convert frontend PreprocessingConfig format to backend get_clustering_ready parameters.

    Frontend format:
    {
        "scaling_method": "standard" | "minmax" | "power" | "none",
        "feature_selection": "manual" | "all_numeric" | "selectkbest",
        "selected_features": [...],
        "outlier_method": "iqr" | "zscore" | "none",
        "outlier_threshold": 1.5,
        "missing_value_strategy": "drop" | "mean" | "median" | "mode"
    }

    Backend format:
    {
        "scale_method": "standard" | "minmax" | "power" | "none",
        "use_all_numeric": bool,
        "selected_features": [...],
        "outlier_method": "iqr" | "zscore" | "none",
        "outlier_threshold": 1.5,
        "handle_missing": "drop" | "mean" | "median" | "mode",
        "remove_outliers": bool,
        ...
    }
    """
    backend_config = {
        "scale_method": config.get("scaling_method", "standard"),
        "outlier_method": config.get("outlier_method", "iqr"),
        "outlier_threshold": config.get("outlier_threshold", 1.5),
        "outlier_columns": config.get("outlier_columns", None),  # Specific columns for outlier detection
        "handle_missing": config.get("missing_value_strategy", "auto"),  # Default to auto (median for numeric, mode for categorical)
        "remove_outliers": config.get("outlier_method", "none") != "none",
        "extract_brand": True,  # Always extract brand
        "encode_categoricals": True,  # Always encode categoricals
        "categorical_strategy": "auto",
        "max_cardinality": 10,
    }

    # Handle feature selection
    feature_selection = config.get("feature_selection", "manual")
    if feature_selection == "all_numeric":
        backend_config["use_all_numeric"] = True
        backend_config["selected_features"] = None
    elif feature_selection == "manual":
        backend_config["use_all_numeric"] = False
        backend_config["selected_features"] = config.get("selected_features")
    elif feature_selection == "selectkbest":
        # For now, treat selectkbest as manual with all numeric
        # TODO: Implement proper SelectKBest support in get_clustering_ready
        backend_config["use_all_numeric"] = True
        backend_config["selected_features"] = None

    return backend_config


@app.post("/api/clustering/preview")
async def preview_preprocessing(
    columns: List[str] = Body(...),
    preview_type: str = Body(...),
    encoding_strategy: Optional[str] = Body(None),
    scaling_method: Optional[str] = Body(None),
    outlier_method: Optional[str] = Body(None),
    missing_strategy: Optional[str] = Body(None)
):
    """
    Preview preprocessing transformations for selected columns.

    preview_type can be: 'encoding', 'scaling', 'outliers', 'missing'
    """
    if not analyzer:
        raise HTTPException(status_code=500, detail="Data not loaded")

    try:
        from sklearn.preprocessing import StandardScaler, MinMaxScaler, PowerTransformer, LabelEncoder
        import pandas as pd

        df = analyzer.df.copy()
        result = {}

        if preview_type == "encoding":
            # Show categorical encoding preview
            encoding_preview = {}
            for col in columns:
                if col not in df.columns or df[col].dtype not in ['object', 'string']:
                    continue

                unique_count = df[col].nunique()
                col_info = {
                    "unique_count": int(unique_count),
                    "encoding_used": encoding_strategy
                }

                # Determine actual encoding method
                if encoding_strategy == "auto":
                    col_info["encoding_used"] = "onehot" if unique_count < 10 else "label"

                if col_info["encoding_used"] == "label":
                    # Show label encoding mapping
                    le = LabelEncoder()
                    le.fit(df[col].fillna("Missing"))
                    mapping = dict(zip(le.classes_, range(len(le.classes_))))
                    col_info["mapping"] = mapping
                elif col_info["encoding_used"] == "onehot":
                    # Show new columns that would be created
                    unique_vals = df[col].dropna().unique()[:15]  # First 15 values
                    col_info["new_columns"] = [f"{col}_{val}" for val in unique_vals]

                encoding_preview[col] = col_info

            result["encoding_preview"] = encoding_preview

        elif preview_type == "scaling":
            # Show scaling preview
            scaling_preview = {}
            for col in columns:
                if col not in df.columns or not pd.api.types.is_numeric_dtype(df[col]):
                    continue

                data = df[col].dropna()
                if len(data) == 0:
                    continue

                original_min = float(data.min())
                original_max = float(data.max())
                original_mean = float(data.mean())

                # Apply scaling
                data_reshaped = data.values.reshape(-1, 1)
                if scaling_method == "standard":
                    scaler = StandardScaler()
                elif scaling_method == "minmax":
                    scaler = MinMaxScaler()
                elif scaling_method == "power":
                    scaler = PowerTransformer(method='yeo-johnson', standardize=True)
                else:
                    scaler = StandardScaler()  # Default fallback

                scaled = scaler.fit_transform(data_reshaped).flatten()

                scaling_preview[col] = {
                    "original_min": original_min,
                    "original_max": original_max,
                    "original_mean": original_mean,
                    "scaled_min": float(scaled.min()),
                    "scaled_max": float(scaled.max()),
                    "scaled_mean": float(scaled.mean())
                }

            result["scaling_preview"] = scaling_preview

        elif preview_type == "outliers":
            # Show outlier detection preview
            outliers_preview = {}
            total_outlier_indices = set()

            for col in columns:
                if col not in df.columns or not pd.api.types.is_numeric_dtype(df[col]):
                    continue

                data = df[col].dropna()
                if len(data) == 0:
                    continue

                if outlier_method == "iqr":
                    Q1 = data.quantile(0.25)
                    Q3 = data.quantile(0.75)
                    IQR = Q3 - Q1
                    lower_bound = Q1 - 1.5 * IQR
                    upper_bound = Q3 + 1.5 * IQR
                else:  # z-score
                    mean = data.mean()
                    std = data.std()
                    lower_bound = mean - 3 * std
                    upper_bound = mean + 3 * std

                outlier_mask = (df[col] < lower_bound) | (df[col] > upper_bound)
                outlier_indices = df[outlier_mask].index
                total_outlier_indices.update(outlier_indices)

                outliers_preview[col] = {
                    "count": int(outlier_mask.sum()),
                    "lower_bound": float(lower_bound),
                    "upper_bound": float(upper_bound),
                    "min_outlier": float(df.loc[outlier_indices, col].min()) if len(outlier_indices) > 0 else None,
                    "max_outlier": float(df.loc[outlier_indices, col].max()) if len(outlier_indices) > 0 else None
                }

            result["outliers_preview"] = outliers_preview
            result["total_outliers"] = len(total_outlier_indices)
            result["total_rows"] = len(df)

        elif preview_type == "missing":
            # Show missing values preview
            missing_preview = {}
            total_missing = 0

            for col in columns:
                if col not in df.columns:
                    continue

                missing_count = int(df[col].isnull().sum())
                if missing_count > 0:
                    total_missing += missing_count
                    missing_preview[col] = {
                        "count": missing_count,
                        "percentage": float((missing_count / len(df)) * 100),
                        "action": missing_strategy
                    }

            result["missing_preview"] = missing_preview
            result["total_missing"] = total_missing

        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/clustering/elbow-method")
async def clustering_elbow_method(
    preprocessing_config: Dict[str, Any] = Body(...),
    max_k: int = Body(10, ge=3, le=20)
):
    """
    Perform elbow method analysis for K-Means clustering.
    Returns SSE values and suggested optimal k.
    """
    if not analyzer:
        raise HTTPException(status_code=500, detail="Data not loaded")

    try:
        # Convert and preprocess data
        preprocessor = DataPreprocessor(str(csv_path))
        backend_config = convert_preprocessing_config(preprocessing_config)
        df_ready = preprocessor.get_clustering_ready(**backend_config)

        # Perform elbow analysis
        clustering = ClusteringAnalysis(df_ready)
        results = clustering.kmeans_elbow_method(k_range=(2, max_k + 1))

        return {
            "k_values": results["k_values"],
            "sse_values": results["sse_values"],
            "silhouette_scores": results["silhouette_scores"]
        }
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/clustering/dendrogram")
async def clustering_dendrogram(
    preprocessing_config: Dict[str, Any] = Body(...)
):
    """
    Generate dendrogram data for hierarchical clustering.
    Returns linkage matrix formatted for Plotly dendrogram visualization.
    """
    if not analyzer:
        raise HTTPException(status_code=500, detail="Data not loaded")

    try:
        from scipy.cluster.hierarchy import dendrogram as scipy_dendrogram, linkage

        # Convert and preprocess data
        preprocessor = DataPreprocessor(str(csv_path))
        backend_config = convert_preprocessing_config(preprocessing_config)
        df_ready = preprocessor.get_clustering_ready(**backend_config)

        # Sample if too large (for performance)
        max_samples = 500
        if len(df_ready) > max_samples:
            sample_indices = np.random.choice(len(df_ready), max_samples, replace=False)
            data_sample = df_ready.iloc[sample_indices]
        else:
            data_sample = df_ready

        # Compute linkage matrix
        linkage_matrix = linkage(data_sample, method='ward')

        # Generate dendrogram structure using scipy
        dendro = scipy_dendrogram(linkage_matrix, no_plot=True)

        # Format for Plotly dendrogram visualization
        # scipy dendrogram returns icoord (x coords) and dcoord (y coords) for each line segment
        return {
            "icoord": dendro['icoord'],  # x coordinates of dendrogram lines
            "dcoord": dendro['dcoord'],  # y coordinates (heights) of dendrogram lines
            "ivl": dendro['ivl'],        # labels for leaves
            "leaves": dendro['leaves'],  # leaf node indices
            "color_list": dendro['color_list'],  # colors for each line segment
            "linkage_matrix": linkage_matrix.tolist(),
            "n_samples": len(data_sample)
        }
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/clustering/dbscan-params")
async def clustering_dbscan_params(
    preprocessing_config: Dict[str, Any] = Body(...)
):
    """
    Search for optimal DBSCAN parameters.
    Returns parameter suggestions based on silhouette scores.
    """
    if not analyzer:
        raise HTTPException(status_code=500, detail="Data not loaded")

    try:
        # Convert and preprocess data
        preprocessor = DataPreprocessor(str(csv_path))
        backend_config = convert_preprocessing_config(preprocessing_config)
        df_ready = preprocessor.get_clustering_ready(**backend_config)

        # Search for optimal parameters
        clustering = ClusteringAnalysis(df_ready)
        results = clustering.dbscan_parameter_search(
            eps_range=(0.1, 2.0),
            eps_steps=10,
            min_samples_range=(5, 20)
        )

        return results
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/clustering/perform")
async def perform_clustering(
    preprocessing_config: Dict[str, Any] = Body(...),
    method: str = Body(...),
    n_clusters: Optional[int] = Body(None),
    linkage: Optional[str] = Body('ward'),
    eps: Optional[float] = Body(0.5),
    min_samples: Optional[int] = Body(5)
):
    """
    Perform clustering with specified method and parameters.

    Methods:
    - 'kmeans': Requires n_clusters
    - 'hierarchical': Requires n_clusters, linkage
    - 'dbscan': Requires eps, min_samples
    """
    if not analyzer:
        raise HTTPException(status_code=500, detail="Data not loaded")

    try:
        # Convert and preprocess data
        preprocessor = DataPreprocessor(str(csv_path))
        backend_config = convert_preprocessing_config(preprocessing_config)
        df_ready = preprocessor.get_clustering_ready(**backend_config)

        # Perform clustering
        clustering = ClusteringAnalysis(df_ready)

        if method == 'kmeans':
            if not n_clusters:
                raise HTTPException(status_code=400, detail="n_clusters required for K-Means")
            results = clustering.perform_kmeans(n_clusters=n_clusters)

        elif method == 'hierarchical':
            if not n_clusters:
                raise HTTPException(status_code=400, detail="n_clusters required for Hierarchical")
            results = clustering.perform_hierarchical(
                n_clusters=n_clusters,
                linkage_method=linkage,
                metric='euclidean'
            )

        elif method == 'dbscan':
            results = clustering.perform_dbscan(eps=eps, min_samples=min_samples)

        else:
            raise HTTPException(status_code=400, detail=f"Unknown method: {method}")

        return results
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/clustering/analyze")
async def analyze_clusters(
    preprocessing_config: Dict[str, Any] = Body(...),
    clustering_result: Dict[str, Any] = Body(...),
    interpretation_features: Optional[List[str]] = Body(['price', 'year', 'mileage'])
):
    """
    Analyze discovered clusters with detailed statistics and interpretations.
    Requires clustering result from /api/clustering/perform.
    """
    if not analyzer:
        raise HTTPException(status_code=500, detail="Data not loaded")

    try:
        # Convert and preprocess data
        preprocessor = DataPreprocessor(str(csv_path))
        backend_config = convert_preprocessing_config(preprocessing_config)
        df_ready = preprocessor.get_clustering_ready(**backend_config)

        # Create clustering instance and restore labels
        clustering = ClusteringAnalysis(df_ready)
        cluster_labels_array = np.array(clustering_result.get('cluster_labels'))

        # Validate that the data shapes match
        if len(cluster_labels_array) != len(df_ready):
            raise ValueError(
                f"Cluster labels length ({len(cluster_labels_array)}) does not match "
                f"preprocessed data length ({len(df_ready)}). "
                "This may be due to non-deterministic preprocessing."
            )

        clustering.cluster_labels = cluster_labels_array
        clustering.clustering_method = clustering_result.get('method')

        # Analyze clusters
        # Note: We pass df_ready (preprocessed data) because cluster_labels correspond to preprocessed rows
        analysis = clustering.analyze_clusters(
            original_data=df_ready,
            feature_names=list(df_ready.columns)
        )

        # Get interpretations
        # Filter interpretation_features to only include features that exist in df_ready
        available_features = [f for f in interpretation_features if f in df_ready.columns]
        interpretation = clustering.get_cluster_interpretation(
            original_data=df_ready,
            interpretation_features=available_features if available_features else list(df_ready.columns)[:3]
        )

        return {
            "analysis": analysis,
            "interpretation": interpretation
        }
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/clustering/silhouette")
async def clustering_silhouette(
    preprocessing_config: Dict[str, Any] = Body(...),
    clustering_result: Dict[str, Any] = Body(...)
):
    """
    Perform detailed silhouette analysis on clustering results.
    """
    if not analyzer:
        raise HTTPException(status_code=500, detail="Data not loaded")

    try:
        # Convert and preprocess data
        preprocessor = DataPreprocessor(str(csv_path))
        backend_config = convert_preprocessing_config(preprocessing_config)
        df_ready = preprocessor.get_clustering_ready(**backend_config)

        # Create clustering instance and restore labels
        clustering = ClusteringAnalysis(df_ready)
        cluster_labels_array = np.array(clustering_result.get('cluster_labels'))

        # Validate that the data shapes match
        if len(cluster_labels_array) != len(df_ready):
            raise ValueError(
                f"Cluster labels length ({len(cluster_labels_array)}) does not match "
                f"preprocessed data length ({len(df_ready)}). "
                "This may be due to non-deterministic preprocessing."
            )

        clustering.cluster_labels = cluster_labels_array

        # Check if we have enough clusters for silhouette analysis
        n_unique_labels = len(set(cluster_labels_array))
        if n_unique_labels < 2:
            return {
                "overall_silhouette_score": 0.0,
                "cluster_silhouette_scores": {},
                "n_clusters": n_unique_labels,
                "warning": "Silhouette score requires at least 2 clusters"
            }

        # Perform silhouette analysis
        results = clustering.silhouette_analysis()

        return results
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/clustering/visualize-2d")
async def visualize_clusters_2d(
    preprocessing_config: Dict[str, Any] = Body(...),
    clustering_result: Dict[str, Any] = Body(...),
    method: str = Body('pca')
):
    """
    Get 2D projection of clusters for visualization.

    Methods:
    - 'pca': Principal Component Analysis (faster, shows variance)
    - 'tsne': t-SNE (slower, better for complex structures)
    """
    if not analyzer:
        raise HTTPException(status_code=500, detail="Data not loaded")

    try:
        # Convert and preprocess data
        preprocessor = DataPreprocessor(str(csv_path))
        backend_config = convert_preprocessing_config(preprocessing_config)
        df_ready = preprocessor.get_clustering_ready(**backend_config)

        # Create clustering instance and restore labels
        clustering = ClusteringAnalysis(df_ready)
        cluster_labels_array = np.array(clustering_result.get('cluster_labels'))

        # Validate that the data shapes match
        if len(cluster_labels_array) != len(df_ready):
            raise ValueError(
                f"Cluster labels length ({len(cluster_labels_array)}) does not match "
                f"preprocessed data length ({len(df_ready)}). "
                "This may be due to non-deterministic preprocessing."
            )

        clustering.cluster_labels = cluster_labels_array

        # Get 2D projection
        results = clustering.get_2d_projection(method=method)

        return results
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))


# ==========================================
# DATAFRAME MANAGEMENT ENDPOINTS
# ==========================================

@app.get("/api/dataframes/list")
async def list_dataframes():
    """List all DataFrames currently in memory"""
    return {
        "dataframes": [
            {
                "id": df_id,
                "name": df_info["name"],
                "created_at": df_info["created_at"],
                "operations": df_info["operations"],
                "parent_id": df_info["parent_id"],
                "records": df_info["records"],
                "columns": df_info["columns"],
                "n_columns": len(df_info["columns"])
            }
            for df_id, df_info in dataframes.items()
        ],
        "current": current_df_id,
        "total": len(dataframes)
    }


@app.post("/api/dataframes/switch")
async def switch_dataframe(df_id: str = Body(..., embed=True)):
    """Switch to a different DataFrame"""
    global current_df_id, analyzer

    if df_id not in dataframes:
        raise HTTPException(status_code=404, detail=f"DataFrame '{df_id}' not found")

    current_df_id = df_id
    analyzer = dataframes[df_id]["analyzer"]

    return {
        "current": current_df_id,
        "name": dataframes[df_id]["name"],
        "records": dataframes[df_id]["records"]
    }


@app.get("/api/dataframes/current")
async def get_current_dataframe():
    """Get currently active DataFrame info"""
    if current_df_id not in dataframes:
        raise HTTPException(status_code=500, detail="No active DataFrame")

    df_info = dataframes[current_df_id]
    return {
        "id": current_df_id,
        "name": df_info["name"],
        "created_at": df_info["created_at"],
        "operations": df_info["operations"],
        "parent_id": df_info["parent_id"],
        "records": df_info["records"],
        "columns": df_info["columns"]
    }


@app.post("/api/dataframes/create-from-preprocessing")
async def create_dataframe_from_preprocessing(
    name: str = Body(...),
    preprocessing_config: Dict[str, Any] = Body(...),
    parent_id: Optional[str] = Body(None)
):
    """
    Create a new DataFrame from preprocessing configuration.
    This allows you to save different preprocessing variations.
    """
    from datetime import datetime

    # Use parent_id or current dataframe as source
    source_id = parent_id if parent_id else current_df_id
    if source_id not in dataframes:
        raise HTTPException(status_code=404, detail=f"Source DataFrame '{source_id}' not found")

    try:
        # Preprocess data
        preprocessor = DataPreprocessor(str(csv_path))
        df_processed = preprocessor.get_clustering_ready(**preprocessing_config)

        # Create new CarDataEDA instance from the processed DataFrame
        # Note: We'll need to modify CarDataEDA to accept a DataFrame
        # For now, we'll create a wrapper
        df_id = f"preprocessed_{len(dataframes)}"

        dataframes[df_id] = {
            "analyzer": type('obj', (object,), {'df': df_processed})(),  # Temporary wrapper
            "name": name,
            "created_at": datetime.now().isoformat(),
            "operations": [f"Preprocessing: {preprocessing_config}"],
            "parent_id": source_id,
            "records": len(df_processed),
            "columns": list(df_processed.columns)
        }

        return {
            "id": df_id,
            "name": name,
            "records": len(df_processed),
            "columns": list(df_processed.columns),
            "parent_id": source_id
        }

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.delete("/api/dataframes/{df_id}")
async def delete_dataframe(df_id: str):
    """Delete a DataFrame from memory (cannot delete 'original')"""
    global current_df_id, analyzer

    if df_id == "original":
        raise HTTPException(status_code=400, detail="Cannot delete the original dataset")

    if df_id not in dataframes:
        raise HTTPException(status_code=404, detail=f"DataFrame '{df_id}' not found")

    # If deleting the current DataFrame, switch to original
    if df_id == current_df_id:
        current_df_id = "original"
        analyzer = dataframes["original"]["analyzer"]

    del dataframes[df_id]

    return {
        "deleted": df_id,
        "current": current_df_id,
        "remaining": list(dataframes.keys())
    }
    
    
# ==========================================
# TEST ENDPOINTS
# ==========================================


# ==========================================
# UTILITY ENDPOINTS
# ==========================================

@app.get("/api/health")
async def health_check():
    """Health check endpoint"""
    return {
        "status": "healthy" if analyzer else "unhealthy",
        "data_loaded": analyzer is not None,
        "records": len(analyzer.df) if analyzer else 0
    }


if __name__ == "__main__":
    import uvicorn
    print("=� Starting Car Data Analysis API...")
    print("=� API Documentation: http://localhost:8000/docs")
    print("=� Health Check: http://localhost:8000/api/health")
    uvicorn.run(app, host="0.0.0.0", port=8000, reload=True)