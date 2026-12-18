# Resource Deployment Automation System

A full-stack web application designed to simplify resource data processing, employee mapping, Excel report generation, and email workflows.

## Overview

The application automates repetitive resource deployment reporting tasks by processing uploaded Excel files, applying configurable filtering rules, mapping employee information, and generating structured Excel reports.

It provides a dashboard for managing the workflow, reviewing generated reports, and maintaining processing history.

## Key Features

- **Excel Upload:** Upload and validate resource data files.
- **Automated Data Filtering:** Apply employment status, reporting period, and skillset-based filtering rules.
- **Employee Mapping:** Map employee identifiers and location information.
- **Excel Report Generation:** Populate structured Excel templates while preserving the required format.
- **Email Integration:** Prepare and send generated reports through an email integration, with user review before sending.
- **Processing History:** Track previous processing activities and email logs.
- **User Authentication:** Secure login using JWT-based authentication.
- **Role-Based Access Control:** Provide different permissions for administrators, operators, and viewers.
- **User Management:** Manage application users and access permissions.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript, CSS |
| Backend | Python, FastAPI |
| Database | PostgreSQL |
| Authentication | JWT, Argon2 |
| Excel Processing | Pandas, ExcelJS, OpenPyXL |
| Email Integration | Gmail API |
| Version Control | Git |

## Application Architecture

The application follows a frontend-backend architecture:

1. The React frontend handles user interaction and file uploads.
2. FastAPI processes uploaded files and executes business logic.
3. PostgreSQL stores application records, mappings, users, and processing history.
4. Excel processing services generate structured reports.
5. Email integration allows users to review and send generated reports.

## Project Structure

```text
resource-deployment-automation/
├── backend/
│   ├── app/
│   │   ├── services/
│   │   ├── main.py
│   │   ├── models.py
│   │   ├── database.py
│   │   ├── auth.py
│   │   └── security.py
│   ├── requirements.txt
│   └── ...
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── services/
│   │   └── utils/
│   ├── package.json
│   └── ...
├── .gitignore
└── README.md
```

## Getting Started

### Prerequisites

- Python 3.11+
- Node.js and npm
- PostgreSQL

### Backend Setup

```bash
cd backend
python -m venv venv
```

Activate the virtual environment:

Windows PowerShell:

```powershell
.\venv\Scripts\Activate.ps1
```

Install dependencies:

```bash
pip install -r requirements.txt
```

Configure the required environment variables in a local `.env` file.

Start the backend:

```bash
uvicorn app.main:app --reload
```

### Frontend Setup

Open another terminal:

```bash
cd frontend
npm install
npm run dev
```

## Security

- JWT-based authentication
- Password hashing using Argon2
- Role-based access control
- Environment-based configuration
- Protected application endpoints

## Future Enhancements

- Automated test coverage
- Improved dashboard analytics
- Background processing for large Excel files
- Enhanced reporting and monitoring

## Author

Developed as a personal full-stack software engineering project.