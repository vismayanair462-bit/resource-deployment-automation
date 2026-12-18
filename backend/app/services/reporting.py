from datetime import date

# Allowing the application to automatically calculate the previous month
def get_reporting_month():
    today = date.today()

    first_day_current_month = today.replace(day=1)
    last_day_previous_month = (first_day_current_month - date.resolution)

    return last_day_previous_month.strftime("%B %Y")