import pandas as pd
import os

file_path = os.path.join('data', 'Population estimates for the United States, States, and counties, 2000-23.xlsx')
try:
    df = pd.read_excel(file_path)
    print("File: Population...")
    print("Columns:", df.columns.tolist())
    print("Rows:", len(df))
except Exception as e:
    print(e)

