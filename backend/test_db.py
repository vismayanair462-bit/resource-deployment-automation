
from sqlalchemy import text
from app.database import engine

try:
    with engine.connect() as connection:
        result = connection.execute(
            text("SELECT current_database(), version()")
        )

        print(result.fetchone())

    print("Database connection successful!")

except Exception as e:
    print("Database connection failed:")
    print(e)
