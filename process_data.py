import pandas as pd
import json
import os
import numpy as np

# Configuration
DATA_DIR = 'data'
OUTPUT_FILE = 'processed_data.json'

# Strict Target Counties
TARGET_COUNTIES = ['Durham', 'Wake', 'Orange']

# Years Range
START_YEAR = 2001
END_YEAR = 2022

# Translation Map
COLUMN_MAPPING = {
    '年均温': 'Climate_Avg_Temp_F',
    '极端高温日数': 'Climate_Extreme_Heat_Days',
    '降水量': 'Climate_Precipitation_In',
    '干旱指数': 'Climate_Drought_Index_PDSI',
    '灾害事件次数': 'Climate_Disaster_Events',
    '森林覆盖率': 'Land_Forest_Pct',
    '城市用地': 'Land_Urban_Pct',
    '农业用地': 'Land_Agricultural_Pct',
    '城市绿地率': 'Land_Urban_Green_Pct',
    '人均能耗': 'Energy_Per_Capita_MMBtu',
    '人均电力': 'Energy_Per_Capita_Electricity_MWh',
    '天然气/人': 'Energy_Per_Capita_Gas_MMBtu',
    'CO₂ 排放': 'Energy_CO2_Emissions_Mt',
    'CO2 排放': 'Energy_CO2_Emissions_Mt', # Handle variant
    '可再生占比': 'Energy_Renewable_Pct'
}

def clean_val(x):
    if pd.isna(x): return None
    if isinstance(x, (int, float)): return x
    s = str(x).replace('−', '-').strip()
    try:
        return float(s)
    except:
        return None

def process_air_pollution():
    print("Processing Air Pollution...")
    path = os.path.join(DATA_DIR, 'airpollution.xlsx')
    if not os.path.exists(path):
        print("Warning: Air pollution file not found")
        return pd.DataFrame(), pd.DataFrame()

    df = pd.read_excel(path)
    df['Year'] = pd.to_datetime(df['Date']).dt.year
    
    # Global fallback
    yearly_mean = df.groupby('Year')['O3 AQI'].mean().reset_index()
    yearly_mean.rename(columns={'O3 AQI': 'O3_AQI_Global'}, inplace=True)
    
    df_target = df[df['County'].isin(TARGET_COUNTIES)].copy()
    
    agg_funcs = { 'O3 AQI': 'mean', 'CO AQI': 'mean', 'SO2 AQI': 'mean', 'NO2 AQI': 'mean' }
    available_cols = df_target.columns.tolist()
    valid_aggs = {k: v for k, v in agg_funcs.items() if k in available_cols}
    
    grouped = df_target.groupby(['County', 'Year']).agg(valid_aggs).reset_index()
    
    return grouped, yearly_mean

def process_personal_income():
    print("Processing Personal Income (using personal_income_2.xlsx)...")
    path = os.path.join(DATA_DIR, 'personal_income_2.xlsx')
    if not os.path.exists(path):
        # Try the new file if old one missing? But we saw it exists.
        print("Warning: personal_income_2.xlsx not found")
        return pd.DataFrame()

    df = pd.read_excel(path)
    data_list = []
    for county in TARGET_COUNTIES:
        county_str = f"{county}, NC"
        county_df = df[df['GeoName'].str.contains(county_str, na=False)]
        pc_income = county_df[county_df['Description'].str.contains('Per capita personal income', case=False, na=False)]
        
        if not pc_income.empty:
            # Columns are years as integers or strings
            for year in range(START_YEAR, END_YEAR + 1):
                val = None
                if year in pc_income.columns: val = pc_income.iloc[0][year]
                elif str(year) in pc_income.columns: val = pc_income.iloc[0][str(year)]
                
                if val is not None:
                    data_list.append({'County': county, 'Year': year, 'Income_Per_Capita': val})
                    
    return pd.DataFrame(data_list)

def process_population():
    print("Processing Population...")
    path = os.path.join(DATA_DIR, 'Population estimates for the United States, States, and counties, 2000-23.xlsx')
    if not os.path.exists(path):
        print("Warning: Population file not found")
        return pd.DataFrame()

    df = pd.read_excel(path)
    # Columns: Year, Durham, Wake, Orange
    df_melted = df.melt(id_vars=['Year'], value_vars=TARGET_COUNTIES, var_name='County', value_name='Population')
    return df_melted

def process_establishments():
    print("Processing Establishments...")
    path = os.path.join(DATA_DIR, 'establishments_extracted.xlsx')
    if not os.path.exists(path):
        print("Warning: Establishments file not found")
        return pd.DataFrame()

    df = pd.read_excel(path)
    df['Area'] = df['Area'].str.replace(' County', '')
    df = df[df['Area'].isin(TARGET_COUNTIES)]
    pivot = df.pivot_table(index=['Area', 'Year'], columns='Variable', values='Value').reset_index()
    pivot = pivot.rename(columns={'Area': 'County'})
    return pivot

def process_state_yearly(filename):
    safe_name = filename.encode('ascii', 'ignore').decode('ascii') or "StateFile"
    print(f"Processing {safe_name}...")
    path = os.path.join(DATA_DIR, filename)
    if not os.path.exists(path):
        print(f"Skipping {safe_name}: File not found")
        return pd.DataFrame()

    try:
        df = pd.read_excel(path)
        df.rename(columns={'年份': 'Year'}, inplace=True)
        
        new_cols = {}
        for col in df.columns:
            if col == 'Year': continue
            mapped = False
            for key, val in COLUMN_MAPPING.items():
                if key in col:
                    new_cols[col] = val
                    mapped = True
                    break
            if not mapped:
                # print(f"  Warning: Could not map column '{col}'")
                new_cols[col] = col 
        
        df.rename(columns=new_cols, inplace=True)
        return df
    except Exception as e:
        print(f"Skipping {safe_name}: {e}")
        return pd.DataFrame()

