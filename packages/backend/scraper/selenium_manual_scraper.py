"""
Enhanced Selenium scraper for Sauto.cz
- Appends to existing CSV
- Scrapes detail pages for additional info
- Avoids duplicates
"""

from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.support.ui import WebDriverWait
from selenium.webdriver.support import expected_conditions as EC
from selenium.webdriver.chrome.options import Options
from selenium.common.exceptions import TimeoutException, NoSuchElementException
import pandas as pd
import time
from datetime import datetime
import re
from pathlib import Path


class SautoDetailedScraper:
    def __init__(self, csv_filename='sauto_complete_data.csv'):
        """
        Initialize scraper
        
        Args:
            csv_filename: Name of CSV file to append to
        """
        self.csv_filename = csv_filename
        self.existing_ids = self.load_existing_ids()
        self.setup_driver()
        
    def load_existing_ids(self):
        """Load existing listing IDs to avoid duplicates"""
        if Path(self.csv_filename).exists():
            df = pd.read_csv(self.csv_filename, sep=';')
            existing_ids = set(df['listing_id'].astype(str).values)
            print(f"Loaded {len(existing_ids)} existing listings from {self.csv_filename}")
            return existing_ids
        else:
            print(f"No existing file found. Will create new: {self.csv_filename}")
            return set()
        
    def setup_driver(self):
        """Setup Chrome driver"""
        chrome_options = Options()
        chrome_options.add_argument('--user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36')
        chrome_options.add_argument('--lang=cs-CZ')
        
        self.driver = webdriver.Chrome(options=chrome_options)
        self.wait = WebDriverWait(self.driver, 10)
        
    def wait_for_manual_consent(self):
        """Wait for user to click consent"""
        print("\n" + "="*70)
        print("WAITING FOR YOU TO HANDLE CONSENT")
        print("="*70)
        print("\nSteps:")
        print("1. Browser window will open")
        print("2. Click 'Souhlasím' button when it appears")
        print("3. Script will continue automatically")
        print("="*70)
        
        self.driver.get("https://www.sauto.cz/inzerce/osobni")
        
        try:
            self.wait.until(
                EC.presence_of_element_located((By.CSS_SELECTOR, 'li.c-item'))
            )
            print("\n✓ Consent handled! Starting scraping...\n")
            time.sleep(0.5)
            return True
        except:
            print("\n✗ Could not find listings")
            return False
    
    def scrape_listing_page(self, page_num=1):
        """Scrape listing page and return URLs"""
        if page_num > 1:
            url = f"https://www.sauto.cz/inzerce/osobni?strana={page_num}"
            self.driver.get(url)
            time.sleep(1)
        
        car_elements = self.driver.find_elements(By.CSS_SELECTOR, 'li.c-item.c-item--hor')
        print(f"\nPage {page_num}: Found {len(car_elements)} listings")
        
        listings = []
        
        for i, car in enumerate(car_elements, 1):
            try:
                # Get listing ID
                classes = car.get_attribute('class')
                id_match = re.search(r'c-item-(\d+)', classes)
                listing_id = id_match.group(1) if id_match else None
                
                # Skip if already scraped
                if listing_id in self.existing_ids:
                    print(f"  ⊗ {i}/{len(car_elements)}: Already scraped (ID: {listing_id})")
                    continue
                
                # Get basic info
                listing = self.parse_listing_card(car, listing_id)
                
                if listing and listing.get('url'):
                    print(f"  → {i}/{len(car_elements)}: {listing['title'][:50]}")
                    listings.append(listing)
                
            except Exception as e:
                print(f"  ✗ Error parsing listing {i}: {e}")
                continue
        
        return listings
    
    def parse_listing_card(self, car, listing_id):
        """Parse basic info from listing card"""
        try:
            # Title
            title_elem = car.find_element(By.CSS_SELECTOR, 'span.c-item__name')
            title = title_elem.text.strip()
        except:
            title = None
        
        # URL
        try:
            link_elem = car.find_element(By.CSS_SELECTOR, 'a.c-item__link')
            url = link_elem.get_attribute('href')
        except:
            url = None
        
        # Price
        try:
            price_elem = car.find_element(By.CSS_SELECTOR, 'div.c-item__price')
            price_text = price_elem.text.strip()
            price = int(re.sub(r'[^\d]', '', price_text))
        except:
            price = None
        
        # Info (year, mileage, etc)
        try:
            info_elem = car.find_element(By.CSS_SELECTOR, 'div.c-item__info')
            info_text = info_elem.text.strip()
            year, mileage, fuel_type, transmission = self.parse_info_string(info_text)
        except:
            year = mileage = fuel_type = transmission = None
        
        # Seller
        try:
            seller_elem = car.find_element(By.CSS_SELECTOR, 'div.c-item__seller')
            seller = seller_elem.text.strip()
        except:
            seller = None
        
        # Location
        try:
            location_elem = car.find_element(By.CSS_SELECTOR, 'div.c-item__locality')
            location = location_elem.text.strip()
        except:
            location = None
        
        return {
            'listing_id': listing_id,
            'title': title,
            'url': url,
            'price': price,
            'year': year,
            'mileage': mileage,
            'fuel_type': fuel_type,
            'transmission': transmission,
            'seller': seller,
            'location': location,
        }
    
    def scrape_detail_page(self, listing):
        """Scrape additional info from detail page"""
        print(f"    → Fetching details: {listing['url']}")
        
        try:
            self.driver.get(listing['url'])
            time.sleep(0.5)  # Polite delay
            
            # Get car properties (karoserie, barva, objem, výkon)
            properties = self.scrape_car_properties()
            listing.update(properties)
            
            # Get equipment list (additional_info)
            equipment = self.scrape_equipment()
            listing['additional_info'] = equipment
            
            print(f"    ✓ Details scraped")
            
        except Exception as e:
            print(f"    ✗ Error scraping details: {e}")
        
        return listing
    
    def scrape_car_properties(self):
        """Scrape car properties tiles"""
        properties = {}
        
        try:
            tiles = self.driver.find_elements(By.CSS_SELECTOR, 'li.c-car-properties__tile')
            
            for tile in tiles:
                try:
                    label = tile.find_element(By.CSS_SELECTOR, '.c-car-properties__tile-label').text.strip()
                    value = tile.find_element(By.CSS_SELECTOR, '.c-car-properties__tile-value').text.strip()
                    
                    # Map Czech labels to English column names
                    label_map = {
                        'Karoserie': 'body_type',
                        'Palivo': 'fuel_detail',
                        'Objem': 'engine_volume',
                        'Převodovka': 'gearbox',
                        'Výkon': 'power',
                        'Barva': 'color',
                    }
                    
                    if label in label_map:
                        properties[label_map[label]] = value
                
                except:
                    continue
                    
        except:
            pass
        
        return properties
    
    def scrape_equipment(self):
        """Scrape equipment/features list"""
        equipment_list = []
        
        try:
            # Find equipment rows
            rows = self.driver.find_elements(By.CSS_SELECTOR, '.c-car-details-section__equipment-row')
            
            for row in rows:
                try:
                    # Get the equipment text
                    value_elem = row.find_element(By.CSS_SELECTOR, '.c-car-details-section__equipment-value')
                    equipment_text = value_elem.text.strip()
                    
                    if equipment_text:
                        equipment_list.append(equipment_text)
                
                except:
                    continue
        
        except:
            pass
        
        # Join all equipment with comma
        return ', '.join(equipment_list) if equipment_list else None
    
    def parse_info_string(self, info_text):
        """Parse info string from listing card"""
        parts = [p.strip() for p in info_text.split(',')]
        
        year = None
        mileage = None
        fuel_type = None
        transmission = None
        
        for part in parts:
            # Year
            year_match = re.search(r'\b(19\d{2}|20\d{2})\b', part)
            if year_match:
                year = int(year_match.group(1))
                continue
            
            # Mileage
            if 'km' in part.lower():
                mileage_match = re.search(r'([\d\s]+)\s*km', part, re.IGNORECASE)
                if mileage_match:
                    mileage_str = mileage_match.group(1).replace(' ', '').replace('\xa0', '')
                    try:
                        mileage = int(mileage_str)
                    except:
                        pass
                continue
            
            # Fuel
            fuel_types = ['benzín', 'diesel', 'lpg', 'cng', 'elektro', 'hybrid']
            if any(fuel in part.lower() for fuel in fuel_types):
                fuel_type = part
                continue
            
            # Transmission
            trans_types = ['manuální', 'automatická', 'poloautomatická']
            if any(trans in part.lower() for trans in trans_types):
                transmission = part
                continue
        
        return year, mileage, fuel_type, transmission
    
    def scrape_multiple_pages(self, num_pages=3, scrape_details=True):
        """Scrape multiple pages"""
        # Handle consent on first page
        if not self.wait_for_manual_consent():
            return []
        
        all_listings = []
        new_count = 0
        
        for page in range(1, num_pages + 1):
            print(f"\n{'='*70}")
            print(f"SCRAPING PAGE {page}/{num_pages}")
            print(f"{'='*70}")
            
            # Get listings from page
            listings = self.scrape_listing_page(page)
            
            # Scrape detail pages if requested
            if scrape_details:
                for i, listing in enumerate(listings, 1):
                    print(f"  Detail {i}/{len(listings)}:")
                    listing = self.scrape_detail_page(listing)
                    listing['scraped_at'] = datetime.now().isoformat()
                    all_listings.append(listing)
                    new_count += 1
                    time.sleep(0.5)  # Polite delay between detail pages
            else:
                for listing in listings:
                    listing['scraped_at'] = datetime.now().isoformat()
                    all_listings.append(listing)
                    new_count += 1
            
            # Delay between pages
            if page < num_pages:
                time.sleep(1)
        
        return all_listings
    
    def save_to_csv(self, listings):
        """Append listings to CSV"""
        if not listings:
            print("\n✗ No new listings to save")
            return
        
        df_new = pd.DataFrame(listings)
        
        # Check if file exists
        if Path(self.csv_filename).exists():
            # Append to existing
            df_existing = pd.read_csv(self.csv_filename, sep=';')
            df_combined = pd.concat([df_existing, df_new], ignore_index=True)
            print(f"\n✓ Appending {len(df_new)} new listings")
            print(f"  Previous: {len(df_existing)} listings")
            print(f"  New total: {len(df_combined)} listings")
        else:
            # Create new file
            df_combined = df_new
            print(f"\n✓ Creating new file with {len(df_new)} listings")
        
        # Save with semicolon separator
        df_combined.to_csv(self.csv_filename, sep=';', index=False, encoding='utf-8')
        print(f"✓ Saved to: {self.csv_filename}")
        
        # Show sample
        print(f"\n{'='*70}")
        print("SAMPLE OF NEW DATA:")
        print(f"{'='*70}")
        print(df_new[['title', 'price', 'body_type', 'color']].head(3).to_string())
        
    def close(self):
        """Close browser"""
        print("\nClosing browser...")
        time.sleep(1)
        self.driver.quit()


