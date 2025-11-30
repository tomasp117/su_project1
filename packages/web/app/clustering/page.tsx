import { ClusteringWizard } from "./components/ClusteringWizard";

export default function ClusteringPage() {
  return (
    <div className="container mx-auto p-6">
      <div className="mb-8">
        <h1 className="text-4xl font-bold mb-2">Clustering Analysis Workflow</h1>
        <p className="text-muted-foreground">
          Interactive clustering analysis of Sauto.cz car listings data
        </p>
      </div>
      <ClusteringWizard />
    </div>
  );
}
