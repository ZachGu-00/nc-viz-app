import pandas as pd
import os

file_path = os.path.join('data', 'personal income, GDP, consumer spending, price indexes, and employment.xlsx')
try:
    df = pd.read_excel(file_path)
    print("File: personal income, GDP...")
    print("Rows:", len(df))
    print("Unique GeoName:", df['GeoName'].unique()[:10])
except Exception as e:
    print(e)

