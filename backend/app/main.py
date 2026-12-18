from fastapi import FastAPI, UploadFile, File, HTTPException, BackgroundTasks, Depends
from fastapi.middleware.cors import CORSMiddleware
import pandas as pd
import json
from io import BytesIO
from fastapi.responses import FileResponse, RedirectResponse
from pathlib import Path
import tempfile
import os
import uuid
from pydantic import BaseModel, EmailStr
from typing import Dict
from fastapi import status
from app.services.filtering import filter_resource_master
from app.services.mapping import (map_resource_master, normalize_employee_id)
from app.services.reporting import get_reporting_month
from app.services.excel_generator import generate_deployment_template
from app.services.gmail_service import check_gmail_connection
from app.services.gmail_service import (
    generate_authorization_url,
    exchange_authorization_code
)
from app.services.gmail_service import (
    generate_authorization_url,
    exchange_authorization_code,
    check_gmail_connection,
    send_email
)
from sqlalchemy.orm import Session
from app.database import get_db
from app.models import (ProcessingHistory, EmailLog, EmployeeMapping, EmailConfiguration, ApplicationPreferences, User)
from app.security import verify_password, create_access_token
from app.auth import get_current_user, require_roles
from app.security import hash_password

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=[
        "X-Reporting-Month",
        "X-Original-Records",
        "X-Filtered-Records",
        "X-Final-Records",
        "X-Active-Records",
        "X-Inactive-Records",
        "X-Generated-File-Id",
    ]
)

# Defining the projects root directory
BASE_DIR = Path(__file__).resolve().parent.parent

# Defining the path to the template file
TEMPLATE_PATH = BASE_DIR / "data" / "DeploymentTemplate.xlsx"
# Temporary storage for generated deployment files
GENERATED_FILES: Dict[str, dict] = {}

class EmailRequest(BaseModel):
    to: EmailStr
    cc: str | None = None
    subject: str
    body: str
    file_id: str

class EmployeeMappingRequest(BaseModel):
    employee_number: str
    employee_name: str
    apexon_emp_id: str

class EmployeeMappingImportItem(BaseModel):
    employee_number: str
    employee_name: str
    apexon_emp_id: str


class EmployeeMappingImportRequest(BaseModel):
    new_mappings: list[EmployeeMappingImportItem] = []
    approved_conflicts: list[EmployeeMappingImportItem] = []

class EmailConfigurationRequest(BaseModel):
    default_to: str | None = None
    default_cc: str | None = None
    default_subject: str | None = None
    default_body: str | None = None

class ApplicationPreferencesRequest(BaseModel):
    date_format: str = "DD-MM-YYYY"
    records_per_page: int = 10
    confirm_before_delete: str = "true"

class LoginRequest(BaseModel):
    email: EmailStr
    password: str

class UserCreate(BaseModel):
    name: str
    email: EmailStr
    password: str
    role: str

class UserUpdate(BaseModel):
    name: str
    email: EmailStr
    role: str
    is_active: bool

@app.post("/login")
def login(request: LoginRequest, db: Session = Depends(get_db)):
    # Find the user by email
    user = db.query(User).filter(
        User.email == request.email
    ).first()
    # Reject invalid credentials
    if not user or not verify_password(
        request.password,
        user.password_hash
    ):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid email or password."
        )

    # Reject inactive accounts
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your account is inactive. Contact the administrator."
        )
    # Generate JWT
    access_token = create_access_token(user.id)
    return {
        "access_token": access_token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role
        }
    }


@app.post("/users", status_code=status.HTTP_201_CREATED)
def create_user(
    request: UserCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin"))
):
    # Validate the role
    allowed_roles = ["admin", "operator", "viewer"]
    if request.role not in allowed_roles:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid role. Choose admin, operator, or viewer."
        )

    # Validate password length
    if len(request.password) < 12:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must contain at least 12 characters."
        )
    # Check whether email already exists
    existing_user = db.query(User).filter(
        User.email == request.email
    ).first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="A user with this email already exists."
        )

    # Hash the password before storing it
    new_user = User(
        name=request.name.strip(),
        email=request.email,
        password_hash=hash_password(request.password),
        role=request.role,
        is_active=True
    )
    db.add(new_user)
    db.commit()
    db.refresh(new_user)
    return {
        "message": "User created successfully.",
        "user": {
            "id": new_user.id,
            "name": new_user.name,
            "email": new_user.email,
            "role": new_user.role,
            "is_active": new_user.is_active
        }
    }


