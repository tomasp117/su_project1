# 🚗 Sauto.cz Car Data Analysis & ML Project

A complete machine learning and data analysis project for Czech car listings from Sauto.cz, featuring web scraping with Selenium, exploratory data analysis (EDA), and a REST API backend ready for a React/Next.js frontend.

## 🎯 Project Overview

This project demonstrates:

- **Web Scraping**: Automated data collection from Sauto.cz using Selenium
- **Data Enrichment**: Scraping both listing pages and detail pages for comprehensive data
- **EDA**: Exploratory data analysis with visualizations
- **Machine Learning Ready**: Data structured for classification and regression tasks
- **RESTful API**: FastAPI backend for serving data to frontend applications
- **Frontend Ready**: API designed for React/Next.js with shadcn/ui

## 🛠️ Tech Stack

### Backend & Scraping

- **Python 3.12+** - Core programming language
- **Selenium** - Browser automation for web scraping
- **pandas** - Data manipulation and analysis
- **NumPy** - Numerical computing
- **FastAPI** - Modern web framework for building APIs
- **Uvicorn** - ASGI server for FastAPI

### Data Analysis & ML

- **matplotlib** - Data visualization
- **seaborn** - Statistical data visualization
- **scikit-learn** - Machine learning library

### Frontend (Planned)

- **React/Next.js** - Frontend framework
- **shadcn/ui** - UI component library
- **Recharts** - Charts and graphs
- **Tanstack query** - Query fetching

### 1. Clone or Download the Project

```bash
# If using Git
git clone <REPO_NAME> TODO
cd sauto-ml-project

# Or just download and extract the ZIP file
```

### 2. Create Virtual Environment

Creating a virtual environment isolates your project dependencies from your system Python.

**Windows (PowerShell):**

```powershell
# Create virtual environment
python -m venv sauto

# Activate virtual environment
.\sauto\Scripts\Activate.ps1

# If you get execution policy error, run:
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

**Windows (Command Prompt):**

```cmd
# Create virtual environment
python -m venv sauto

# Activate virtual environment
sauto\Scripts\activate.bat
```

**macOS/Linux:**

```bash
# Create virtual environment
python3 -m venv sauto

# Activate virtual environment
source sauto/bin/activate
```

**Verify activation:**
You should see `(sauto)` at the beginning of your command prompt.

### 3. Install Dependencies

With the virtual environment activated:

```bash
pip install -r requirements.txt
```

This installs:

- `selenium` - Web scraping
- `webdriver-manager` - Automatic ChromeDriver management
- `pandas` - Data manipulation
- `numpy` - Numerical operations
- `matplotlib` - Plotting
- `seaborn` - Statistical visualizations
- `scikit-learn` - Machine learning
- `fastapi` - API framework
- `uvicorn` - API server

## 📊 Data Collection

### Detailed Scraper

Scrapes both listing pages AND detail pages for comprehensive data including equipment lists, body type, color, etc.

```bash
python selenium_manual_scraper.py
```

**What happens:**

1. Chrome browser opens automatically
2. Navigates to Sauto.cz
3. **YOU click "Souhlasím" (I agree)** when the consent popup appears
4. Script automatically scrapes listings
5. Visits each car's detail page for additional info
6. Saves to `sauto_complete_data.csv`
7. Browser closes

**First Run:**

```
How many pages to scrape? (1-10): 3
Scrape detail pages? (slower but more data) [y/n]: y
```

**Subsequent Runs:**

- Appends new data to the same CSV file
- Automatically skips duplicates
- Perfect for collecting data over multiple days

### Data Output

**File:** `sauto_complete_data.csv`

**Separator:** `;` (semicolon) - because Czech text often contains commas

**Columns:**

```
listing_id          - Unique car listing ID
title               - Car title (e.g., "Škoda Octavia 1.9 TDI")
url                 - Full URL to detail page
price               - Price in CZK (integer)
year                - Manufacturing year
mileage             - Mileage in km
fuel_type           - Fuel type (Benzín, Diesel, etc.)
transmission        - Transmission type (Manuální, Automatická)
seller              - Seller name
location            - Location (city/region)
body_type           - Body type (Sedan, Hatchback, SUV, etc.)
color               - Car color
engine_volume       - Engine volume in ccm
power               - Power in kW
gearbox             - Gearbox type
fuel_detail         - Detailed fuel type
additional_info     - Equipment list (comma-separated features)
scraped_at          - Timestamp when scraped
```

## 📚 Resources

- [Selenium Documentation](https://www.selenium.dev/documentation/)
- [pandas Documentation](https://pandas.pydata.org/docs/)
- [scikit-learn Documentation](https://scikit-learn.org/stable/)
- [FastAPI Documentation](https://fastapi.tiangolo.com/)
- [Next.js Documentation](https://nextjs.org/docs)
- [shadcn/ui Components](https://ui.shadcn.com/)
