
import pandas as pd

from app.services.mapping import map_resource_master
from app.services.filtering import filter_resource_master
from app.services.excel_generator import generate_deployment_template
from app.services.reporting import get_reporting_month


# Read Resource Master
resource_df = pd.read_excel(
    "data/ResourceMaster.xlsx",
    sheet_name="Resource Master"
)

# Read Deployment List lookup sheet
deployment_df = pd.read_excel(
    "data/DeploymentTemplate.xlsx",
    sheet_name="Sheet1"
)

# Calculate the reporting month dynamically
reporting_month = get_reporting_month()
print("Reporting Month: ",reporting_month)

# Convert into the correct filter format
reporting_period = pd.Period(reporting_month,freq='M')

# Applying the filter
filtered_df = filter_resource_master(resource_df,reporting_month=str(reporting_period))

# Apply mapping
mapped_df, unmatched_ids, unmapped_locations = (
    map_resource_master(filtered_df, deployment_df)
)

print("Final records:", len(mapped_df))

print("Unmatched employee IDs:", unmatched_ids)

print("Unmapped locations:", unmapped_locations)

print(
    mapped_df[
        [
            "Employee Number",
            "Employee Name",
            "Apexon EMP ID",
            "State",
            "City",
            "Work location"
        ]
    ].head(10)
)

# Testing the excel generator
generate_deployment_template(
    mapped_df,
    "C:\\Users\\ICG312\\resource-deployment-automation\\backend\\data\\DeploymentTemplate.xlsx",
    "Deployment_List_Output.xlsx",
    reporting_month
)

print("Excel file generated successfully!")
