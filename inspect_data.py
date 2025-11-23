import os
import pandas as pd

data_dir = 'data'
files = [f for f in os.listdir(data_dir) if f.endswith('.xlsx')]

print(f"Found {len(files)} Excel files.")

for file in files:
    file_path = os.path.join(data_dir, file)
    print(f"\n{'='*20}")
    print(f"File: {file}")
    try:
        # Read first few rows to avoid loading massive files entirely if possible, 
        # though pandas often loads the whole sheet. 
        # using nrows to limit processing time if supported for excel, otherwise standard read.
        df = pd.read_excel(file_path, nrows=3)
        print(f"Columns: {list(df.columns)}")
        print(f"First row data: {df.iloc[0].to_dict() if not df.empty else 'Empty'}")
    except Exception as e:
        print(f"Error reading {file}: {e}")