def main():
    # 1. Load
    df_air, df_air_global = process_air_pollution()
    df_income = process_personal_income()
    df_pop = process_population()
    df_est = process_establishments()
    
    # 2. Skeleton
    years = list(range(START_YEAR, END_YEAR + 1))
    skeleton = []
    for c in TARGET_COUNTIES:
        for y in years:
            skeleton.append({'County': c, 'Year': y})
    base_df = pd.DataFrame(skeleton)
    
    # 3. Merge
    if not df_income.empty: base_df = pd.merge(base_df, df_income, on=['County', 'Year'], how='left')
    if not df_air.empty: base_df = pd.merge(base_df, df_air, on=['County', 'Year'], how='left')
    if not df_pop.empty: base_df = pd.merge(base_df, df_pop, on=['County', 'Year'], how='left')
    if not df_est.empty: base_df = pd.merge(base_df, df_est, on=['County', 'Year'], how='left')
    
    if not df_air_global.empty:
        base_df = pd.merge(base_df, df_air_global, on='Year', how='left')
        if 'O3 AQI' in base_df.columns:
            base_df['O3 AQI'] = base_df['O3 AQI'].fillna(base_df['O3_AQI_Global'])
        else:
            base_df['O3 AQI'] = base_df['O3_AQI_Global']
        base_df.drop(columns=['O3_AQI_Global'], inplace=True)
    
    base_df = base_df.sort_values(['County', 'Year'])
    
    # 4. Interpolate
    numeric_cols = [c for c in base_df.columns if c not in ['County', 'Year'] and pd.api.types.is_numeric_dtype(base_df[c])]
    
    # First pass: Interpolate within county
    for col in numeric_cols:
        base_df[col] = base_df.groupby('County')[col].transform(
            lambda x: x.interpolate(method='linear', limit_direction='both').bfill().ffill()
        )
        
    # Second pass: Global fill for any remaining nulls
    remaining_nulls = base_df[numeric_cols].isnull().sum()
    if remaining_nulls.sum() > 0:
        print(f"Found {remaining_nulls.sum()} remaining nulls, executing global fill strategy...")
        for col in numeric_cols:
            if base_df[col].isnull().any():
                # Try filling with yearly mean across other counties
                yearly_means = base_df.groupby('Year')[col].transform('mean')
                base_df[col] = base_df[col].fillna(yearly_means)
                
                # If still null, fill with global mean
                if base_df[col].isnull().any():
                    base_df[col] = base_df[col].fillna(base_df[col].mean())
                    
                # If still null, fill with 0
                if base_df[col].isnull().any():
                    base_df[col] = base_df[col].fillna(0)

    # 5. State Data
    df_climate = process_state_yearly('气候逐年数据.xlsx')
    df_land = process_state_yearly('土地利用逐年.xlsx')
    df_energy = process_state_yearly('能源消耗与碳排放逐年.xlsx')
    
    state_df = pd.DataFrame({'Year': years})
    if not df_climate.empty: state_df = pd.merge(state_df, df_climate, on='Year', how='left')
    if not df_land.empty: state_df = pd.merge(state_df, df_land, on='Year', how='left')
    if not df_energy.empty: state_df = pd.merge(state_df, df_energy, on='Year', how='left')
    
    for col in state_df.columns:
        if col == 'Year': continue
        state_df[col] = state_df[col].apply(clean_val)
    
    state_numeric = [c for c in state_df.columns if c != 'Year']
    state_df[state_numeric] = state_df[state_numeric].interpolate(method='linear', limit_direction='both').bfill().ffill()
    
    # Robust State Fill
    if state_df[state_numeric].isnull().any().any():
        print("Found remaining nulls in State Data, filling with 0...")
        state_df[state_numeric] = state_df[state_numeric].fillna(0)

    # 6. Output
    output = { "county_data": {}, "state_data": [] }
    
    for county in TARGET_COUNTIES:
        county_slice = base_df[base_df['County'] == county].sort_values('Year')
        records = county_slice.to_dict(orient='records')
        clean_records = []
        for rec in records:
            new_rec = {}
            for k, v in rec.items():
                # Strictly no NaNs. If None, use 0? User said "Fill Nulls". 
                # JSON null is okay if frontend handles it, but user hates nulls.
                # Let's leave None if it's truly None (should be 0 from fill), but fillna(0) handles NaNs.
                # clean_val returns None for strings. But we filled numeric cols.
                if pd.isna(v): 
                    new_rec[k] = 0 # Force 0 for final safety
                else: 
                    new_rec[k] = v
            clean_records.append(new_rec)
        output["county_data"][county] = clean_records
        
    if not state_df.empty:
        state_records = state_df.sort_values('Year').to_dict(orient='records')
        clean_state = []
        for rec in state_records:
            new_rec = {}
            for k, v in rec.items():
                if pd.isna(v): new_rec[k] = 0
                else: new_rec[k] = v
            clean_state.append(new_rec)
        output["state_data"] = clean_state

    with open(OUTPUT_FILE, 'w', encoding='utf-8') as f:
        json.dump(output, f, ensure_ascii=False, indent=2)
    
    print(f"Done. Saved {OUTPUT_FILE}")

if __name__ == "__main__":
    main()
