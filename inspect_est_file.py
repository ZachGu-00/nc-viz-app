import pandas as pd
import os

file_path = os.path.join('data', 'establishments_extracted.xlsx')
try:
    df = pd.read_excel(file_path)
    print("File: establishments...")
    print("Columns:", df.columns.tolist())
    print("Unique Areas:", df['Area'].unique())
except Exception as e:
    print(e)

