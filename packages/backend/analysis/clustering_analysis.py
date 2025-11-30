import pandas as pd
import numpy as np
from typing import Dict, List, Optional, Any, Tuple
from sklearn.cluster import KMeans, AgglomerativeClustering, DBSCAN
from sklearn.decomposition import PCA
from sklearn.manifold import TSNE
from sklearn.metrics import silhouette_score, silhouette_samples, calinski_harabasz_score, davies_bouldin_score
from scipy.cluster.hierarchy import dendrogram, linkage
from scipy.spatial.distance import cdist
import warnings

warnings.filterwarnings('ignore')


class ClusteringAnalysis:
    """
    Handles all clustering methods and analysis.
    Works with preprocessed data from DataPreprocessor.
    """

    def __init__(self, data: pd.DataFrame, original_feature_names: Optional[List[str]] = None):
        """
        Initialize clustering analysis.

        Args:
            data: Preprocessed DataFrame ready for clustering (scaled, encoded, etc.)
            original_feature_names: Original feature names before encoding (for interpretation)
        """
        self.data = data
        self.original_feature_names = original_feature_names or list(data.columns)
        self.cluster_labels = None
        self.cluster_centers = None
        self.clustering_method = None

    # ==========================================
    # K-MEANS CLUSTERING
    # ==========================================

    def kmeans_elbow_method(
        self,
        k_range: Tuple[int, int] = (2, 11),
        random_state: int = 42
    ) -> Dict[str, Any]:
        """
        Perform elbow method analysis for K-Means.
        Returns SSE (inertia) for different k values.

        Args:
            k_range: Tuple of (min_k, max_k) - range of k values to test
            random_state: Random state for reproducibility

        Returns:
            Dictionary with k values, SSE values, and suggested optimal k
        """
        k_values = list(range(k_range[0], k_range[1]))
        sse_values = []
        silhouette_scores = []

        for k in k_values:
            kmeans = KMeans(n_clusters=k, random_state=random_state, n_init=10)
            kmeans.fit(self.data)
            sse_values.append(kmeans.inertia_)

            # Calculate silhouette score
            labels = kmeans.labels_
            silhouette_avg = silhouette_score(self.data, labels)
            silhouette_scores.append(silhouette_avg)

        # Suggest optimal k using elbow detection (simple method)
        # Find point with maximum distance from line connecting first and last points
        if len(k_values) > 2:
            # Normalize values
            sse_normalized = np.array(sse_values)
            sse_normalized = (sse_normalized - sse_normalized.min()) / (sse_normalized.max() - sse_normalized.min())

            # Line from first to last point
            point1 = np.array([0, sse_normalized[0]])
            point2 = np.array([len(sse_normalized) - 1, sse_normalized[-1]])

            # Calculate distances
            distances = []
            for i, sse in enumerate(sse_normalized):
                point = np.array([i, sse])
                # Distance from point to line
                dist = np.abs(np.cross(point2 - point1, point1 - point)) / np.linalg.norm(point2 - point1)
                distances.append(dist)

            suggested_k = k_values[np.argmax(distances)]
        else:
            suggested_k = k_values[0]

        # Also suggest k with best silhouette score
        best_silhouette_k = k_values[np.argmax(silhouette_scores)]

        return {
            "k_values": k_values,
            "sse_values": sse_values,
            "silhouette_scores": silhouette_scores,
            "suggested_k_elbow": suggested_k,
            "suggested_k_silhouette": best_silhouette_k,
            "method": "elbow",
            "recommendation": f"Elbow method suggests k={suggested_k}, Silhouette score suggests k={best_silhouette_k}"
        }

    def perform_kmeans(
        self,
        n_clusters: int,
        random_state: int = 42,
        max_iter: int = 300
    ) -> Dict[str, Any]:
        """
        Perform K-Means clustering.

        Args:
            n_clusters: Number of clusters
            random_state: Random state for reproducibility
            max_iter: Maximum iterations

        Returns:
            Dictionary with clustering results and metrics
        """
        kmeans = KMeans(n_clusters=n_clusters, random_state=random_state, max_iter=max_iter, n_init=10)
        self.cluster_labels = kmeans.fit_predict(self.data)
        self.cluster_centers = kmeans.cluster_centers_
        self.clustering_method = 'kmeans'

        # Calculate metrics
        silhouette_avg = silhouette_score(self.data, self.cluster_labels)
        calinski_score = calinski_harabasz_score(self.data, self.cluster_labels)
        davies_bouldin = davies_bouldin_score(self.data, self.cluster_labels)

        # Cluster sizes
        unique, counts = np.unique(self.cluster_labels, return_counts=True)
        cluster_sizes = dict(zip(unique.tolist(), counts.tolist()))

        return {
            "method": "kmeans",
            "n_clusters": n_clusters,
            "cluster_labels": self.cluster_labels.tolist(),
            "cluster_centers": self.cluster_centers.tolist(),
            "inertia": float(kmeans.inertia_),
            "iterations": int(kmeans.n_iter_),
            "metrics": {
                "silhouette_score": float(silhouette_avg),
                "calinski_harabasz_score": float(calinski_score),
                "davies_bouldin_score": float(davies_bouldin)
            },
            "cluster_sizes": cluster_sizes,
            "total_samples": int(len(self.cluster_labels))
        }

    # ==========================================
    # HIERARCHICAL CLUSTERING
    # ==========================================

    def hierarchical_dendrogram_data(
        self,
        method: str = 'ward',
        metric: str = 'euclidean',
        max_samples: int = 1000
    ) -> Dict[str, Any]:
        """
        Generate dendrogram data for hierarchical clustering.

        Args:
            method: Linkage method ('ward', 'complete', 'average', 'single')
            metric: Distance metric
            max_samples: Maximum samples to use (for performance)

        Returns:
            Dictionary with linkage matrix and dendrogram data
        """
        # Sample data if too large
        if len(self.data) > max_samples:
            sample_indices = np.random.choice(len(self.data), max_samples, replace=False)
            data_sample = self.data.iloc[sample_indices]
        else:
            data_sample = self.data

        # Compute linkage matrix
        linkage_matrix = linkage(data_sample, method=method, metric=metric)

        # Calculate distances at each merge
        merge_distances = linkage_matrix[:, 2].tolist()

        # Suggest optimal number of clusters based on distance jumps
        if len(merge_distances) > 5:
            # Look for large jumps in distance
            distance_diffs = np.diff(merge_distances[::-1])  # Reverse to go from bottom to top
            # Find top 3 largest jumps
            largest_jumps_indices = np.argsort(distance_diffs)[-3:][::-1]
            suggested_n_clusters = (largest_jumps_indices + 2).tolist()  # +2 because of diff and indexing
        else:
            suggested_n_clusters = [3]

        return {
            "method": method,
            "metric": metric,
            "linkage_matrix": linkage_matrix.tolist(),
            "merge_distances": merge_distances,
            "n_samples_used": len(data_sample),
            "suggested_n_clusters": suggested_n_clusters,
            "recommendation": f"Based on dendrogram analysis, consider {suggested_n_clusters[0]} clusters"
        }

    def perform_hierarchical(
        self,
        n_clusters: int,
        linkage_method: str = 'ward',
        metric: str = 'euclidean'
    ) -> Dict[str, Any]:
        """
        Perform hierarchical/agglomerative clustering.

        Args:
            n_clusters: Number of clusters
            linkage_method: Linkage method ('ward', 'complete', 'average', 'single')
            metric: Distance metric (only used if linkage != 'ward')

        Returns:
            Dictionary with clustering results and metrics
        """
        if linkage_method == 'ward':
            clustering = AgglomerativeClustering(n_clusters=n_clusters, linkage=linkage_method)
        else:
            clustering = AgglomerativeClustering(
                n_clusters=n_clusters,
                linkage=linkage_method,
                metric=metric
            )

        self.cluster_labels = clustering.fit_predict(self.data)
        self.clustering_method = 'hierarchical'

        # Calculate cluster centers manually (mean of points in each cluster)
        cluster_centers = []
        for i in range(n_clusters):
            cluster_points = self.data[self.cluster_labels == i]
            cluster_centers.append(cluster_points.mean(axis=0).values.tolist())
        self.cluster_centers = np.array(cluster_centers)

        # Calculate metrics
        silhouette_avg = silhouette_score(self.data, self.cluster_labels)
        calinski_score = calinski_harabasz_score(self.data, self.cluster_labels)
        davies_bouldin = davies_bouldin_score(self.data, self.cluster_labels)

        # Cluster sizes
        unique, counts = np.unique(self.cluster_labels, return_counts=True)
        cluster_sizes = dict(zip(unique.tolist(), counts.tolist()))

        return {
            "method": "hierarchical",
            "n_clusters": n_clusters,
            "linkage_method": linkage_method,
            "metric": metric,
            "cluster_labels": self.cluster_labels.tolist(),
            "cluster_centers": cluster_centers,
            "metrics": {
                "silhouette_score": float(silhouette_avg),
                "calinski_harabasz_score": float(calinski_score),
                "davies_bouldin_score": float(davies_bouldin)
            },
            "cluster_sizes": cluster_sizes,
            "total_samples": int(len(self.cluster_labels))
        }

    # ==========================================
    # DBSCAN CLUSTERING
    # ==========================================

    def dbscan_parameter_search(
        self,
        eps_range: Tuple[float, float] = (0.1, 2.0),
        eps_steps: int = 10,
        min_samples_range: Tuple[int, int] = (5, 20)
    ) -> Dict[str, Any]:
        """
        Search for optimal DBSCAN parameters.

        Args:
            eps_range: Range of epsilon values to test
            eps_steps: Number of epsilon values to test
            min_samples_range: Range of min_samples values to test

        Returns:
            Dictionary with parameter suggestions and metrics
        """
        eps_values = np.linspace(eps_range[0], eps_range[1], eps_steps)
        min_samples_values = list(range(min_samples_range[0], min_samples_range[1] + 1, 3))

        results = []
        best_score = -1
        best_params = None

        for eps in eps_values:
            for min_samples in min_samples_values:
                dbscan = DBSCAN(eps=eps, min_samples=min_samples)
                labels = dbscan.fit_predict(self.data)

                n_clusters = len(set(labels)) - (1 if -1 in labels else 0)
                n_noise = list(labels).count(-1)

                # Only calculate silhouette if we have clusters
                if n_clusters > 1 and n_noise < len(labels) * 0.5:  # Less than 50% noise
                    # Only use non-noise points for silhouette
                    mask = labels != -1
                    if sum(mask) > n_clusters:
                        silhouette = silhouette_score(self.data[mask], labels[mask])

                        results.append({
                            "eps": float(eps),
                            "min_samples": int(min_samples),
                            "n_clusters": int(n_clusters),
                            "n_noise": int(n_noise),
                            "noise_percentage": float(n_noise / len(labels) * 100),
                            "silhouette_score": float(silhouette)
                        })

                        if silhouette > best_score:
                            best_score = silhouette
                            best_params = {"eps": eps, "min_samples": min_samples}

        return {
            "parameter_search_results": results,
            "best_params": best_params,
            "best_silhouette": float(best_score) if best_score != -1 else None,
            "recommendation": f"Try eps={best_params['eps']:.2f}, min_samples={best_params['min_samples']}" if best_params else "No good parameters found"
        }

    def perform_dbscan(
        self,
        eps: float = 0.5,
        min_samples: int = 5
    ) -> Dict[str, Any]:
        """
        Perform DBSCAN clustering.

        Args:
            eps: Maximum distance between two samples
            min_samples: Minimum samples in a neighborhood

        Returns:
            Dictionary with clustering results and metrics
        """
        dbscan = DBSCAN(eps=eps, min_samples=min_samples)
        self.cluster_labels = dbscan.fit_predict(self.data)
        self.clustering_method = 'dbscan'

        # Count clusters and noise
        unique_labels = set(self.cluster_labels)
        n_clusters = len(unique_labels) - (1 if -1 in unique_labels else 0)
        n_noise = list(self.cluster_labels).count(-1)

        # Calculate cluster centers for non-noise points
        cluster_centers = []
        for label in sorted([l for l in unique_labels if l != -1]):
            cluster_points = self.data[self.cluster_labels == label]
            cluster_centers.append(cluster_points.mean(axis=0).values.tolist())
        self.cluster_centers = np.array(cluster_centers) if cluster_centers else None

        # Calculate metrics (only for non-noise points)
        metrics = {}
        if n_clusters > 1 and n_noise < len(self.cluster_labels):
            mask = self.cluster_labels != -1
            if sum(mask) > n_clusters:
                silhouette_avg = silhouette_score(self.data[mask], self.cluster_labels[mask])
                calinski_score = calinski_harabasz_score(self.data[mask], self.cluster_labels[mask])
                davies_bouldin = davies_bouldin_score(self.data[mask], self.cluster_labels[mask])

                metrics = {
                    "silhouette_score": float(silhouette_avg),
                    "calinski_harabasz_score": float(calinski_score),
                    "davies_bouldin_score": float(davies_bouldin)
                }

        # Cluster sizes
        unique, counts = np.unique(self.cluster_labels, return_counts=True)
        cluster_sizes = dict(zip(unique.tolist(), counts.tolist()))

        return {
            "method": "dbscan",
            "eps": eps,
            "min_samples": min_samples,
            "n_clusters": int(n_clusters),
            "n_noise": int(n_noise),
            "noise_percentage": float(n_noise / len(self.cluster_labels) * 100),
            "cluster_labels": self.cluster_labels.tolist(),
            "cluster_centers": cluster_centers if cluster_centers else None,
            "metrics": metrics,
            "cluster_sizes": cluster_sizes,
            "total_samples": int(len(self.cluster_labels))
        }

    # ==========================================
    # CLUSTER ANALYSIS & PROFILING
    # ==========================================

    def analyze_clusters(
        self,
        original_data: Optional[pd.DataFrame] = None,
        feature_names: Optional[List[str]] = None
    ) -> Dict[str, Any]:
        """
        Detailed analysis of discovered clusters.

        Args:
            original_data: Original unscaled data (for interpretation)
            feature_names: Feature names for interpretation

        Returns:
            Dictionary with cluster profiles and characteristics
        """
        if self.cluster_labels is None:
            raise ValueError("No clustering has been performed yet")

        # Use provided data or scaled data
        data_for_analysis = original_data if original_data is not None else self.data
        features = feature_names if feature_names is not None else list(data_for_analysis.columns)

        # Add cluster labels to data
        df_with_clusters = data_for_analysis.copy()
        df_with_clusters['cluster'] = self.cluster_labels

        # Filter out noise points for DBSCAN
        df_clusters = df_with_clusters[df_with_clusters['cluster'] != -1].copy()

        cluster_profiles = []
        unique_clusters = sorted([c for c in df_clusters['cluster'].unique() if c != -1])

        for cluster_id in unique_clusters:
            cluster_data = df_clusters[df_clusters['cluster'] == cluster_id]

            # Calculate statistics for each feature
            feature_stats = {}
            for feature in features:
                if feature in cluster_data.columns:
                    feature_stats[feature] = {
                        "mean": float(cluster_data[feature].mean()),
                        "median": float(cluster_data[feature].median()),
                        "std": float(cluster_data[feature].std()),
                        "min": float(cluster_data[feature].min()),
                        "max": float(cluster_data[feature].max())
                    }

            cluster_profiles.append({
                "cluster_id": int(cluster_id),
                "size": int(len(cluster_data)),
                "percentage": float(len(cluster_data) / len(df_clusters) * 100),
                "feature_statistics": feature_stats
            })

        return {
            "n_clusters": len(unique_clusters),
            "method": self.clustering_method,
            "cluster_profiles": cluster_profiles,
            "total_clustered_samples": int(len(df_clusters))
        }

    def get_cluster_interpretation(
        self,
        original_data: pd.DataFrame,
        interpretation_features: List[str] = ['price', 'year', 'mileage']
    ) -> Dict[str, Any]:
        """
        Generate human-readable cluster interpretations.

        Args:
            original_data: Original unscaled data
            interpretation_features: Key features for interpretation

        Returns:
            Dictionary with cluster descriptions
        """
        if self.cluster_labels is None:
            raise ValueError("No clustering has been performed yet")

        df_with_clusters = original_data.copy()
        df_with_clusters['cluster'] = self.cluster_labels

        interpretations = []
        unique_clusters = sorted([c for c in df_with_clusters['cluster'].unique() if c != -1])

        for cluster_id in unique_clusters:
            cluster_data = df_with_clusters[df_with_clusters['cluster'] == cluster_id]

            # Generate interpretation based on key features
            description_parts = []

            for feature in interpretation_features:
                if feature not in cluster_data.columns:
                    continue

                mean_val = cluster_data[feature].mean()
                overall_mean = df_with_clusters[df_with_clusters['cluster'] != -1][feature].mean()

                if feature == 'price':
                    if mean_val > overall_mean * 1.2:
                        description_parts.append("premium-priced")
                    elif mean_val < overall_mean * 0.8:
                        description_parts.append("budget-friendly")
                    else:
                        description_parts.append("mid-range priced")

                elif feature == 'year':
                    if mean_val > overall_mean + 2:
                        description_parts.append("newer")
                    elif mean_val < overall_mean - 2:
                        description_parts.append("older")

                elif feature == 'mileage':
                    if mean_val > overall_mean * 1.3:
                        description_parts.append("high-mileage")
                    elif mean_val < overall_mean * 0.7:
                        description_parts.append("low-mileage")

            interpretation = " ".join(description_parts) if description_parts else "standard"

            interpretations.append({
                "cluster_id": int(cluster_id),
                "interpretation": interpretation,
                "size": int(len(cluster_data)),
                "key_characteristics": {
                    feature: {
                        "mean": float(cluster_data[feature].mean()),
                        "vs_overall": f"{((cluster_data[feature].mean() / df_with_clusters[df_with_clusters['cluster'] != -1][feature].mean() - 1) * 100):.1f}%"
                    }
                    for feature in interpretation_features if feature in cluster_data.columns
                }
            })

        return {
            "interpretations": interpretations,
            "method": self.clustering_method
        }

    # ==========================================
    # SILHOUETTE ANALYSIS
    # ==========================================

    def silhouette_analysis(self) -> Dict[str, Any]:
        """
        Detailed silhouette analysis for current clustering.

        Returns:
            Dictionary with silhouette scores per cluster and overall
        """
        if self.cluster_labels is None:
            raise ValueError("No clustering has been performed yet")

        # Calculate silhouette scores
        silhouette_avg = silhouette_score(self.data, self.cluster_labels)
        sample_silhouette_values = silhouette_samples(self.data, self.cluster_labels)

        # Calculate silhouette score per cluster
        cluster_silhouette_scores = {}
        unique_clusters = sorted(set(self.cluster_labels))

        for cluster_id in unique_clusters:
            if cluster_id == -1:  # Skip noise for DBSCAN
                continue
            cluster_silhouette = sample_silhouette_values[self.cluster_labels == cluster_id]
            cluster_silhouette_scores[int(cluster_id)] = {
                "mean": float(cluster_silhouette.mean()),
                "min": float(cluster_silhouette.min()),
                "max": float(cluster_silhouette.max()),
                "std": float(cluster_silhouette.std())
            }

        return {
            "overall_silhouette_score": float(silhouette_avg),
            "cluster_silhouette_scores": cluster_silhouette_scores,
            "interpretation": self._interpret_silhouette(silhouette_avg)
        }

    def _interpret_silhouette(self, score: float) -> str:
        """Interpret silhouette score."""
        if score > 0.7:
            return "Strong cluster structure"
        elif score > 0.5:
            return "Reasonable cluster structure"
        elif score > 0.25:
            return "Weak cluster structure"
        else:
            return "No substantial cluster structure"

    # ==========================================
    # VISUALIZATION - 2D PROJECTION
    # ==========================================

    def get_2d_projection(
        self,
        method: str = 'pca',
        random_state: int = 42
    ) -> Dict[str, Any]:
        """
        Get 2D projection of clusters for visualization.

        Args:
            method: 'pca' or 'tsne'
            random_state: Random state for t-SNE

        Returns:
            Dictionary with 2D coordinates and cluster labels
        """
        if self.cluster_labels is None:
            raise ValueError("No clustering has been performed yet")

        if method == 'pca':
            reducer = PCA(n_components=2, random_state=random_state)
            coords_2d = reducer.fit_transform(self.data)
            explained_variance = reducer.explained_variance_ratio_.tolist()
        elif method == 'tsne':
            reducer = TSNE(n_components=2, random_state=random_state, perplexity=30)
            coords_2d = reducer.fit_transform(self.data)
            explained_variance = None
        else:
            raise ValueError(f"Unknown method: {method}. Use 'pca' or 'tsne'")

        # Prepare data for plotting - separate arrays for frontend compatibility
        x_coords = [float(x) for x, y in coords_2d]
        y_coords = [float(y) for x, y in coords_2d]
        labels = [int(label) for label in self.cluster_labels]

        return {
            "method": method,
            "x": x_coords,
            "y": y_coords,
            "labels": labels,
            "explained_variance": explained_variance,
            "n_clusters": len(set(self.cluster_labels)) - (1 if -1 in self.cluster_labels else 0)
        }

    # ==========================================
    # COMPARISON UTILITIES
    # ==========================================

    def compare_clustering_results(
        self,
        results_list: List[Dict[str, Any]]
    ) -> Dict[str, Any]:
        """
        Compare multiple clustering results.

        Args:
            results_list: List of clustering result dictionaries

        Returns:
            Comparison summary
        """
        comparison = []

        for result in results_list:
            comparison.append({
                "method": result.get("method"),
                "n_clusters": result.get("n_clusters"),
                "silhouette_score": result.get("metrics", {}).get("silhouette_score"),
                "calinski_harabasz_score": result.get("metrics", {}).get("calinski_harabasz_score"),
                "davies_bouldin_score": result.get("metrics", {}).get("davies_bouldin_score"),
                "cluster_sizes": result.get("cluster_sizes")
            })

        # Find best by silhouette score
        valid_results = [r for r in comparison if r["silhouette_score"] is not None]
        if valid_results:
            best_silhouette = max(valid_results, key=lambda x: x["silhouette_score"])
        else:
            best_silhouette = None

        return {
            "comparison": comparison,
            "best_by_silhouette": best_silhouette,
            "total_compared": len(comparison)
        }
