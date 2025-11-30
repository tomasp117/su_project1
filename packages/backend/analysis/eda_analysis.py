import pandas as pd
import numpy as np
from pathlib import Path
from typing import Optional, List, Dict, Any
import warnings

warnings.filterwarnings('ignore')

class CarDataEDA:
    def __init__(self, data_path: str):
        self.data_path = Path(data_path)
        self.df = self.load_data()
        self._preprocess_data()

    def load_data(self) -> pd.DataFrame:
        if not self.data_path.exists():
            raise FileNotFoundError(f"Data file not found at {self.data_path}")
        return pd.read_csv(self.data_path, sep=';')

    def _preprocess_data(self):
        """Preprocess data for analysis"""

        # Convert engine_volume to numeric (remove spaces and ' ccm' suffix)
        if 'engine_volume' in self.df.columns:
            # Clean: "1 968 ccm" → "1968" → 1968.0
            self.df['engine_volume'] = self.df['engine_volume'].astype(str).str.replace(' ', '', regex=False).str.replace('ccm', '', regex=False).str.strip()
            self.df['engine_volume'] = pd.to_numeric(self.df['engine_volume'], errors='coerce')

        # Convert power to numeric (remove spaces and ' kW' suffix)
        if 'power' in self.df.columns:
            # Clean: "110 kW" → "110" → 110.0
            self.df['power'] = self.df['power'].astype(str).str.replace(' ', '', regex=False).str.replace('kW', '', regex=False).str.strip()
            self.df['power'] = pd.to_numeric(self.df['power'], errors='coerce')

        # Extract brand and model from title (once at initialization)
        if 'title' in self.df.columns:
            self._extract_brand_and_model_columns()
            

    def get_dataset_info(self) -> Dict[str, Any]:
        """Get basic dataset information using pandas info()"""
        return {
            "total_records": int(len(self.df)),
            "total_columns": int(len(self.df.columns)),
            "columns": list(self.df.columns),
            "dtypes": self.df.dtypes.astype(str).to_dict(),
            "memory_usage": f"{self.df.memory_usage(deep=True).sum() / 1024 / 1024:.2f} MB"
        }

    def get_summary_statistics(self) -> Dict[str, Any]:
        """Get summary statistics using pandas describe()"""
        # Use pandas describe() and convert to dict
        # Exclude listing_id if present
        numeric_df = self.df.select_dtypes(include=[np.number])
        if 'listing_id' in numeric_df.columns:
            numeric_df = numeric_df.drop('listing_id', axis=1)

        # Convert to dict and replace NaN with None for JSON compatibility
        stats = numeric_df.describe().to_dict()
        # Replace NaN values with None (which becomes null in JSON)
        import math
        for col in stats:
            for key in stats[col]:
                if isinstance(stats[col][key], float) and math.isnan(stats[col][key]):
                    stats[col][key] = None
        return stats

    def get_missing_values(self) -> Dict[str, Any]:
        """Get missing values analysis using pandas isnull()"""
        missing_counts = self.df.isnull().sum()
        missing_percentages = (missing_counts / len(self.df) * 100)

        return {
            "counts": missing_counts.to_dict(),
            "percentages": missing_percentages.to_dict()
        }

    def get_distribution_data(self, column: str, bins: int = 30) -> Dict[str, Any]:
        """Get distribution data for a column (for histogram)"""
        if column not in self.df.columns:
            raise ValueError(f"Column {column} does not exist in the dataset.")
        data = self.df[column].dropna()

        if pd.api.types.is_numeric_dtype(data):
            # For numeric data, use pandas histogram and describe
            # Create bins with range extended slightly beyond max to include it
            data_min = data.min()
            data_max = data.max()
            # Extend max by small amount to ensure last value is included
            bin_range = (data_min, data_max + 0.0001 * (data_max - data_min + 1))
            counts, bin_edges = np.histogram(data, bins=bins, range=bin_range)
            stats = data.describe()

            return {
                "type": "numeric",
                "bins": bin_edges.tolist(),  # Include all bin edges (n+1 edges for n bins)
                "counts": counts.tolist(),
                "values": data.tolist(),  # Raw values for box plots
                "stats": stats.to_dict()  # Contains count, mean, std, min, 25%, 50%, 75%, max
            }
        else:
            # For categorical data, use value_counts
            value_counts = data.value_counts().head(20)
            return {
                "type": "categorical",
                "categories": value_counts.index.tolist(),
                "counts": value_counts.values.tolist(),
                "unique_count": int(data.nunique())
            }

    def get_correlation_matrix(self) -> Dict[str, Any]:
        """Get correlation matrix for numeric columns"""
        numeric_df = self.df.select_dtypes(include=[np.number])
        # Remove listing_id if present
        if 'listing_id' in numeric_df.columns:
            numeric_df = numeric_df.drop('listing_id', axis=1)

        corr = numeric_df.corr()

        # Convert to dict format suitable for frontend
        return {
            "columns": list(corr.columns),
            "data": corr.values.tolist()
        }

    def get_price_analysis(self,
                          group_by: Optional[str] = None,
                          top_n: int = 10) -> Dict[str, Any]:
        """Analyze prices, optionally grouped by a column"""
        if 'price' not in self.df.columns:
            raise ValueError("Price column not found")

        
        result = {
            "overall": self.df['price'].describe().to_dict()
        }

        if group_by and group_by in self.df.columns:
            # Use pandas groupby with agg
            grouped = (self.df.groupby(group_by)['price']
                      .agg(['mean', 'median', 'count'])
                      .sort_values('mean', ascending=False)
                      .head(top_n))

            result["grouped"] = {
                "group_by": group_by,
                "data": grouped.reset_index().to_dict('records')
            }

        return result

    def get_count_by_category(self, column: str, top_n: int = 15) -> list:
        """Get count of records by category using pandas value_counts"""
        if column not in self.df.columns:
            raise ValueError(f"Column {column} does not exist")
        value_counts = self.df[column].value_counts().head(top_n)

        # Return flat array of {category, count} objects
        return value_counts.reset_index().rename(columns={column: 'category', 'count': 'count'}).to_dict('records')


    def get_numeric_vs_numeric(self,
                              x_column: str,
                              y_column: str,
                              limit: int = 100) -> Dict[str, Any]:
        """Generic function to get relationship between any two numeric columns (for scatter plots)"""
        if x_column not in self.df.columns:
            raise ValueError(f"Column {x_column} not found")
        if y_column not in self.df.columns:
            raise ValueError(f"Column {y_column} not found")

        # Get data and remove NaN
        data = self.df[[x_column, y_column]].dropna()

        # Limit data points for performance
        if len(data) > limit:
            data = data.sample(n=limit, random_state=42)

        return {
            "x_column": x_column,
            "y_column": y_column,
            "data": data.rename(columns={x_column: 'x', y_column: 'y'}).to_dict('records')
        }

    def get_category_analysis(self,
                             category_column: str,
                             value_column: Optional[str] = 'price',
                             top_n: Optional[int] = None) -> Dict[str, Any]:
        """
        Generic function to analyze any categorical column with optional aggregation.
        Can replace fuel_type_analysis, transmission_analysis, body_type_analysis, etc.

        Args:
            category_column: The categorical column to analyze (e.g., 'fuel_detail', 'transmission')
            value_column: The numeric column to aggregate (default: 'price'). Set to None to skip aggregation.
            top_n: Limit to top N categories (default: None for all)
        """
        if category_column not in self.df.columns:
            raise ValueError(f"Column {category_column} not found")

        # Get distribution
        distribution = self.df[category_column].value_counts()
        if top_n:
            distribution = distribution.head(top_n)

        result = {
            "category_column": category_column,
            "distribution": distribution.reset_index().rename(
                columns={category_column: 'category', 'count': 'count'}
            ).to_dict('records')
        }

        # Add aggregation if value_column is specified
        if value_column and value_column in self.df.columns:
            agg_stats = (
                self.df.groupby(category_column)[value_column]
                .agg(['mean', 'median', 'count'])
                .sort_values('mean', ascending=False)
            )

            if top_n:
                agg_stats = agg_stats.head(top_n)

            result["aggregation"] = {
                "value_column": value_column,
                "data": agg_stats.reset_index().rename(
                    columns={category_column: 'category'}
                ).to_dict('records')
            }

        return result

    def get_binned_analysis(self,
                           x_column: str,
                           y_column: str,
                           bins: int = 20,
                           agg_func: str = 'mean') -> Dict[str, Any]:
        """
        Generic function to analyze relationship between a numeric column (binned) and another column.
        Can replace mileage_vs_price and similar analyses.

        Args:
            x_column: The column to bin (e.g., 'mileage', 'year')
            y_column: The column to aggregate (e.g., 'price')
            bins: Number of bins to create
            agg_func: Aggregation function ('mean', 'median', 'count', etc.)
        """
        if x_column not in self.df.columns:
            raise ValueError(f"Column {x_column} not found")
        if y_column not in self.df.columns:
            raise ValueError(f"Column {y_column} not found")

        data = self.df[[x_column, y_column]].dropna().copy()

        # Create bins using pandas cut
        data['bin'] = pd.cut(data[x_column], bins=bins)
        result_data = data.groupby('bin')[y_column].agg(agg_func)

        return {
            "x_column": x_column,
            "y_column": y_column,
            "agg_func": agg_func,
            "data": result_data.reset_index().rename(
                columns={'bin': 'range', y_column: 'value'}
            ).to_dict('records')
        }

    def categorize_cars(self,
                       column: str,
                       bins: Optional[int] = None,
                       custom_bins: Optional[List[float]] = None,
                       labels: Optional[List[str]] = None,
                       include_stats: bool = True) -> Dict[str, Any]:
        """
        Explore how cars group into segments based on a numeric column.

        Args:
            column: The numeric column to categorize by (e.g., 'price', 'year', 'mileage')
            bins: Number of equal-width bins (e.g., 3 for low/medium/high)
            custom_bins: Custom bin edges (e.g., [0, 100000, 300000, 1000000] for price ranges)
            labels: Custom labels for categories (e.g., ['Budget', 'Mid-range', 'Premium', 'Luxury'])
            include_stats: Include statistics for each category (default: True)

        Examples:
            # Price categories: budget/mid/premium
            categorize_cars('price', bins=3, labels=['Budget', 'Mid-range', 'Premium'])

            # Custom price ranges
            categorize_cars('price', custom_bins=[0, 150000, 300000, 500000, 10000000],
                          labels=['Budget', 'Mid-range', 'Premium', 'Luxury'])

            # Year categories: old/medium/new
            categorize_cars('year', bins=3, labels=['Old', 'Medium', 'New'])
        """
        if column not in self.df.columns:
            raise ValueError(f"Column {column} not found")

        data = self.df.copy()

        # Create categories using pandas cut
        if custom_bins:
            data['category'] = pd.cut(data[column], bins=custom_bins, labels=labels, include_lowest=True)
        elif bins:
            data['category'] = pd.cut(data[column], bins=bins, labels=labels, include_lowest=True)
        else:
            raise ValueError("Must provide either 'bins' or 'custom_bins'")

        # Get category counts
        category_counts = data['category'].value_counts().sort_index()

        result = {
            "column": column,
            "categories": []
        }

        # Build detailed info for each category
        for cat in category_counts.index:
            cat_data = data[data['category'] == cat]

            cat_info = {
                "category": str(cat),
                "count": int(len(cat_data)),
                "percentage": float(len(cat_data) / len(data) * 100)
            }

            # Add statistics if requested
            if include_stats:
                cat_info["stats"] = {
                    "min": float(cat_data[column].min()),
                    "max": float(cat_data[column].max()),
                    "mean": float(cat_data[column].mean()),
                    "median": float(cat_data[column].median())
                }

                # Add price stats if analyzing something other than price
                if column != 'price' and 'price' in data.columns:
                    cat_info["avg_price"] = float(cat_data['price'].mean())

            result["categories"].append(cat_info)

        return result

    def get_cars_by_category(self,
                            column: str,
                            bins: Optional[int] = None,
                            custom_bins: Optional[List[float]] = None,
                            labels: Optional[List[str]] = None,
                            limit_per_category: Optional[int] = None) -> Dict[str, Any]:
        """
        Get actual car listings grouped by categories.

        Args:
            column: The numeric column to categorize by
            bins: Number of equal-width bins
            custom_bins: Custom bin edges
            labels: Custom labels for categories
            limit_per_category: Maximum number of cars to return per category

        Returns:
            Dictionary with categories and car listings in each category
        """
        if column not in self.df.columns:
            raise ValueError(f"Column {column} not found")

        data = self.df.copy()

        # Create categories
        if custom_bins:
            data['category'] = pd.cut(data[column], bins=custom_bins, labels=labels, include_lowest=True)
        elif bins:
            data['category'] = pd.cut(data[column], bins=bins, labels=labels, include_lowest=True)
        else:
            raise ValueError("Must provide either 'bins' or 'custom_bins'")

        result = {
            "column": column,
            "categories": []
        }

        # Get cars for each category
        for cat in sorted(data['category'].unique()):
            cat_data = data[data['category'] == cat]

            if limit_per_category:
                cat_data = cat_data.head(limit_per_category)

            # Select relevant columns for car listings
            display_columns = ['listing_id', 'title', 'price', 'year', 'mileage', 'fuel_detail', 'transmission']
            available_columns = [col for col in display_columns if col in cat_data.columns]

            result["categories"].append({
                "category": str(cat),
                "count": int(len(cat_data)),
                "cars": cat_data[available_columns].to_dict('records')
            })

        return result

    def detect_outliers(self,
                       column: str,
                       method: str = 'iqr',
                       threshold: float = 1.5) -> Dict[str, Any]:
        """
        Detect outliers in a numeric column.

        Args:
            column: The numeric column to analyze
            method: Detection method - 'iqr' (default), 'zscore', or 'isolation_forest'
            threshold: Threshold for outlier detection
                      - For IQR: multiplier for IQR (default 1.5)
                      - For Z-score: number of standard deviations (default 3.0)
                      - For Isolation Forest: contamination rate (default 0.1)

        Returns:
            Dictionary with outlier information and statistics
        """
        if column not in self.df.columns:
            raise ValueError(f"Column {column} not found")

        data = self.df[column].dropna()

        if method == 'iqr':
            Q1 = data.quantile(0.25)
            Q3 = data.quantile(0.75)
            IQR = Q3 - Q1
            lower_bound = Q1 - threshold * IQR
            upper_bound = Q3 + threshold * IQR

            outliers_mask = (data < lower_bound) | (data > upper_bound)
            outliers = data[outliers_mask]

            result = {
                "method": "IQR",
                "column": column,
                "threshold": threshold,
                "bounds": {
                    "lower": float(lower_bound),
                    "upper": float(upper_bound)
                },
                "statistics": {
                    "Q1": float(Q1),
                    "Q3": float(Q3),
                    "IQR": float(IQR)
                }
            }

        elif method == 'zscore':
            mean = data.mean()
            std = data.std()
            z_scores = np.abs((data - mean) / std)

            outliers_mask = z_scores > threshold
            outliers = data[outliers_mask]

            result = {
                "method": "Z-Score",
                "column": column,
                "threshold": threshold,
                "statistics": {
                    "mean": float(mean),
                    "std": float(std)
                }
            }

        else:
            raise ValueError(f"Unknown method: {method}. Use 'iqr' or 'zscore'")

        # Common outlier information
        result.update({
            "total_values": int(len(data)),
            "outlier_count": int(len(outliers)),
            "outlier_percentage": float(len(outliers) / len(data) * 100),
            "outlier_values": {
                "min": float(outliers.min()) if len(outliers) > 0 else None,
                "max": float(outliers.max()) if len(outliers) > 0 else None,
                "sample": outliers.head(10).tolist() if len(outliers) > 0 else []
            }
        })

        return result

    def get_data_quality_report(self) -> Dict[str, Any]:
        """
        Get comprehensive data quality report.

        Returns:
            Dictionary with various data quality metrics
        """
        report = {
            "overview": {
                "total_records": int(len(self.df)),
                "total_columns": int(len(self.df.columns)),
                "memory_usage_mb": float(self.df.memory_usage(deep=True).sum() / 1024 / 1024)
            },
            "duplicates": {
                "count": int(self.df.duplicated().sum()),
                "percentage": float(self.df.duplicated().sum() / len(self.df) * 100)
            },
            "missing_data": {},
            "data_types": self.df.dtypes.astype(str).to_dict(),
            "numeric_ranges": {},
            "potential_issues": []
        }

        # Missing data analysis
        missing = self.df.isnull().sum()
        report["missing_data"] = {
            "columns_with_missing": int((missing > 0).sum()),
            "total_missing_values": int(missing.sum()),
            "by_column": missing[missing > 0].to_dict()
        }

        # Numeric ranges and potential issues
        numeric_cols = self.df.select_dtypes(include=[np.number]).columns
        for col in numeric_cols:
            if col == 'listing_id':
                continue

            col_data = self.df[col].dropna()
            if len(col_data) > 0:
                report["numeric_ranges"][col] = {
                    "min": float(col_data.min()),
                    "max": float(col_data.max()),
                    "mean": float(col_data.mean())
                }

                # Check for potential issues
                if col in ['price', 'year', 'mileage', 'power']:
                    if col_data.min() < 0:
                        report["potential_issues"].append({
                            "column": col,
                            "issue": "negative_values",
                            "count": int((col_data < 0).sum())
                        })

                    if col == 'year':
                        current_year = pd.Timestamp.now().year
                        if col_data.max() > current_year:
                            report["potential_issues"].append({
                                "column": col,
                                "issue": "future_year",
                                "count": int((col_data > current_year).sum())
                            })

                    if col == 'price' and col_data.min() < 10000:
                        report["potential_issues"].append({
                            "column": col,
                            "issue": "suspiciously_low_price",
                            "count": int((col_data < 10000).sum()),
                            "threshold": 10000
                        })

        return report

    def find_duplicates(self,
                       subset: Optional[List[str]] = None,
                       keep: str = 'first') -> Dict[str, Any]:
        """
        Find duplicate records.

        Args:
            subset: Columns to check for duplicates (None = all columns)
            keep: Which duplicates to mark - 'first', 'last', or False (mark all)

        Returns:
            Information about duplicates
        """
        duplicates = self.df[self.df.duplicated(subset=subset, keep=keep)]

        result = {
            "total_duplicates": int(len(duplicates)),
            "percentage": float(len(duplicates) / len(self.df) * 100),
            "checked_columns": subset if subset else "all"
        }

        if len(duplicates) > 0:
            # Sample of duplicates
            display_columns = ['listing_id', 'title', 'price', 'year'] if all(col in duplicates.columns for col in ['listing_id', 'title', 'price', 'year']) else duplicates.columns[:5].tolist()
            result["sample"] = duplicates[display_columns].head(10).to_dict('records')

        return result

    def get_numeric_columns(self, exclude_id: bool = True) -> List[str]:
        """
        Get list of numeric column names.

        Args:
            exclude_id: Whether to exclude ID columns (default: True)

        Returns:
            List of numeric column names
        """
        numeric_cols = self.df.select_dtypes(include=[np.number]).columns.tolist()
        if exclude_id and 'listing_id' in numeric_cols:
            numeric_cols.remove('listing_id')
        return numeric_cols

    def get_categorical_columns(self) -> List[str]:
        """
        Get list of categorical (object type) column names.

        Returns:
            List of categorical column names
        """
        return self.df.select_dtypes(include=['object']).columns.tolist()

    def get_columns_info(self) -> Dict[str, Any]:
        """
        Get detailed column information for frontend feature selection.

        Returns:
            Dictionary with column lists and metadata
        """
        return {
            'numeric': self.get_numeric_columns(),
            'categorical': self.get_categorical_columns(),
            'all': list(self.df.columns),
            'unique_counts': {col: int(self.df[col].nunique()) for col in self.df.columns},
            'dtypes': self.df.dtypes.astype(str).to_dict()
        }

    def _extract_brand_and_model_columns(self):
        """
        Extract brand and model from title and add as columns to self.df.
        Called once during initialization.
        """
        if 'title' not in self.df.columns:
            return

        # Known multi-word brands
        MULTI_WORD_BRANDS = {
            'land rover': 'Land Rover',
            'alfa romeo': 'Alfa Romeo',
            'aston martin': 'Aston Martin',
            'rolls royce': 'Rolls-Royce',
            'rolls-royce': 'Rolls-Royce',
            'mercedes benz': 'Mercedes-Benz',
            'mercedes-benz': 'Mercedes-Benz'
        }

        def parse_title(title):
            if pd.isna(title):
                return None, None

            # Clean title - remove newlines and extra spaces
            title_clean = ' '.join(str(title).split())
            title_lower = title_clean.lower()

            # Check for multi-word brands first
            for brand_key, brand_proper in MULTI_WORD_BRANDS.items():
                if title_lower.startswith(brand_key):
                    # Extract model (everything after brand, before comma if present)
                    remaining = title_clean[len(brand_key):].strip()
                    model = remaining.split(',')[0].strip() if ',' in remaining else remaining
                    return brand_proper, model

            # Single-word brand (default)
            parts = title_clean.split(',')[0].strip().split()
            if len(parts) >= 2:
                brand = parts[0]
                model = ' '.join(parts[1:])
                return brand, model
            elif len(parts) == 1:
                return parts[0], None
            else:
                return None, None

        # Apply extraction directly to self.df
        self.df[['brand', 'model']] = self.df['title'].apply(
            lambda x: pd.Series(parse_title(x))
        )

    def get_brand_analysis(self, top_n: int = 15) -> Dict[str, Any]:
        """
        Analyze brands with counts and average prices.

        Args:
            top_n: Number of top brands to return for bar charts

        Returns:
            Dictionary with brand statistics
            - top_brands: Limited to top_n by count (for bar charts)
            - brand_statistics: ALL brands with stats (for scatter plots to include luxury brands)
        """
        # Filter out missing brands
        df_brands = self.df[self.df['brand'].notna()].copy()

        # Count by brand - limit to top_n for display
        brand_counts = df_brands['brand'].value_counts().head(top_n)

        # Aggregate statistics by brand - GET ALL BRANDS (not limited)
        brand_stats_all = df_brands.groupby('brand').agg({
            'price': ['mean', 'median', 'count'],
            'year': 'mean',
            'mileage': 'mean',
            'power': 'mean'
        }).round(0)

        # Flatten multi-level columns
        brand_stats_all.columns = ['_'.join(col).strip() for col in brand_stats_all.columns.values]
        # Sort by count but KEEP ALL brands for scatter plots
        brand_stats_all = brand_stats_all.sort_values('price_count', ascending=False)

        # Get top N for bar charts
        brand_stats_top = brand_stats_all.head(top_n)

        return {
            "total_brands": int(df_brands['brand'].nunique()),
            "top_brands": brand_counts.reset_index().rename(
                columns={'brand': 'brand', 'count': 'count'}
            ).to_dict('records'),
            "brand_statistics": brand_stats_all.reset_index().to_dict('records'),  # ALL brands for scatter plots
            "brand_statistics_top": brand_stats_top.reset_index().to_dict('records')  # Top N for bar charts
        }

    def get_models_by_brand(self, brand: str, top_n: int = 10) -> Dict[str, Any]:
        """
        Get models for a specific brand with statistics.

        Args:
            brand: Brand name (e.g., "BMW", "Škoda")
            top_n: Number of top models to return

        Returns:
            Dictionary with model information for the brand
        """
        # Filter by brand (case-insensitive)
        brand_data = self.df[
            self.df['brand'].str.lower() == brand.lower()
        ].copy()

        if len(brand_data) == 0:
            return {
                "brand": brand,
                "error": "Brand not found",
                "available_brands": df_with_brands['brand'].value_counts().head(20).index.tolist()
            }

        # Model counts
        model_counts = brand_data['model'].value_counts().head(top_n)

        # Model statistics
        model_stats = brand_data.groupby('model').agg({
            'price': ['mean', 'median', 'count'],
            'year': 'mean',
            'mileage': 'mean'
        }).round(0)

        # Flatten columns
        model_stats.columns = ['_'.join(col).strip() for col in model_stats.columns.values]
        model_stats = model_stats.sort_values('price_count', ascending=False).head(top_n)

        return {
            "brand": brand,
            "total_listings": int(len(brand_data)),
            "unique_models": int(brand_data['model'].nunique()),
            "top_models": model_counts.reset_index().rename(
                columns={'model': 'model', 'count': 'count'}
            ).to_dict('records'),
            "model_statistics": model_stats.reset_index().to_dict('records')
        }

    def filter_cars(self, filters: Dict[str, Any], limit: int = 100, offset: int = 0) -> Dict[str, Any]:
        """
        Filter car listings based on various criteria.

        Args:
            filters: Dictionary of filter criteria
                - column: Column name to filter
                - values: Specific values to match (for categorical/discrete)
                - min_value: Minimum value (for numeric ranges)
                - max_value: Maximum value (for numeric ranges)
                - indices: Specific row indices to retrieve
            limit: Maximum number of results to return
            offset: Number of results to skip

        Returns:
            Dictionary with filtered listings and metadata
        """
        df = self.df.copy()

        # Apply filters
        if 'indices' in filters:
            # Filter by specific row indices (e.g., outlier points)
            indices = filters['indices']
            df = df.iloc[indices]
        elif 'column' in filters:
            column = filters['column']

            if column not in df.columns:
                raise ValueError(f"Column {column} does not exist")

            # Filter by specific values (categorical or discrete)
            if 'values' in filters:
                values = filters['values']
                if isinstance(values, list):
                    df = df[df[column].isin(values)]
                else:
                    df = df[df[column] == values]

            # Filter by range (numeric)
            if 'min_value' in filters:
                df = df[df[column] >= filters['min_value']]
            if 'max_value' in filters:
                df = df[df[column] <= filters['max_value']]

        # Get total count before pagination
        total_count = len(df)

        # Apply pagination
        df = df.iloc[offset:offset + limit]

        # Convert to records and replace NaN/None with None (which becomes null in JSON)
        listings = df.replace({np.nan: None}).to_dict('records')

        return {
            "total_count": total_count,
            "limit": limit,
            "offset": offset,
            "listings": listings
        }