@app.get("/users")
def get_users(
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin"))
):
    users = db.query(User).order_by(User.id.asc()).all()
    return [
        {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role,
            "is_active": user.is_active,
            "created_at": user.created_at
        }
        for user in users
    ]


@app.put("/users/{user_id}")
def update_user(
    user_id: int,
    request: UserUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin"))
):
    user = db.query(User).filter(User.id == user_id).first()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found."
        )

    allowed_roles = ["admin", "operator", "viewer"]
    if request.role not in allowed_roles:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid role."
        )
    # Prevent changing another user's email to an existing email
    existing_email = db.query(User).filter(
        User.email == request.email,
        User.id != user_id
    ).first()
    if existing_email:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="This email is already registered."
        )
    # Prevent the logged-in Admin from deactivating themselves
    if user.id == current_user.id and not request.is_active:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot deactivate your own account."
        )
    # Prevent an Admin from demoting themselves
    if user.id == current_user.id and request.role != "admin":
        raise HTTPException(
            status_code=400,
            detail="You cannot change your own Admin role."
        )

    # Prevent removing the last active Admin
    if user.role == "admin" and user.is_active:
        if request.role != "admin" or not request.is_active:
            active_admin_count = db.query(User).filter(
                User.role == "admin",
                User.is_active == True
            ).count()

            if active_admin_count <= 1:
                raise HTTPException(
                    status_code=400,
                    detail="Cannot deactivate or demote the last active Admin."
                )
    # Update user details
    user.name = request.name.strip()
    user.email = request.email
    user.role = request.role
    user.is_active = request.is_active

    db.commit()
    db.refresh(user)
    return {
        "message": "User updated successfully.",
        "user": {
            "id": user.id,
            "name": user.name,
            "email": user.email,
            "role": user.role,
            "is_active": user.is_active
        }
    }


@app.delete("/users/{user_id}")
def delete_user(
    user_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(require_roles("admin"))
):
    # Find the user
    user = db.query(User).filter(User.id == user_id).first()

    if not user:
        raise HTTPException(
            status_code=404,
            detail="User not found."
        )

    # Prevent Admin from deactivating their own account
    if user.id == current_user.id:
        raise HTTPException(
            status_code=400,
            detail="You cannot deactivate your own account."
        )

    # Protect the last active Admin
    if user.role == "admin" and user.is_active:
        active_admin_count = db.query(User).filter(
            User.role == "admin",
            User.is_active == True
        ).count()

        if active_admin_count <= 1:
            raise HTTPException(
                status_code=400,
                detail="Cannot deactivate the last active Admin."
            )

    # Soft delete: deactivate instead of permanently deleting
    if not user.is_active:
        raise HTTPException(
            status_code=400,
            detail="This user is already inactive."
        )

    try:
        user.is_active = False
        db.commit()
        db.refresh(user)

        return {
            "message": "User deactivated successfully.",
            "user": {
                "id": user.id,
                "name": user.name,
                "email": user.email,
                "role": user.role,
                "is_active": user.is_active
            }
        }

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to deactivate user."
        )



@app.get("/")
def home():
    return{"message":"Resource Deployment Automation API"}

