import pandas as pd
from datetime import datetime
from openpyxl import load_workbook

def generate_deployment_template(mapped_df,template_path,output_path, reporting_month):
    # Loading the excel template
    workbook = load_workbook(template_path)
    worksheet = workbook["Sheet1"]

    reporting_date = datetime.strptime(reporting_month,"%B %Y")
    lwd_header = reporting_date.strftime("LWD (only %B %y)")

    # Mapping the excel columns to the dataframe columns
    column_mapping = {
        "Client Emp. ID": "Employee Number",
        "Apexon EMP ID": "Apexon EMP ID",
        "Employee Name": "Employee Name",
        "State": "State",
        "City": "City",
        "Work location": "Work location",
        "Employment Status": "Employment Status",
        "Billing Start Date": "Billing Start Date",
        lwd_header: "Last Working Day"
    }
    # Updating the existing excel header
    worksheet.cell(row=1, column=9, value=lwd_header)

    # Populating the employee information into the template
    for row_number, (_, record) in enumerate(mapped_df.iterrows(),start=2):
        for column_number, (excel_column, dataframe_column) in enumerate(column_mapping.items(),start=1):
            value = record[dataframe_column]
            worksheet.cell(
                row = row_number,
                column= column_number,
                value= value
            )

    # Save the newly populated workbook
    worksheet._cells.pop((1048567, 4), None)
    print("Worksheet dimensions:", worksheet.calculate_dimension())
    print("Maximum row:", worksheet.max_row)
    print("Maximum column:", worksheet.max_column)
    workbook.save(output_path)