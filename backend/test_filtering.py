
import pandas as pd

from app.services.filtering import filter_resource_master

data = {
    "Employee Name": [
        "Employee A",
        "Employee B",
        "Employee C",
        "Employee D",
        "Employee E",
        "Employee F"
    ],
    "Employment Status": [
        "Active",
        "In Active",
        "In Active",
        "In Active",
        "Active",
        "Active"
    ],
    "Last Working Day": [
        None,
        "2026-12-15",
        "2026-11-20",
        None,
        None,
        None
    ],
    "Project Skillset": [
        "Python",
        "Java",
        "Python",
        "SQL",
        "IT Labelling Services",
        "Python"
    ]
}

df = pd.DataFrame(data)

result = filter_resource_master(
    df,
    reporting_month="2026-12"
)

print(result)