@app.post("/upload-resource-master",dependencies=[Depends(require_roles("admin", "operator"))])
async def upload_resource_master(background_tasks:BackgroundTasks,file:UploadFile=File(...), db:Session=Depends(get_db), current_user: User = Depends(require_roles("admin", "operator"))):

    # Validating the uploaded file
    if not (file.filename or "").lower().endswith('.xlsx'):
        raise HTTPException(status_code=400, detail="Please upload an excel file.")

    reporting_month = "Unknown"
    original_records = 0
    filtered_records = 0
    final_records = 0
    active_records = 0
    inactive_records = 0
    history_saved = False
    try:
        # Reading the uploaded resource master
        contents = await file.read()
        resource_df = pd.read_excel(BytesIO(contents), sheet_name="Resource Master")

        # Reading the deployment template
        deployment_df = pd.read_excel(TEMPLATE_PATH,sheet_name="Sheet1")
        # Retrieve manually saved employee mappings
        saved_mappings = db.query(EmployeeMapping).all()

        if saved_mappings:
            saved_mapping_df = pd.DataFrame([
                {
                    "Client Emp. ID": employee.employee_number,
                    "Apexon EMP ID": employee.apexon_emp_id
                }
                for employee in saved_mappings
            ])

            # Give saved mappings priority over the template
            saved_employee_numbers = saved_mapping_df["Client Emp. ID"].apply(
                normalize_employee_id
            )

            deployment_employee_numbers = deployment_df["Client Emp. ID"].apply(
                normalize_employee_id
            )

            deployment_df = deployment_df[
                ~deployment_employee_numbers.isin(saved_employee_numbers)
            ]

            deployment_df = pd.concat(
                [deployment_df, saved_mapping_df],
                ignore_index=True
            )

        # Calculating/Determining the reporting month
        reporting_month = get_reporting_month()
        reporting_period = pd.Period(reporting_month,freq='M')

        # Filtering the rows in the resource master file
        filtered_df = filter_resource_master(resource_df,reporting_month=str(reporting_period))

        # Mapping the employee ID and location details
        mapped_df, unmatched_ids, unmapped_locations = map_resource_master(filtered_df,deployment_df)

        # Calculate processing statistics
        original_records = len(resource_df)
        filtered_records = len(filtered_df)
        final_records = len(mapped_df)

        status = (
            mapped_df["Employment Status"]
            .astype("string")
            .str.strip()
            .str.lower()
        )

        active_records = int((status == "active").sum())
        inactive_records = final_records - active_records

        # Stop processing if any mapping issues are found
        if unmatched_ids or unmapped_locations:
            raise HTTPException(status_code=422, detail={
            "message": "Please resolve mapping issues before generating the file.",
            "unmatched_employee_ids": unmatched_ids,
            "unmapped_locations": unmapped_locations
        })

        # Creating a temporary output file
        temp_file = tempfile.NamedTemporaryFile(delete=False,suffix=".xlsx")
        output_path =  temp_file.name
        temp_file.close()

        # Generating the deployment template
        generate_deployment_template(mapped_df,TEMPLATE_PATH,output_path,reporting_month)


        # Save processing details in PostgreSQL
        history = ProcessingHistory(
            original_filename=file.filename,
            reporting_month=reporting_month,
            original_records=original_records,
            filtered_records=filtered_records,
            final_records=final_records,
            active_records=active_records,
            inactive_records=inactive_records,
            processing_status="Success",
            created_by=current_user.id,
        )

        db.add(history)
        db.commit()
        db.refresh(history)
        history_saved = True


        # Generate a unique ID for the Excel file
        file_id = str(uuid.uuid4())

        # Store the file path against the generated ID
        GENERATED_FILES[file_id] = {"path": output_path,"history_id": history.id}

        # Return the generated Excel file
        return FileResponse(
            path=output_path,
            filename=f"Deployment_List_{reporting_month.replace(' ', '_')}.xlsx",
            media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            headers={
                "X-Reporting-Month": reporting_month,
                "X-Original-Records": str(original_records),
                "X-Filtered-Records": str(filtered_records),
                "X-Final-Records": str(final_records),
                "X-Active-Records": str(active_records),
                "X-Inactive-Records": str(inactive_records),
                "X-Generated-File-Id": file_id
            },
            background=background_tasks
        )
    except Exception as e:

        # Save failed processing attempt in PostgreSQL
        if not history_saved:
            db.rollback()
            failed_history = ProcessingHistory(
                original_filename=file.filename,
                reporting_month=reporting_month,
                original_records=original_records,
                filtered_records=filtered_records,
                final_records=final_records,
                active_records=active_records,
                inactive_records=inactive_records,
                processing_status="Failed",
                created_by=current_user.id,
                error_message = (json.dumps(e.detail) if isinstance(e, HTTPException) and isinstance(e.detail, dict) else str(e.detail) if isinstance(e, HTTPException) else str(e)
)
            )
            try:
                db.add(failed_history)
                db.commit()
            except Exception as db_error:
                db.rollback()
                print(f"Failed to save processing history: {db_error}")
        if isinstance(e, HTTPException):
            raise e
        raise HTTPException(status_code=400,  detail=f"Unable to process Excel file: {str(e)}")

    
@app.get("/processing-history",dependencies=[Depends(get_current_user)])
def get_processing_history(db: Session = Depends(get_db)):
    history_records = (
        db.query(ProcessingHistory)
        .order_by(ProcessingHistory.processed_at.desc())
        .all()
    )
    return [
        {
            "id": record.id,
            "filename": record.original_filename,
            "reporting_month": record.reporting_month,
            "processed_at": record.processed_at.isoformat() if record.processed_at else None,
            "original_records": record.original_records,
            "filtered_records": record.filtered_records,
            "final_records": record.final_records,
            "active_records": record.active_records,
            "inactive_records": record.inactive_records,
            "status": record.processing_status,
            "error_message": record.error_message,
            "created_by": record.creator.name if record.creator else "Unknown",
        }
        for record in history_records
    ]

