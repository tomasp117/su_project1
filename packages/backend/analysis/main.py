from eda_analysis import CarDataEDA
from pathlib import Path

def main():
    """
    Main entry point
    Usage: python main.py
    """
    
    # Get absolute path relative to this file
    current_file = Path(__file__).resolve()
    backend_dir = current_file.parent.parent 
    csv_path = backend_dir / 'scraper' / 'sauto_complete_data.csv'
    
    print(f"Looking for CSV at: {csv_path}")
    
    # Create analyzer
    analyzer = CarDataEDA(str(csv_path))
    
    # Run analysis
    print("\n" + "="*60)
    print("📊 SUMMARY STATISTICS")
    print("="*60)
    print(analyzer.summary_statistics())
    
    print("\n" + "="*60)
    print("🔍 MISSING VALUES")
    print("="*60)
    print(analyzer.missing_values())
    
    print("\n" + "="*60)
    print("📈 GENERATING VISUALIZATIONS")
    print("="*60)
    for column in analyzer.df.columns:
        if analyzer.df[column].dtype in ['int64', 'float64'] and not analyzer.df[column].name == "listing_id":
            print(f"\n-- Distribution for {column} --")
            analyzer.plot_distribution(column=column)

    print("\n" + "="*60)
    print("🔥 CORRELATION MATRIX")
    print("="*60)
    try:
        print(analyzer.correlation_matrix())
    except ValueError as e:
        print(f"Error: {e}")

    print("\n✅ Analysis Complete!")


if __name__ == "__main__":
    main()