def main():
    """Main function"""
    print("\n" + "="*70)
    print("SAUTO.CZ DETAILED SCRAPER")
    print("="*70)
    print("\nFeatures:")
    print("✓ Appends to existing CSV (no duplicates)")
    print("✓ Scrapes detail pages for extra info")
    print("✓ Gets equipment lists")
    print("✓ Gets car properties (karoserie, barva, etc.)")
    print("="*70)
    
    input("\nPress ENTER to start...")
    
    # Initialize scraper
    scraper = SautoDetailedScraper(csv_filename='sauto_complete_data.csv')
    
    try:
        # Ask for pages
        try:
            num_pages = int(input("\nHow many pages to scrape? (1-20): "))
            num_pages = max(1, min(num_pages, 20))
        except:
            num_pages = 3
        
        # Ask about details
        scrape_details = input("\nScrape detail pages? (slower but more data) [y/n]: ").lower() == 'y'
        
        print(f"\n{'='*70}")
        print(f"Configuration:")
        print(f"  Pages: {num_pages}")
        print(f"  Details: {'Yes' if scrape_details else 'No'}")
        print(f"  Output: sauto_complete_data.csv")
        print(f"{'='*70}")
        
        # Scrape
        listings = scraper.scrape_multiple_pages(
            num_pages=num_pages,
            scrape_details=scrape_details
        )
        
        if listings:
            # Save
            scraper.save_to_csv(listings)
            
            print(f"\n{'='*70}")
            print("✓ SCRAPING COMPLETE!")
            print(f"{'='*70}")
            print(f"New listings scraped: {len(listings)}")
            print(f"Saved to: sauto_complete_data.csv")
        else:
            print("\n✗ No new data scraped (all listings already exist)")
    
    except KeyboardInterrupt:
        print("\n\nStopped by user")
    except Exception as e:
        print(f"\n✗ Error: {e}")
        import traceback
        traceback.print_exc()
    finally:
        scraper.close()


if __name__ == "__main__":
    main()