@app.get("/email-logs",dependencies=[Depends(get_current_user)])
def get_email_logs(db: Session = Depends(get_db)):

    email_records = (
        db.query(EmailLog)
        .order_by(EmailLog.sent_at.desc())
        .all()
    )

    return [
        {
            "id": record.id,
            "processing_history_id": record.processing_history_id,
            "recipient": record.recipient,
            "cc": record.cc,
            "subject": record.subject,
            "attachment_filename": record.attachment_filename,
            "sent_at": record.sent_at.isoformat() if record.sent_at else None,
            "status": record.status,
            "gmail_message_id": record.gmail_message_id,
            "error_message": record.error_message,
            "sent_by": record.sender.name if record.sender else "Unknown"
        }
        for record in email_records
    ]

@app.get("/email-configuration", dependencies=[Depends(require_roles("admin"))])
def get_email_configuration(db: Session = Depends(get_db)):
    configuration = db.query(EmailConfiguration).first()

    if not configuration:
        return {
            "default_to": "",
            "default_cc": "",
            "default_subject": "",
            "default_body": ""
        }

    return {
        "default_to": configuration.default_to or "",
        "default_cc": configuration.default_cc or "",
        "default_subject": configuration.default_subject or "",
        "default_body": configuration.default_body or ""
    }


@app.put("/email-configuration", dependencies=[Depends(require_roles("admin"))])
def update_email_configuration(
    request: EmailConfigurationRequest,
    db: Session = Depends(get_db)
):
    try:
        # Check whether an email configuration already exists
        configuration = db.query(EmailConfiguration).first()

        if not configuration:
            # Create the configuration for the first time
            configuration = EmailConfiguration()

            db.add(configuration)

        # Update the configuration fields
        configuration.default_to = request.default_to
        configuration.default_cc = request.default_cc
        configuration.default_subject = request.default_subject
        configuration.default_body = request.default_body

        db.commit()
        db.refresh(configuration)

        return {
            "message": "Email configuration saved successfully.",
            "configuration": {
                "default_to": configuration.default_to or "",
                "default_cc": configuration.default_cc or "",
                "default_subject": configuration.default_subject or "",
                "default_body": configuration.default_body or ""
            }
        }

    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Unable to save email configuration: {str(e)}"
        )

# Retrieve application preferences
@app.get("/application-preferences", dependencies=[Depends(require_roles("admin"))])
def get_application_preferences(db: Session = Depends(get_db)):

    preferences = db.query(ApplicationPreferences).first()

    if not preferences:
        return {
            "date_format": "DD-MM-YYYY",
            "records_per_page": 10,
            "confirm_before_delete": "true"
        }

    return {
        "date_format": preferences.date_format,
        "records_per_page": preferences.records_per_page,
        "confirm_before_delete": preferences.confirm_before_delete
    }


# Save application preferences
@app.put("/application-preferences", dependencies=[Depends(require_roles("admin"))])
def update_application_preferences(
    request: ApplicationPreferencesRequest,
    db: Session = Depends(get_db)
):
    try:
        preferences = db.query(ApplicationPreferences).first()

        if not preferences:
            preferences = ApplicationPreferences()
            db.add(preferences)

        preferences.date_format = request.date_format
        preferences.records_per_page = request.records_per_page
        preferences.confirm_before_delete = request.confirm_before_delete

        db.commit()
        db.refresh(preferences)

        return {
            "message": "Application preferences saved successfully.",
            "preferences": {
                "date_format": preferences.date_format,
                "records_per_page": preferences.records_per_page,
                "confirm_before_delete": preferences.confirm_before_delete
            }
        }

    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Unable to save application preferences: {str(e)}"
        )

@app.get("/employee-mappings", dependencies=[Depends(require_roles("admin"))])
def get_employee_mappings(db: Session = Depends(get_db)):

    employees = (
        db.query(EmployeeMapping)
        .order_by(EmployeeMapping.employee_name.asc())
        .all()
    )

    return [
        {
            "id": employee.id,
            "employee_number": employee.employee_number,
            "employee_name": employee.employee_name,
            "apexon_emp_id": employee.apexon_emp_id,
            "created_at": employee.created_at.isoformat() if employee.created_at else None,
            "updated_at": employee.updated_at.isoformat() if employee.updated_at else None
        }
        for employee in employees
    ]

