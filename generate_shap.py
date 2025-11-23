import pandas as pd
import numpy as np
import json
import shap
from sklearn.ensemble import RandomForestRegressor
from sklearn.manifold import TSNE

# Configuration
INPUT_FILE = 'processed_data.json'
OUTPUT_FILE = 'nc-viz-app/public/shap_analysis.json'

# Updated Feature List (English)
FEATURES = [
    'Population',
    'Retail Establishments with Payroll',
    'Engineering/Accnting/Research/Mgmt Serv Establishments',
    'Establishments - Manufacturing (CBP-NAICS)',
    'Establishments - Information (CBP-NAICS)',
    'O3 AQI',
    
    # Climate
    'Climate_Extreme_Heat_Days',
    'Climate_Avg_Temp_F',
    'Climate_Precipitation_In',
    'Climate_Disaster_Events',
    'Climate_Drought_Index_PDSI',
    
    # Land
    'Land_Forest_Pct',
    'Land_Urban_Pct',
    'Land_Agricultural_Pct',
    'Land_Urban_Green_Pct',
    
    # Energy
    'Energy_Renewable_Pct',
    'Energy_Per_Capita_MMBtu',
    'Energy_Per_Capita_Electricity_MWh',
    'Energy_Per_Capita_Gas_MMBtu',
    'Energy_CO2_Emissions_Mt'
]

TARGET = 'Income_Per_Capita'

def main():
    print("Loading data...")
    try:
        with open(INPUT_FILE, 'r', encoding='utf-8') as f:
            raw_data = json.load(f)
    except FileNotFoundError:
        print(f"Error: {INPUT_FILE} not found. Run process_data.py first.")
        return

    # Flatten Data
    rows = []
    for county, records in raw_data['county_data'].items():
        for rec in records:
            state_rec = next((s for s in raw_data['state_data'] if s['Year'] == rec['Year']), {})
            combined = {**rec, **state_rec}
            combined['County'] = county
            rows.append(combined)
            
    df = pd.DataFrame(rows)
    
    # Validate Features
    valid_features = [f for f in FEATURES if f in df.columns]
    
    # Drop rows with NaN
    model_df = df[valid_features + [TARGET, 'Year', 'County']].dropna()
    
    print(f"Training model on {len(model_df)} samples with {len(valid_features)} features...")
    
    X = model_df[valid_features]
    y = model_df[TARGET]
    
    # Train Random Forest
    model = RandomForestRegressor(n_estimators=200, random_state=42)
    model.fit(X, y)
    
    print("Calculating SHAP values & Interactions...")
    explainer = shap.TreeExplainer(model)
    shap_values = explainer.shap_values(X)
    # Interaction Values: (N, M, M) - Can be slow for large M, but here M=20, N=66, it's instant.
    shap_interactions = explainer.shap_interaction_values(X)
    
    # 1. Embedding (Explanation Space Trajectory)
    # Use TSNE to reduce SHAP values (N, M) to (N, 3) and (N, 2)
    print("Calculating Embedding Trajectories (t-SNE)...")
    tsne_3d = TSNE(n_components=3, random_state=42, perplexity=10, n_iter=1000)
    embedding_3d = tsne_3d.fit_transform(shap_values)
    
    tsne_2d = TSNE(n_components=2, random_state=42, perplexity=10, n_iter=1000)
    embedding_2d = tsne_2d.fit_transform(shap_values)
    
    # 2. Global Importance
    feature_importance = pd.DataFrame({
        'feature': valid_features,
        'importance': np.abs(shap_values).mean(axis=0)
    }).sort_values('importance', ascending=False)
    
    global_importance_json = []
    for _, row in feature_importance.iterrows():
        global_importance_json.append({
            'feature': row['feature'],
            'importance': float(row['importance'])
        })
    
    # 3. Structure Output
    # We need to store Interaction Values efficiently. 
    # Full matrix is too big? 66*20*20 * 8 bytes ~ 200KB. It's fine.
    # But JSON might be large. Let's only store interactions for the TOP features?
    # No, let's store all for full interactivity.
    
    # Helper to flatten interactions for a specific row if needed? 
    # Or just store the full 3D array? 
    # JSON array of arrays of arrays.
    
    instance_data = []
    base_val = explainer.expected_value
    if isinstance(base_val, np.ndarray):
        base_val = base_val[0]
    preds = model.predict(X)
    
    for i, row in enumerate(model_df.to_dict(orient='records')):
        # Simplify interactions for this row to a dictionary map if possible?
        # Actually, frontend needs to query: Give me interaction of Feature A and Feature B for all points.
        # So storing by-row is fine.
        
        record = {
            'Year': int(row['Year']),
            'County': row['County'],
            'base_value': float(base_val),
            'prediction': float(preds[i]),
            'target': float(y.iloc[i]),
            'embedding': {
                'x': float(embedding_2d[i][0]),
                'y': float(embedding_2d[i][1]),
                'x3': float(embedding_3d[i][0]),
                'y3': float(embedding_3d[i][1]),
                'z3': float(embedding_3d[i][2]),
            },
            'values': {},
            'data': {},
            # We won't store full interaction matrix per row here to save space if not needed per row.
            # But we need it for dependence plots. 
            # Optimization: Dependence plot needs [Feature A Val, SHAP Main A, Feature B Val] across ALL points.
            # Interaction value is Main + Interaction?
            # shap_interaction_values[i][j][j] is the main effect of feature j.
            # shap_interaction_values[i][j][k] is the interaction effect.
            # Let's store interactions as a flat list or just indices?
            # Let's store specific pairwise interactions?
            # Storing full matrix in "interactions" key.
            'interactions': shap_interactions[i].tolist()
        }
        
        for j, feature in enumerate(valid_features):
            record['values'][feature] = float(shap_values[i][j]) 
            record['data'][feature] = float(X.iloc[i, j])       
            
        instance_data.append(record)
        
    output = {
        "global_importance": global_importance_json,
        "instances": instance_data,
        "features": valid_features,
        "model_score": model.score(X, y)
    }
    
    with open(OUTPUT_FILE, 'w', encoding='utf-8') as f:
        json.dump(output, f, ensure_ascii=False, indent=2)
        
    print(f"SHAP analysis saved to {OUTPUT_FILE}")
    print(f"Model R2 Score: {model.score(X, y):.4f}")

if __name__ == "__main__":
    main()
