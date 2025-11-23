import pandas as pd
import os

file_path = os.path.join('data', 'personal_income_2.xlsx')
try:
    df = pd.read_excel(file_path)
    print("File: personal_income_2.xlsx")
    print("Columns:", df.columns.tolist())
    print("Durham rows:", len(df[df['GeoName'].str.contains('Durham', na=False)]))
except Exception as e:
    print(e)