@app.post("/employee-mappings",  dependencies=[Depends(require_roles("admin"))])
def create_employee_mapping(
    request: EmployeeMappingRequest,
    db: Session = Depends(get_db)
):
    employee_number = request.employee_number.strip()
    employee_name = request.employee_name.strip()
    apexon_emp_id = request.apexon_emp_id.strip()

    if not employee_number or not employee_name or not apexon_emp_id:
        raise HTTPException(
            status_code=400,
            detail="All employee mapping fields are required."
        )

    existing_employee = db.query(EmployeeMapping).filter(
        EmployeeMapping.employee_number == employee_number
    ).first()

    if existing_employee:
        raise HTTPException(
            status_code=409,
            detail="This employee number is already mapped."
        )

    existing_apexon_id = db.query(EmployeeMapping).filter(
        EmployeeMapping.apexon_emp_id == apexon_emp_id
    ).first()

    if existing_apexon_id:
        raise HTTPException(
            status_code=409,
            detail="This Apexon EMP ID is already assigned to another employee."
        )

    new_employee = EmployeeMapping(
        employee_number=employee_number,
        employee_name=employee_name,
        apexon_emp_id=apexon_emp_id
    )

    try:
        db.add(new_employee)
        db.commit()
        db.refresh(new_employee)

        return {
            "message": "Employee mapping created successfully.",
            "employee": {
                "id": new_employee.id,
                "employee_number": new_employee.employee_number,
                "employee_name": new_employee.employee_name,
                "apexon_emp_id": new_employee.apexon_emp_id
            }
        }

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to save employee mapping."
        )

@app.put("/employee-mappings/{mapping_id}", dependencies=[Depends(require_roles("admin"))])
def update_employee_mapping(
    mapping_id: int,
    request: EmployeeMappingRequest,
    db: Session = Depends(get_db)
):
    # Find the employee mapping
    employee = db.query(EmployeeMapping).filter(
        EmployeeMapping.id == mapping_id
    ).first()

    if not employee:
        raise HTTPException(
            status_code=404,
            detail="Employee mapping not found."
        )

    employee_number = request.employee_number.strip()
    employee_name = request.employee_name.strip()
    apexon_emp_id = request.apexon_emp_id.strip()

    # Validate required fields
    if not employee_number or not employee_name or not apexon_emp_id:
        raise HTTPException(
            status_code=400,
            detail="All employee mapping fields are required."
        )

    # Check whether the employee number belongs to another record
    existing_employee = db.query(EmployeeMapping).filter(
        EmployeeMapping.employee_number == employee_number,
        EmployeeMapping.id != mapping_id
    ).first()

    if existing_employee:
        raise HTTPException(
            status_code=409,
            detail="This employee number is already mapped."
        )

    # Check whether the Apexon ID belongs to another record
    existing_apexon_id = db.query(EmployeeMapping).filter(
        EmployeeMapping.apexon_emp_id == apexon_emp_id,
        EmployeeMapping.id != mapping_id
    ).first()

    if existing_apexon_id:
        raise HTTPException(
            status_code=409,
            detail="This Apexon EMP ID is already assigned to another employee."
        )

    try:
        # Update the existing record
        employee.employee_number = employee_number
        employee.employee_name = employee_name
        employee.apexon_emp_id = apexon_emp_id

        db.commit()
        db.refresh(employee)

        return {
            "message": "Employee mapping updated successfully.",
            "employee": {
                "id": employee.id,
                "employee_number": employee.employee_number,
                "employee_name": employee.employee_name,
                "apexon_emp_id": employee.apexon_emp_id
            }
        }

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to update employee mapping."
        )


@app.delete("/employee-mappings/{mapping_id}", dependencies=[Depends(require_roles("admin"))])
def delete_employee_mapping(
    mapping_id: int,
    db: Session = Depends(get_db)
):
    # Find the employee mapping
    employee = db.query(EmployeeMapping).filter(
        EmployeeMapping.id == mapping_id
    ).first()

    if not employee:
        raise HTTPException(
            status_code=404,
            detail="Employee mapping not found."
        )

    try:
        db.delete(employee)
        db.commit()

        return {
            "message": "Employee mapping deleted successfully."
        }

    except Exception:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to delete employee mapping."
        )


