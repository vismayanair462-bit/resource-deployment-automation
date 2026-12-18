import pandas as pd

# Excluding rows in the files that belong to the skillset IT Labelling
def exclude_it_labelling(df):
    # Checking every cell in the file for IT Labelling
    it_labelling = (
        df.astype("string").apply(lambda column: column.str.contains("IT Labelling",case=False,na=False)).any(axis=1)
    )

    # Keep only rows without the IT Labelling
    filtered_df = df.loc[~it_labelling].copy()

    return filtered_df

# Implementing logic to check employment status and last working days of employees in the file
def filter_employment_status(df,reporting_month):
    # Normalizing the Employment Status column in the file
    status = df["Employment Status"].astype("string").str.strip().str.lower()

    # Identifying the active employees in the file
    active_employees = status == "active"

    # Converting the last working day into the datetime format
    lwd = pd.to_datetime(df["Last Working Day"], errors='coerce')

    # Converting the reporting month into a period
    reporting_period = pd.Period(reporting_month,freq='M')

    # Identify the Inactive employees whose last working day fall within the reporting month
    lwd_report = lwd.dt.to_period("M") == reporting_period

    # Keeping all the eligible employees in the report
    final_report = active_employees | lwd_report

    return df.loc[final_report].copy()

# Combing the results of above two functions together
def filter_resource_master(df,reporting_month):

    # Excluding all the row with IT Labelling from the file
    df = exclude_it_labelling(df)

    # Applying employment status rules into the files
    df = filter_employment_status(df,reporting_month)

    return df