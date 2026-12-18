
from datetime import datetime
from sqlalchemy import (Column,Integer,String,DateTime, Text,ForeignKey, UniqueConstraint, CheckConstraint, Boolean)
from sqlalchemy.orm import relationship
from app.database import Base

class ProcessingHistory(Base):
    __tablename__ = "processing_history"

    id = Column(Integer, primary_key=True, index=True)
    created_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    original_filename = Column(String(255), nullable=False)
    reporting_month = Column(String(50), nullable=False)
    processed_at = Column(DateTime, default=datetime.utcnow)
    original_records = Column(Integer, default=0)
    filtered_records = Column(Integer, default=0)
    final_records = Column(Integer, default=0)
    active_records = Column(Integer, default=0)
    inactive_records = Column(Integer, default=0)
    processing_status = Column(String(50), default="Success")
    error_message = Column(Text, nullable=True)

    # One processing run can have multiple email attempts
    email_logs = relationship("EmailLog",back_populates="processing")
    creator = relationship("User", foreign_keys=[created_by])


class EmailLog(Base):
    __tablename__ = "email_logs"

    id = Column(Integer, primary_key=True, index=True)
    sent_by = Column(Integer, ForeignKey("users.id"), nullable=True)
    processing_history_id = Column(Integer,ForeignKey("processing_history.id"),nullable=False)
    recipient = Column(String(255), nullable=False)
    cc = Column(Text, nullable=True)
    subject = Column(String(500), nullable=False)
    attachment_filename = Column(String(255), nullable=True)
    sent_at = Column(DateTime, default=datetime.utcnow)
    status = Column(String(50), nullable=False)
    gmail_message_id = Column(String(255), nullable=True)
    error_message = Column(Text, nullable=True)

    # Connect this email attempt to its processing run
    processing = relationship("ProcessingHistory",back_populates="email_logs")
    sender = relationship("User", foreign_keys=[sent_by])

class EmployeeMapping(Base):
    __tablename__ = "employee_mappings"
    __table_args__ = (
        UniqueConstraint(
            "employee_number",
            name="uq_employee_mapping_number"
        ),
        UniqueConstraint(
            "apexon_emp_id",
            name="uq_employee_mapping_apexon_id"
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    employee_number = Column(String(100), nullable=False)
    employee_name = Column(String(255), nullable=False)
    apexon_emp_id = Column(String(100), nullable=False)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime,default=datetime.utcnow,onupdate=datetime.utcnow)


class EmailConfiguration(Base):
    __tablename__ = "email_configuration"

    id = Column(Integer, primary_key=True, index=True)
    default_to = Column(Text, nullable=True)
    default_cc = Column(Text, nullable=True)
    default_subject = Column(String(500), nullable=True)
    default_body = Column(Text, nullable=True)
    updated_at = Column(
        DateTime,
        default=datetime.utcnow,
        onupdate=datetime.utcnow
    )


class ApplicationPreferences(Base):
    __tablename__ = "application_preferences"

    id = Column(Integer, primary_key=True, index=True)
    # Display settings
    date_format = Column(String(20), default="DD-MM-YYYY")
    records_per_page = Column(Integer, default=10)
    # Confirmation settings
    confirm_before_delete = Column(String(10), default="true")
    updated_at = Column(
        DateTime,
        default=datetime.utcnow,
        onupdate=datetime.utcnow
    )

class User(Base):
    __tablename__ = "users"
    __table_args__ = (
        CheckConstraint(
            "role IN ('admin', 'operator', 'viewer')",
            name="ck_users_role"
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255), nullable=False)
    email = Column(String(255), unique=True, index=True, nullable=False)
    password_hash = Column(String(255), nullable=False)
    role = Column(String(20), nullable=False, default="viewer")
    is_active = Column(Boolean, nullable=False, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