@app.post("/employee-mappings/import-preview",  dependencies=[Depends(require_roles("admin"))])
async def preview_employee_mapping_import(
    file: UploadFile = File(...),
    db: Session = Depends(get_db)
):
    # 1. Validate uploaded file
    if not (file.filename or "").lower().endswith(".xlsx"):
        raise HTTPException(
            status_code=400,
            detail="Please upload an .xlsx file."
        )

    try:
        # 2. Read the uploaded Deployment List workbook
        contents = await file.read()

        deployment_df = pd.read_excel(
            BytesIO(contents),
            sheet_name="Sheet1"
        )

        # 3. Validate required columns
        required_columns = [
            "Client Emp. ID",
            "Apexon EMP ID",
            "Employee Name"
        ]

        missing_columns = [
            column
            for column in required_columns
            if column not in deployment_df.columns
        ]

        if missing_columns:
            raise HTTPException(
                status_code=400,
                detail=f"Missing required columns: {missing_columns}"
            )

        # 4. Keep only the columns needed for employee mapping
        deployment_df = deployment_df[required_columns].copy()

        # 5. Normalize employee IDs and employee names
        deployment_df["Client Emp. ID"] = (
            deployment_df["Client Emp. ID"].apply(normalize_employee_id)
        )

        deployment_df["Apexon EMP ID"] = (
            deployment_df["Apexon EMP ID"].apply(normalize_employee_id)
        )

        deployment_df["Employee Name"] = (
            deployment_df["Employee Name"]
            .fillna("")
            .astype(str)
            .str.strip()
        )

        # 6. Retrieve existing mappings from PostgreSQL
        existing_mappings = db.query(EmployeeMapping).all()

        # Normalize database values too, so Excel and database IDs compare consistently
        employee_lookup = {
            normalize_employee_id(employee.employee_number): employee
            for employee in existing_mappings
            if normalize_employee_id(employee.employee_number)
        }

        apexon_lookup = {
            normalize_employee_id(employee.apexon_emp_id): employee
            for employee in existing_mappings
            if normalize_employee_id(employee.apexon_emp_id)
        }

        # 7. Prepare classification lists
        new_mappings = []
        already_exists = []
        conflicts = []
        invalid_records = []

        seen_employee_numbers = set()
        seen_apexon_ids = set()

        # 8. Compare uploaded records with existing mappings
        for _, row in deployment_df.iterrows():
            employee_number = row["Client Emp. ID"]
            apexon_emp_id = row["Apexon EMP ID"]
            employee_name = row["Employee Name"]

            # Check for missing required information
            if (pd.isna(employee_number) or pd.isna(apexon_emp_id) or pd.isna(employee_name) or not str(employee_number).strip() or not str(apexon_emp_id).strip() or not str(employee_name).strip()):
                invalid_records.append({
                    "employee_number": employee_number,
                    "employee_name": employee_name,
                    "apexon_emp_id": apexon_emp_id,
                    "reason": "Missing required employee information."
                })
                continue

            # Check duplicates inside the uploaded Excel file
            if (
                employee_number in seen_employee_numbers
                or apexon_emp_id in seen_apexon_ids
            ):
                invalid_records.append({
                    "employee_number": employee_number,
                    "employee_name": employee_name,
                    "apexon_emp_id": apexon_emp_id,
                    "reason": (
                        "Duplicate employee number or Apexon EMP ID "
                        "in uploaded file."
                    )
                })
                continue

            seen_employee_numbers.add(employee_number)
            seen_apexon_ids.add(apexon_emp_id)

            existing_employee = employee_lookup.get(employee_number)
            existing_apexon = apexon_lookup.get(apexon_emp_id)

            if existing_employee:
                existing_apexon_id = normalize_employee_id(
                    existing_employee.apexon_emp_id
                )

                if existing_apexon_id == apexon_emp_id:
                    # Employee number and Apexon ID already match
                    already_exists.append({
                        "employee_number": employee_number,
                        "employee_name": employee_name,
                        "apexon_emp_id": apexon_emp_id
                    })
                else:
                    # Employee number exists, but its Apexon ID differs
                    conflicts.append({
                        "employee_number": employee_number,
                        "employee_name": employee_name,
                        "existing_apexon_emp_id": existing_employee.apexon_emp_id,
                        "uploaded_apexon_emp_id": apexon_emp_id,
                        "reason": (
                            "Employee already has a different Apexon EMP ID."
                        )
                    })

            elif existing_apexon:
                # Uploaded Apexon ID is already assigned to another employee
                conflicts.append({
                    "employee_number": employee_number,
                    "employee_name": employee_name,
                    "uploaded_apexon_emp_id": apexon_emp_id,
                    "reason": (
                        "Apexon EMP ID is already assigned to another employee."
                    )
                })

            else:
                # This is a new mapping
                new_mappings.append({
                    "employee_number": employee_number,
                    "employee_name": employee_name,
                    "apexon_emp_id": apexon_emp_id
                })

        # 9. Convert pandas missing values and NumPy values to JSON-safe values
        def clean_records(records):
            cleaned_records = []

            for record in records:
                cleaned_record = {}

                for key, value in record.items():
                    if value is None or pd.isna(value):
                        cleaned_record[key] = None
                    elif hasattr(value, "item"):
                        cleaned_record[key] = value.item()
                    else:
                        cleaned_record[key] = value

                cleaned_records.append(cleaned_record)

            return cleaned_records

        new_mappings = clean_records(new_mappings)
        already_exists = clean_records(already_exists)
        conflicts = clean_records(conflicts)
        invalid_records = clean_records(invalid_records)

        # 10. Return preview only. No database changes are made here.
        return {
            "message": "Import preview generated successfully.",
            "summary": {
                "new_mappings": len(new_mappings),
                "already_exists": len(already_exists),
                "conflicts": len(conflicts),
                "invalid_records": len(invalid_records)
            },
            "new_mappings": new_mappings,
            "already_exists": already_exists,
            "conflicts": conflicts,
            "invalid_records": invalid_records
        }

    except HTTPException:
        raise

    except Exception as e:
        raise HTTPException(
            status_code=400,
            detail=f"Unable to read Deployment List: {str(e)}"
        )


