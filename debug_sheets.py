import pandas as pd
import os

file_path = os.path.join('data', 'personal income, population, per capita personal income.xlsx')
xl = pd.ExcelFile(file_path)
print("Sheet names:", xl.sheet_names)

