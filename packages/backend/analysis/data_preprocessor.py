import pandas as pd
import numpy as np
from pathlib import Path
from typing import Dict, List, Optional, Any
from sklearn.preprocessing import StandardScaler, MinMaxScaler, PowerTransformer, LabelEncoder
from sklearn.feature_selection import SelectKBest, chi2, f_classif
from sklearn.ensemble import IsolationForest
import pickle
import json


class DataPreprocessor:
    """
    Handles all data preprocessing and transformations for ML.
    Keeps original data intact and provides different processed versions.
    """

    def __init__(self, data_path: str):
        self.data_path = Path(data_path)
        self.original_df = self._load_data()

        # Cache for processed versions
        self._encoded_df = None
        self._scaled_df = None
        self._ml_ready_df = None
        self._encoders = {}
        self._scalers = {}

    def _load_data(self) -> pd.DataFrame:
        """Load original data and parse formatted numeric columns"""
        if not self.data_path.exists():
            raise FileNotFoundError(f"Data file not found at {self.data_path}")

        df = pd.read_csv(self.data_path, sep=';')

        # Parse formatted numeric columns (from scraper)
        # engine_volume: "1 968 ccm" -> 1968
        # power: "110 kW" -> 110
        if 'engine_volume' in df.columns:
            df['engine_volume'] = df['engine_volume'].apply(self._parse_engine_volume)

        if 'power' in df.columns:
            df['power'] = df['power'].apply(self._parse_power)

        return df

    @staticmethod
    def _parse_engine_volume(value):
        """Parse engine volume from '1 968 ccm' format to 1968"""
        if pd.isna(value):
            return None
        try:
            # Remove ' ccm', remove spaces, convert to int
            cleaned = str(value).replace(' ccm', '').replace(' ', '')
            return int(cleaned)
        except:
            return None

    @staticmethod
    def _parse_power(value):
        """Parse power from '110 kW' format to 110"""
        if pd.isna(value):
            return None
        try:
            # Remove ' kW', remove spaces, convert to int
            cleaned = str(value).replace(' kW', '').replace(' ', '')
            return int(cleaned)
        except:
            return None

    def get_original(self) -> pd.DataFrame:
        """Get original unmodified data"""
        return self.original_df.copy()

    def get_clean(self,
                  drop_duplicates: bool = True,
                  drop_missing: bool = False,
                  fill_missing: Optional[Dict[str, Any]] = None) -> pd.DataFrame:
        """
        Get cleaned version of data

        Args:
            drop_duplicates: Remove duplicate rows
            drop_missing: Drop rows with any missing values
            fill_missing: Dict of {column: fill_value} for imputation
        """
        df = self.original_df.copy()

        if drop_duplicates:
            df = df.drop_duplicates()

        if drop_missing:
            df = df.dropna()
        elif fill_missing:
            df = df.fillna(fill_missing)

        return df

    def get_encoded(self,
                   categorical_columns: Optional[List[str]] = None,
                   method: str = 'label',
                   handle_unknown: str = 'error') -> pd.DataFrame:
        """
        Get data with encoded categorical variables

        Args:
            categorical_columns: List of columns to encode (None = auto-detect)
            method: 'label' for label encoding, 'onehot' for one-hot encoding
            handle_unknown: How to handle unknown categories ('error' or 'ignore')

        Returns:
            DataFrame with encoded categorical variables
        """
        if self._encoded_df is not None:
            return self._encoded_df.copy()

        df = self.original_df.copy()

        # Auto-detect categorical columns if not specified
        if categorical_columns is None:
            categorical_columns = df.select_dtypes(include=['object']).columns.tolist()

        if method == 'label':
            for col in categorical_columns:
                if col not in df.columns:
                    continue

                le = LabelEncoder()
                # Handle NaN values
                mask = df[col].notna()
                df.loc[mask, f'{col}_encoded'] = le.fit_transform(df.loc[mask, col].astype(str))
                self._encoders[col] = le

        elif method == 'onehot':
            df = pd.get_dummies(df, columns=categorical_columns, prefix=categorical_columns)

        self._encoded_df = df
        return df.copy()

    def get_scaled(self,
                  numeric_columns: Optional[List[str]] = None,
                  method: str = 'standard') -> pd.DataFrame:
        """
        Get data with scaled numeric variables

        Args:
            numeric_columns: List of columns to scale (None = auto-detect)
            method: 'standard' (z-score), 'minmax' (0-1 range), or 'power' (Yeo-Johnson)

        Returns:
            DataFrame with scaled numeric variables
        """
        if self._scaled_df is not None:
            return self._scaled_df.copy()

        df = self.original_df.copy()

        # Auto-detect numeric columns if not specified
        if numeric_columns is None:
            numeric_columns = df.select_dtypes(include=[np.number]).columns.tolist()
            # Exclude ID columns
            numeric_columns = [col for col in numeric_columns if 'id' not in col.lower()]

        if method == 'standard':
            scaler = StandardScaler()
        elif method == 'minmax':
            scaler = MinMaxScaler()
        elif method == 'power':
            scaler = PowerTransformer(method='yeo-johnson', standardize=True)
        else:
            raise ValueError(f"Unknown scaling method: {method}")

        # Scale each numeric column
        for col in numeric_columns:
            if col not in df.columns:
                continue

            mask = df[col].notna()
            df.loc[mask, f'{col}_scaled'] = scaler.fit_transform(
                df.loc[mask, col].values.reshape(-1, 1)
            ).flatten()

        self._scaled_df = df
        return df.copy()

    def get_ml_ready(self,
                    target_column: Optional[str] = None,
                    drop_columns: Optional[List[str]] = None,
                    encode_categoricals: bool = True,
                    scale_numerics: bool = True) -> Dict[str, pd.DataFrame]:
        """
        Get ML-ready dataset with all preprocessing applied

        Args:
            target_column: Target variable (will be separated)
            drop_columns: Columns to drop (e.g., IDs, URLs, text)
            encode_categoricals: Whether to encode categorical variables
            scale_numerics: Whether to scale numeric variables

        Returns:
            Dict with 'features' and optionally 'target' DataFrames
        """
        df = self.original_df.copy()

        # Drop specified columns
        if drop_columns:
            df = df.drop(columns=[col for col in drop_columns if col in df.columns])

        # Separate target
        result = {}
        if target_column and target_column in df.columns:
            result['target'] = df[target_column].copy()
            df = df.drop(columns=[target_column])

        # Encode categoricals
        if encode_categoricals:
            categorical_cols = df.select_dtypes(include=['object']).columns.tolist()
            for col in categorical_cols:
                if col in df.columns:
                    le = LabelEncoder()
                    mask = df[col].notna()
                    df.loc[mask, col] = le.fit_transform(df.loc[mask, col].astype(str))
                    self._encoders[col] = le

        # Scale numerics
        if scale_numerics:
            numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
            scaler = StandardScaler()
            df[numeric_cols] = scaler.fit_transform(df[numeric_cols].fillna(0))
            self._scalers['numeric'] = scaler

        result['features'] = df
        self._ml_ready_df = result

        return result

    def save_processed(self, output_path: str, version: str = 'ml_ready'):
        """
        Save processed data to file

        Args:
            output_path: Path to save the file
            version: Which version to save ('clean', 'encoded', 'scaled', 'ml_ready')
        """
        if version == 'clean':
            df = self.get_clean()
        elif version == 'encoded':
            df = self.get_encoded()
        elif version == 'scaled':
            df = self.get_scaled()
        elif version == 'ml_ready':
            data = self.get_ml_ready()
            df = data['features']
        else:
            raise ValueError(f"Unknown version: {version}")

        output_path = Path(output_path)
        df.to_csv(output_path, index=False, sep=';')

        # Save encoders/scalers alongside
        if self._encoders or self._scalers:
            metadata_path = output_path.with_suffix('.pkl')
            with open(metadata_path, 'wb') as f:
                pickle.dump({
                    'encoders': self._encoders,
                    'scalers': self._scalers
                }, f)

    def add_engineered_features(self, df: Optional[pd.DataFrame] = None) -> pd.DataFrame:
        """
        Add engineered features

        Args:
            df: DataFrame to add features to (None = use original)

        Returns:
            DataFrame with new features
        """
        if df is None:
            df = self.original_df.copy()

        # Car age
        if 'year' in df.columns:
            current_year = pd.Timestamp.now().year
            df['car_age'] = current_year - df['year']

        # Price per km
        if 'price' in df.columns and 'mileage' in df.columns:
            df['price_per_km'] = df['price'] / (df['mileage'] + 1)  # +1 to avoid division by zero

        # Extract brand from title
        if 'title' in df.columns:
            df['brand'] = df['title'].str.split(',').str[0].str.split().str[0]

        # Power to weight (if we have both)
        if 'power' in df.columns and 'engine_volume' in df.columns:
            df['power_per_liter'] = df['power'] / (df['engine_volume'] / 1000 + 0.1)

        return df

    def get_info(self) -> Dict[str, Any]:
        """Get information about available processed versions"""
        return {
            "original_shape": self.original_df.shape,
            "cached_versions": {
                "encoded": self._encoded_df is not None,
                "scaled": self._scaled_df is not None,
                "ml_ready": self._ml_ready_df is not None
            },
            "encoders": list(self._encoders.keys()),
            "scalers": list(self._scalers.keys())
        }

    # ==========================================
    # CLUSTERING-SPECIFIC METHODS
    # ==========================================

    def extract_brand(self, df: Optional[pd.DataFrame] = None) -> pd.DataFrame:
        """
        Extract car brand from title, handling multi-word brands.

        Args:
            df: DataFrame to process (None = use original)

        Returns:
            DataFrame with 'brand' column added

        Examples:
            - "Škoda Octavia" → "Škoda"
            - "Land Rover Discovery" → "Land Rover"
            - "Alfa Romeo Giulia" → "Alfa Romeo"
        """
        if df is None:
            df = self.original_df.copy()
        else:
            df = df.copy()

        # Known multi-word brands (Czech car market)
        MULTI_WORD_BRANDS = {
            'land rover': 'Land Rover',
            'alfa romeo': 'Alfa Romeo',
            'aston martin': 'Aston Martin',
            'rolls royce': 'Rolls-Royce',
            'mercedes benz': 'Mercedes-Benz',
            'mercedes-benz': 'Mercedes-Benz'
        }

        def get_brand(title):
            if pd.isna(title):
                return None

            title_lower = title.lower()

            # Check multi-word brands first
            for pattern, brand_name in MULTI_WORD_BRANDS.items():
                if title_lower.startswith(pattern):
                    return brand_name

            # Otherwise, first word is brand
            parts = title.split()
            return parts[0] if parts else None

        if 'title' in df.columns:
            df['brand'] = df['title'].apply(get_brand)

        return df

    def analyze_categorical_cardinality(self) -> Dict[str, int]:
        """
        Analyze cardinality (unique value count) of categorical columns.
        Useful for deciding which columns to one-hot encode vs label encode vs drop.

        Returns:
            Dictionary mapping column name to unique value count

        Example:
            {
                'fuel_type': 5,        # Low - good for one-hot
                'transmission': 2,     # Low - good for one-hot
                'body_type': 8,        # Medium - good for one-hot
                'color': 15,           # Medium-high - consider label encoding
                'location': 150,       # High - consider dropping
                'title': 1500          # Very high - drop
            }
        """
        categorical_cols = self.original_df.select_dtypes(include=['object']).columns
        cardinality = {}

        for col in categorical_cols:
            cardinality[col] = int(self.original_df[col].nunique())

        return cardinality

    def prepare_categorical_for_clustering(
        self,
        df: Optional[pd.DataFrame] = None,
        columns_to_encode: Optional[List[str]] = None,
        max_cardinality: int = 10,
        strategy: str = 'auto'
    ) -> pd.DataFrame:
        """
        Prepare categorical columns for clustering based on cardinality.

        Args:
            df: DataFrame to process (None = use original)
            columns_to_encode: Specific columns to encode (None = auto-detect)
            max_cardinality: Maximum unique values for one-hot encoding
            strategy: 'auto', 'onehot', 'label', or 'drop'
                - auto: one-hot if cardinality <= max_cardinality, else label encode
                - onehot: force one-hot encoding
                - label: force label encoding
                - drop: drop high-cardinality columns

        Returns:
            DataFrame with encoded categorical columns
        """
        if df is None:
            df = self.original_df.copy()
        else:
            df = df.copy()

        if columns_to_encode is None:
            columns_to_encode = df.select_dtypes(include=['object']).columns.tolist()

        for col in columns_to_encode:
            if col not in df.columns:
                continue

            cardinality = df[col].nunique()

            if strategy == 'auto':
                if cardinality <= max_cardinality:
                    # One-hot encode low cardinality
                    dummies = pd.get_dummies(df[col], prefix=col, drop_first=True)
                    df = pd.concat([df.drop(col, axis=1), dummies], axis=1)
                else:
                    # Label encode high cardinality
                    le = LabelEncoder()
                    mask = df[col].notna()
                    df.loc[mask, f'{col}_encoded'] = le.fit_transform(df.loc[mask, col].astype(str))
                    df = df.drop(col, axis=1)
                    self._encoders[col] = le

            elif strategy == 'onehot':
                dummies = pd.get_dummies(df[col], prefix=col, drop_first=True)
                df = pd.concat([df.drop(col, axis=1), dummies], axis=1)

            elif strategy == 'label':
                le = LabelEncoder()
                mask = df[col].notna()
                df.loc[mask, col] = le.fit_transform(df.loc[mask, col].astype(str))
                self._encoders[col] = le

            elif strategy == 'drop':
                df = df.drop(col, axis=1)

        return df

    def handle_missing_values(
        self,
        df: Optional[pd.DataFrame] = None,
        strategy: str = 'drop',
        columns: Optional[List[str]] = None,
        fill_values: Optional[Dict[str, Any]] = None
    ) -> pd.DataFrame:
        """
        Handle missing values - returns NEW DataFrame.

        Args:
            df: DataFrame to process (None = use original)
            strategy: 'drop', 'mean', 'median', 'mode', 'auto', 'custom'
                - 'auto': median for numeric, mode for categorical (RECOMMENDED)
                - 'median': median for numeric only
                - 'mode': mode for all columns
                - 'mean': mean for numeric only
                - 'drop': drop rows with missing values
                - 'custom': use fill_values dict
            columns: Columns to apply strategy to (None = all)
            fill_values: Custom fill values dict for strategy='custom'

        Returns:
            DataFrame with missing values handled
        """
        if df is None:
            df = self.original_df.copy()
        else:
            df = df.copy()

        if columns is None:
            columns = df.columns.tolist()

        if strategy == 'drop':
            df = df.dropna(subset=columns)

        elif strategy == 'auto':
            # Smart strategy: median for numeric, mode for categorical
            for col in columns:
                if col not in df.columns:
                    continue
                if pd.api.types.is_numeric_dtype(df[col]):
                    # Numeric: use median (robust to outliers)
                    df[col].fillna(df[col].median(), inplace=True)
                else:
                    # Categorical: use mode (most common value)
                    mode_val = df[col].mode()
                    if len(mode_val) > 0:
                        df[col].fillna(mode_val[0], inplace=True)

        elif strategy == 'mean':
            for col in columns:
                if col in df.columns and pd.api.types.is_numeric_dtype(df[col]):
                    df[col].fillna(df[col].mean(), inplace=True)

        elif strategy == 'median':
            for col in columns:
                if col in df.columns and pd.api.types.is_numeric_dtype(df[col]):
                    df[col].fillna(df[col].median(), inplace=True)

        elif strategy == 'mode':
            for col in columns:
                if col in df.columns:
                    mode_val = df[col].mode()
                    if len(mode_val) > 0:
                        df[col].fillna(mode_val[0], inplace=True)

        elif strategy == 'custom':
            if fill_values:
                df.fillna(fill_values, inplace=True)

        return df

    def detect_outliers_iqr(
        self,
        df: pd.DataFrame,
        columns: List[str],
        threshold: float = 1.5
    ) -> pd.Series:
        """
        Detect outliers using IQR method.

        Args:
            df: DataFrame to analyze
            columns: Numeric columns to check
            threshold: IQR multiplier (default 1.5)

        Returns:
            Boolean Series where True = is outlier
        """
        is_outlier = pd.Series([False] * len(df), index=df.index)

        for col in columns:
            if col not in df.columns or not pd.api.types.is_numeric_dtype(df[col]):
                continue

            Q1 = df[col].quantile(0.25)
            Q3 = df[col].quantile(0.75)
            IQR = Q3 - Q1
            lower_bound = Q1 - threshold * IQR
            upper_bound = Q3 + threshold * IQR

            is_outlier |= (df[col] < lower_bound) | (df[col] > upper_bound)

        return is_outlier

    def remove_outliers(
        self,
        df: Optional[pd.DataFrame] = None,
        columns: Optional[List[str]] = None,
        method: str = 'iqr',
        threshold: float = 1.5
    ) -> pd.DataFrame:
        """
        Remove outliers - returns NEW DataFrame (original never modified).

        Args:
            df: DataFrame to process (None = use original)
            columns: Columns to check for outliers (None = all numeric)
            method: 'iqr' or 'zscore'
            threshold: IQR multiplier (1.5) or z-score threshold (3.0)

        Returns:
            New DataFrame with outliers removed
        """
        if df is None:
            df = self.original_df.copy()
        else:
            df = df.copy()

        if columns is None:
            columns = df.select_dtypes(include=[np.number]).columns.tolist()
            columns = [c for c in columns if 'id' not in c.lower()]

        if method == 'iqr':
            is_outlier = self.detect_outliers_iqr(df, columns, threshold)
            df_clean = df[~is_outlier].copy()

        elif method == 'zscore':
            is_outlier = pd.Series([False] * len(df), index=df.index)
            for col in columns:
                if col not in df.columns or not pd.api.types.is_numeric_dtype(df[col]):
                    continue
                z_scores = np.abs((df[col] - df[col].mean()) / df[col].std())
                is_outlier |= z_scores > threshold
            df_clean = df[~is_outlier].copy()

        else:
            raise ValueError(f"Unknown method: {method}. Use 'iqr' or 'zscore'")

        return df_clean

    def select_features_manual(
        self,
        df: pd.DataFrame,
        features: List[str]
    ) -> pd.DataFrame:
        """
        Manually select specific features for clustering.

        Args:
            df: DataFrame to select from
            features: List of column names to keep

        Returns:
            DataFrame with only selected features
        """
        available_features = [f for f in features if f in df.columns]
        return df[available_features].copy()

    def select_features_kbest(
        self,
        df: pd.DataFrame,
        target_column: str,
        k: int = 10,
        score_func: str = 'f_classif'
    ) -> Dict[str, Any]:
        """
        Select k best features using statistical tests.

        Args:
            df: DataFrame with features
            target_column: Target column name
            k: Number of features to select
            score_func: 'f_classif', 'chi2', or 'mutual_info'

        Returns:
            Dictionary with selected features and scores
        """
        if target_column not in df.columns:
            raise ValueError(f"Target column '{target_column}' not found")

        X = df.drop(columns=[target_column])
        y = df[target_column]

        # Only numeric features for SelectKBest
        X_numeric = X.select_dtypes(include=[np.number])

        if score_func == 'chi2':
            # chi2 requires non-negative values
            if (X_numeric < 0).any().any():
                raise ValueError("chi2 requires non-negative values")
            selector = SelectKBest(chi2, k=min(k, X_numeric.shape[1]))
        elif score_func == 'f_classif':
            selector = SelectKBest(f_classif, k=min(k, X_numeric.shape[1]))
        else:
            raise ValueError(f"Unknown score_func: {score_func}")

        selector.fit(X_numeric, y)

        # Get selected feature names
        selected_mask = selector.get_support()
        selected_features = X_numeric.columns[selected_mask].tolist()
        feature_scores = dict(zip(X_numeric.columns, selector.scores_))

        return {
            'selected_features': selected_features,
            'feature_scores': {k: float(v) for k, v in feature_scores.items()},
            'n_features': len(selected_features)
        }

    def get_clustering_ready(
        self,
        selected_features: Optional[List[str]] = None,
        use_all_numeric: bool = False,
        extract_brand: bool = False,
        remove_outliers: bool = False,
        outlier_columns: Optional[List[str]] = None,
        outlier_method: str = 'iqr',
        outlier_threshold: float = 1.5,
        handle_missing: str = 'drop',
        encode_categoricals: bool = True,
        categorical_strategy: str = 'auto',
        max_cardinality: int = 10,
        scale_method: str = 'standard',
        drop_columns: Optional[List[str]] = None
    ) -> pd.DataFrame:
        """
        Complete pipeline for clustering preparation.
        Returns ready-to-cluster DataFrame.

        Args:
            selected_features: Manual feature selection (None = use all or all numeric)
            use_all_numeric: Use all numeric features (ignored if selected_features provided)
            extract_brand: Extract brand from title
            remove_outliers: Remove outliers from data
            outlier_columns: Columns to check for outliers
            outlier_method: 'iqr' or 'zscore'
            outlier_threshold: Threshold for outlier detection
            handle_missing: Strategy for missing values ('drop', 'mean', 'median', 'mode')
            encode_categoricals: Encode categorical variables
            categorical_strategy: 'auto', 'onehot', 'label', 'drop'
            max_cardinality: Max unique values for one-hot encoding (in 'auto' mode)
            scale_method: 'standard' or 'minmax'
            drop_columns: Columns to drop (IDs, URLs, text fields)

        Returns:
            Clustering-ready DataFrame

        Example:
            # Experiment 1: All numeric features, scaled
            df1 = preprocessor.get_clustering_ready(
                use_all_numeric=True,
                scale_method='standard'
            )

            # Experiment 2: Manual feature selection
            df2 = preprocessor.get_clustering_ready(
                selected_features=['price', 'year', 'mileage', 'power'],
                remove_outliers=True,
                scale_method='minmax'
            )

            # Experiment 3: With categorical features
            df3 = preprocessor.get_clustering_ready(
                selected_features=['price', 'year', 'fuel_type', 'transmission'],
                encode_categoricals=True,
                categorical_strategy='onehot'
            )
        """
        df = self.original_df.copy()

        # 1. Extract brand if requested
        if extract_brand:
            df = self.extract_brand(df)

        # 2. Drop unwanted columns
        default_drop = ['listing_id', 'url', 'title', 'scraped_at', 'additional_info']
        if drop_columns:
            default_drop.extend(drop_columns)
        df = df.drop(columns=[col for col in default_drop if col in df.columns])

        # 3. Handle missing values
        df = self.handle_missing_values(df, strategy=handle_missing)

        # 4. Remove outliers if requested
        if remove_outliers:
            df = self.remove_outliers(df, columns=outlier_columns, method=outlier_method, threshold=outlier_threshold)

        # 5. Select features
        if selected_features:
            df = self.select_features_manual(df, selected_features)
        elif use_all_numeric:
            numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
            df = df[numeric_cols]

        # 6. Encode categorical variables
        if encode_categoricals:
            categorical_cols = df.select_dtypes(include=['object']).columns.tolist()
            if categorical_cols:
                df = self.prepare_categorical_for_clustering(
                    df,
                    columns_to_encode=categorical_cols,
                    max_cardinality=max_cardinality,
                    strategy=categorical_strategy
                )

        # 7. Scale numeric features
        numeric_cols = df.select_dtypes(include=[np.number]).columns.tolist()
        if numeric_cols and scale_method and scale_method != 'none':
            if scale_method == 'standard':
                scaler = StandardScaler()
            elif scale_method == 'minmax':
                scaler = MinMaxScaler()
            elif scale_method == 'power':
                # PowerTransformer can fail with constant columns or extreme values
                # Check for constant columns first
                const_cols = [col for col in numeric_cols if df[col].nunique() <= 1]
                if const_cols:
                    # Remove constant columns before scaling
                    numeric_cols = [col for col in numeric_cols if col not in const_cols]
                    df = df.drop(columns=const_cols)

                # Use StandardScaler as fallback for encoded categoricals
                # Only use PowerTransformer for original numeric features
                scaler = PowerTransformer(method='yeo-johnson', standardize=True)
            else:
                raise ValueError(f"Unknown scale_method: {scale_method}")

            try:
                df[numeric_cols] = scaler.fit_transform(df[numeric_cols])
                self._scalers[f'clustering_{scale_method}'] = scaler
            except Exception as e:
                # PowerTransformer can fail with certain data distributions
                # Fall back to StandardScaler if it fails
                if scale_method == 'power':
                    import warnings
                    warnings.warn(f"PowerTransformer failed ({str(e)}), falling back to StandardScaler", RuntimeWarning)
                    scaler = StandardScaler()
                    df[numeric_cols] = scaler.fit_transform(df[numeric_cols])
                    self._scalers[f'clustering_standard'] = scaler
                else:
                    raise

        # Drop any remaining NaN values
        df = df.dropna()

        return df

    def save_preprocessing_config(
        self,
        config: Dict[str, Any],
        experiment_name: str,
        output_dir: str = 'experiments'
    ):
        """
        Save preprocessing configuration for reproducibility.
        Essential for comparing different clustering experiments!

        Args:
            config: Configuration dictionary
            experiment_name: Name of the experiment
            output_dir: Directory to save configs
        """
        output_path = Path(output_dir)
        output_path.mkdir(exist_ok=True)

        config_file = output_path / f"{experiment_name}_config.json"
        with open(config_file, 'w') as f:
            json.dump(config, f, indent=2)

        print(f"Configuration saved to {config_file}")

    # ==========================================
    # PREVIEW & INSPECTION METHODS (Add these)
    # ==========================================
        """
        Analyze missing values for preview.
        """
        df = self.original_df
        missing_stats = {}
        
        for col in df.columns:
            count = int(df[col].isnull().sum())
            if count > 0:
                missing_stats[col] = {
                    "count": count,
                    "percentage": round((count / len(df)) * 100, 2),
                    "dtype": str(df[col].dtype)
                }
                
        return missing_stats