@app.post("/employee-mappings/import-confirm", dependencies=[Depends(require_roles("admin"))])
def confirm_employee_mapping_import(
    request: EmployeeMappingImportRequest,
    db: Session = Depends(get_db)
):
    try:
        new_mappings = request.new_mappings
        approved_conflicts = request.approved_conflicts

        # Validate that the request contains something to import
        if not new_mappings and not approved_conflicts:
            raise HTTPException(
                status_code=400,
                detail="No mappings selected for import."
            )

        # Normalize and validate submitted records
        all_items = new_mappings + approved_conflicts

        employee_numbers = set()
        apexon_ids = set()

        for item in all_items:
            employee_number = normalize_employee_id(item.employee_number)
            apexon_emp_id = normalize_employee_id(item.apexon_emp_id)
            employee_name = item.employee_name.strip()

            if not employee_number or not apexon_emp_id or not employee_name:
                raise HTTPException(
                    status_code=400,
                    detail="Employee number, name and Apexon EMP ID are required."
                )

            if (
                employee_number in employee_numbers
                or apexon_emp_id in apexon_ids
            ):
                raise HTTPException(
                    status_code=400,
                    detail="Duplicate employee number or Apexon EMP ID in import request."
                )

            employee_numbers.add(employee_number)
            apexon_ids.add(apexon_emp_id)

        inserted_count = 0
        updated_count = 0

        # Process everything in one transaction
        try:
            # Insert new mappings
            for item in new_mappings:
                employee_number = normalize_employee_id(item.employee_number)
                apexon_emp_id = normalize_employee_id(item.apexon_emp_id)

                existing_employee = db.query(EmployeeMapping).filter(
                    EmployeeMapping.employee_number == employee_number
                ).first()

                existing_apexon = db.query(EmployeeMapping).filter(
                    EmployeeMapping.apexon_emp_id == apexon_emp_id
                ).first()

                if existing_employee or existing_apexon:
                    raise HTTPException(
                        status_code=409,
                        detail=(
                            f"Mapping changed since preview for employee "
                            f"{employee_number}. Generate a new preview."
                        )
                    )

                db.add(EmployeeMapping(
                    employee_number=employee_number,
                    employee_name=item.employee_name.strip(),
                    apexon_emp_id=apexon_emp_id
                ))

                inserted_count += 1

            # Update only explicitly approved conflicts
            for item in approved_conflicts:
                employee_number = normalize_employee_id(item.employee_number)
                apexon_emp_id = normalize_employee_id(item.apexon_emp_id)

                existing_employee = db.query(EmployeeMapping).filter(
                    EmployeeMapping.employee_number == employee_number
                ).with_for_update().first()

                if not existing_employee:
                    raise HTTPException(
                        status_code=409,
                        detail=(
                            f"Employee {employee_number} no longer exists. "
                            "Generate a new preview."
                        )
                    )

                # Prevent assigning an Apexon ID belonging to another employee
                existing_apexon = db.query(EmployeeMapping).filter(
                    EmployeeMapping.apexon_emp_id == apexon_emp_id,
                    EmployeeMapping.employee_number != employee_number
                ).first()

                if existing_apexon:
                    raise HTTPException(
                        status_code=409,
                        detail=(
                            f"Apexon EMP ID {apexon_emp_id} is already "
                            "assigned to another employee."
                        )
                    )

                existing_employee.employee_name = item.employee_name.strip()
                existing_employee.apexon_emp_id = apexon_emp_id

                updated_count += 1

            # Save all changes together
            db.commit()

        except Exception:
            db.rollback()
            raise

        return {
            "message": "Employee mappings imported successfully.",
            "summary": {
                "inserted": inserted_count,
                "updated": updated_count,
                "total_processed": inserted_count + updated_count
            }
        }

    except HTTPException:
        raise

    except Exception as e:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Unable to import employee mappings: {str(e)}"
        )



