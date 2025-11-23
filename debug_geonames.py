import pandas as pd
import os

file_path = os.path.join('data', 'personal income, population, per capita personal income.xlsx')
df = pd.read_excel(file_path)
print("Total rows:", len(df))
durham = df[df['GeoName'].str.contains("Durham", case=False, na=False)]
print("Durham rows:")
print(durham[['GeoName', 'Description']].head())

print("\nUnique GeoNames sample:")
print(df['GeoName'].unique()[:10])

