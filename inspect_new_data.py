import pandas as pd
import os

file_path = os.path.join('data', 'personal income, population, per capita personal income.xlsx')
df = pd.read_excel(file_path)
print("Unique Descriptions:", df['Description'].unique())