@app.get("/authorize-gmail", dependencies=[Depends(require_roles("admin"))])
def authorize_gmail():
    try:
        authorization_url = generate_authorization_url()

        return RedirectResponse(
            url=authorization_url
        )

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Unable to start Gmail authorization: {str(e)}"
        )

@app.get("/oauth2callback")
def oauth2callback(
    code: str = None,
    state: str = None,
    error: str = None
):
    if error:
        raise HTTPException(
            status_code=400,
            detail=f"Google authorization failed: {error}"
        )

    if not code or not state:
        raise HTTPException(
            status_code=400,
            detail="Missing authorization code or state."
        )

    try:
        exchange_authorization_code(code, state)

        return {
            "message": "Gmail connected successfully!",
            "status": "connected"
        }

    except Exception as e:
        raise HTTPException(
            status_code=400,
            detail=f"Gmail authorization failed: {str(e)}"
        )

@app.get("/gmail-status", dependencies=[Depends(get_current_user)])
def gmail_status():
    try:
        return check_gmail_connection()

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Gmail connection check failed: {str(e)}"
        )


@app.post("/send-email",  dependencies=[Depends(require_roles("admin", "operator"))])
def send_deployment_email(request: EmailRequest, db:Session=Depends(get_db), current_user: User = Depends(require_roles("admin", "operator"))):

    # Retrieve the generated file using its ID
    file_info = GENERATED_FILES.get(request.file_id)

    if not file_info:
        raise HTTPException(
            status_code=404,
            detail="Generated Excel file not found or expired."
        )

    # Retrieve file path and processing history ID
    output_path = file_info["path"]
    history_id = file_info["history_id"]

    if not os.path.exists(output_path):
        raise HTTPException(
            status_code=404,
            detail="Generated Excel file not found or expired."
        )
    try:
        # Read the Excel file as bytes
        with open(output_path, "rb") as file:
            attachment_bytes = file.read()

       
        # Send the email and handle failures
        try:
            result = send_email(
                to=str(request.to),
                cc=request.cc,
                subject=request.subject,
                body=request.body,
                attachment_bytes=attachment_bytes,
                filename=Path(output_path).name
            )

        except Exception as e:

            # Save failed email attempt in PostgreSQL
            failed_log = EmailLog(
                processing_history_id=history_id,
                recipient=str(request.to),
                cc=request.cc,
                subject=request.subject,
                attachment_filename=Path(output_path).name,
                status="Failed",
                sent_by=current_user.id,
                error_message=str(e)
            )

            db.add(failed_log)
            db.commit()

            raise

        # Save successful email details in PostgreSQL
        email_log = EmailLog(
            processing_history_id=history_id,
            recipient=str(request.to),
            cc=request.cc,
            subject=request.subject,
            attachment_filename=Path(output_path).name,
            status="Sent",
            gmail_message_id=result["id"],
            sent_by=current_user.id,
        )

        db.add(email_log)
        db.commit()
        db.refresh(email_log)


        # Delete the temporary file after successful sending
        os.remove(output_path)
        GENERATED_FILES.pop(request.file_id, None)

        return {
            "status": "success",
            "message": "Deployment email sent successfully!",
            "message_id": result["id"]
        }

    except Exception as e:
        raise HTTPException(
            status_code=500,
            detail=f"Unable to send email: {str(e)}"
        )
