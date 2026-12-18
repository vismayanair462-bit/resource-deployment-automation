import pandas as pd

# Normalizing the employee IDs in the file
def normalize_employee_id(value):
    if pd.isna(value):
        return None
    
    employee_id = str(value).strip()
    # Removing the unneccessary decimal suffixs
    if employee_id.endswith(".0"):
        employee_id = employee_id[:-2]

    return employee_id

# Retrieving Employee IDs through mapping
def map_employees(resource_df,deployment_df):
    resource_df = resource_df.copy()
    deployment_df = deployment_df.copy()

    # Remove empty rows from the deployment list
    deployment_df = deployment_df.dropna(subset=["Client Emp. ID"])

    # Normalizing Employee ID in both files
    resource_df["employee_key"] = (resource_df["Employee Number"].apply(normalize_employee_id))
    deployment_df["employee_key"] = (deployment_df["Client Emp. ID"].apply(normalize_employee_id))

    # Creating an employee ID lookup dictionary
    employee_lookup = deployment_df.set_index("employee_key")["Apexon EMP ID"].to_dict()

    # Retrieving the internal employee ID
    resource_df["Apexon EMP ID"] = (resource_df["employee_key"].map(employee_lookup))

    # Identify employees whose ID colud not be matched
    unmatched_employees = (resource_df.loc[resource_df["Apexon EMP ID"].isna(),["Employee Number", "Employee Name"]].drop_duplicates(subset=["Employee Number"]).to_dict("records"))

    resource_df.drop(columns=["employee_key"],inplace=True)

    return resource_df, unmatched_employees

# Implementing location mapping
LOCATION_MAPPING = {
    ("Bangalore", "Bangalore"): ("Karnataka", "Bangalore"),

    ("Bangalore", "EC 360 Business Park"): (
        "Karnataka", "Bangalore"
    ),

    ("Bangalore", "Electronic City"): (
        "Karnataka", "Bangalore"
    ),

    ("Coimbatore-SEZ", "Coimbatore-SEZ"): (
        "Tamil Nadu", "Coimbatore"
    ),

    ("HYD-SSKP", "HYD-SSKP"): (
        "Telangana", "Hyderabad"
    ),

    ("PUN-PBP", "PUN-PBP"): ("Pune", "Pune")
}

def map_location(resource_df):
    resource_df = resource_df.copy()

    def get_location(row):
        area = str(row["Personnel Area"]).strip()
        subarea = str(row["Personnel Subarea"]).strip()

        return LOCATION_MAPPING.get((area,subarea))

    locations  = resource_df.apply(get_location,axis=1)
    resource_df["State"] = locations.apply(lambda x:x[0] if x is not None else pd.NA)
    resource_df["City"] = locations.apply(lambda x:x[1] if x is not None else pd.NA)

    # Extraction work location directly location mode
    resource_df["Work location"] = resource_df["Location Mode"]

    # Collecting all the unmapped combinations
    unmapped_combinations = (resource_df.loc[resource_df["State"].isna(),["Personnel Area","Personnel Subarea"]].drop_duplicates().to_dict("records"))

    return resource_df, unmapped_combinations

# Combining results from the above functions
def map_resource_master(resource_df, deployment_df):
    # Mapping the internal employee ID
    resource_df, unmatched_ids = map_employees(resource_df,deployment_df)

    # Mapping state, city and work location
    resource_df, unmapped_locations = map_location(resource_df)

    return resource_df,unmatched_ids,unmapped_locations