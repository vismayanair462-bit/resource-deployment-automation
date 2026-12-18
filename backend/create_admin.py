
from getpass import getpass
from app.database import SessionLocal
from app.models import User
from app.security import hash_password


def create_admin():
    db = SessionLocal()
    try:
        # Prevent creating another initial admin
        existing_admin = db.query(User).filter(
            User.role == "admin"
        ).first()
        if existing_admin:
            print("An Admin account already exists.")
            return

        name = input("Enter Admin name: ").strip()
        email = input("Enter Admin email: ").strip().lower()
        password = getpass("Enter Admin password: ")
        confirm_password = getpass("Confirm Admin password: ")

        if not name or not email:
            print("Name and email are required.")
            return

        if password != confirm_password:
            print("Passwords do not match.")
            return

        if len(password) < 12:
            print("Password must contain at least 12 characters.")
            return

        existing_user = db.query(User).filter(
            User.email == email
        ).first()

        if existing_user:
            print("This email is already registered.")
            return

        admin = User(
            name=name,
            email=email,
            password_hash=hash_password(password),
            role="admin",
            is_active=True
        )

        db.add(admin)
        db.commit()

        print("\nAdmin account created successfully!")

    except Exception as e:
        db.rollback()
        print(f"Unable to create Admin: {e}")

    finally:
        db.close()


if __name__ == "__main__":
    create_admin()
