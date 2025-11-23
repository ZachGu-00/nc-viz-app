import requests
import json
import os

url = "https://raw.githubusercontent.com/plotly/datasets/master/geojson-counties-fips.json"
print(f"Downloading GeoJSON from {url}...")

try:
    r = requests.get(url)
    r.raise_for_status()
    data = r.json()
    
    # Filter for NC (FIPS 37)
    # IDs are usually 5 digits. NC is 37xxx.
    nc_features = [f for f in data['features'] if f['id'].startswith('37')]
    
    nc_geojson = {
        "type": "FeatureCollection",
        "features": nc_features
    }
    
    print(f"Found {len(nc_features)} counties in NC.")
    
    # Save to public folder
    output_path = 'nc-viz-app/public/nc-counties.json'
    os.makedirs(os.path.dirname(output_path), exist_ok=True)
    
    with open(output_path, 'w', encoding='utf-8') as f:
        json.dump(nc_geojson, f)
    print(f"Saved to {output_path}")
    
except Exception as e:
    print(f"Error downloading/processing GeoJSON: {e}")
