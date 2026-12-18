
from pathlib import Path
import secrets

from google_auth_oauthlib.flow import Flow
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build
from google.auth.transport.requests import Request
import base64
from email.message import EmailMessage
from googleapiclient.errors import HttpError
import base64
from email.message import EmailMessage

BASE_DIR = Path(__file__).resolve().parents[2]

CREDENTIALS_FILE = BASE_DIR / "credentials.json"
TOKEN_FILE = BASE_DIR / "token.json"

SCOPES = ["https://www.googleapis.com/auth/gmail.send"]

REDIRECT_URI = "http://localhost:8000/oauth2callback"

# Temporary values retained between authorization and callback
oauth_state = None
oauth_code_verifier = None


def create_oauth_flow(state=None):
    return Flow.from_client_secrets_file(
        str(CREDENTIALS_FILE),
        scopes=SCOPES,
        state=state,
        code_verifier=oauth_code_verifier
    )


def generate_authorization_url():
    global oauth_state, oauth_code_verifier

    # Generate a verifier for Google's PKCE security check
    oauth_code_verifier = secrets.token_urlsafe(64)

    flow = create_oauth_flow()

    flow.redirect_uri = REDIRECT_URI

    authorization_url, oauth_state = flow.authorization_url(
        access_type="offline",
        include_granted_scopes="true",
        prompt="consent"
    )

    return authorization_url


def exchange_authorization_code(code, state):
    global oauth_state, oauth_code_verifier

    if not oauth_state or state != oauth_state:
        raise ValueError("Invalid OAuth state.")

    if not oauth_code_verifier:
        raise ValueError("Missing OAuth code verifier.")

    flow = create_oauth_flow(state=state)
    flow.redirect_uri = REDIRECT_URI

    flow.fetch_token(code=code)

    credentials = flow.credentials

    TOKEN_FILE.write_text(credentials.to_json())

    oauth_state = None
    oauth_code_verifier = None

    return credentials


def get_gmail_service():
    if not TOKEN_FILE.exists():
        raise FileNotFoundError(
            "Gmail is not connected. Please authorize the application first."
        )

    credentials = Credentials.from_authorized_user_file(
        str(TOKEN_FILE),
        SCOPES
    )

    return build("gmail", "v1", credentials=credentials)

def check_gmail_connection():
    if not TOKEN_FILE.exists():
        return {
            "status": "disconnected",
            "message": "Gmail is not connected."
        }

    credentials = Credentials.from_authorized_user_file(
        str(TOKEN_FILE),
        SCOPES
    )

    # Refresh credentials if the access token has expired
    if credentials.expired and credentials.refresh_token:
        credentials.refresh(Request())

        TOKEN_FILE.write_text(credentials.to_json())

    if not credentials.valid:
        return {
            "status": "disconnected",
            "message": "Gmail authorization has expired. Please reconnect."
        }

    return {
        "status": "connected",
        "message": "Gmail authorization is available."
    }

def send_email(to, subject, body, attachment_path, cc=None):

    service = get_gmail_service()

    message = EmailMessage()

    message["To"] = to
    message["Subject"] = subject

    if cc:
        message["Cc"] = cc

    message.set_content(body)

    # Attach the generated Excel file
    attachment_path = Path(attachment_path)

    with open(attachment_path, "rb") as file:
        file_data = file.read()

    message.add_attachment(
        file_data,
        maintype="application",
        subtype="vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        filename=attachment_path.name
    )

    encoded_message = base64.urlsafe_b64encode(
        message.as_bytes()
    ).decode()

    try:
        sent_message = service.users().messages().send(
            userId="me",
            body={"raw": encoded_message}
        ).execute()

        return {
            "status": "success",
            "message": "Email sent successfully.",
            "message_id": sent_message["id"]
        }

    except HttpError as error:
        raise Exception(f"Unable to send email: {error}")

def send_email(to, cc, subject, body, attachment_bytes, filename):

    # Create the email message
    message = EmailMessage()

    message["To"] = to

    if cc:
        message["Cc"] = cc

    message["Subject"] = subject

    # Add the email body
    message.set_content(body)

    # Attach the generated Excel file
    message.add_attachment(
        attachment_bytes,
        maintype="application",
        subtype="vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        filename=filename
    )

    # Convert the email into Gmail API format
    encoded_message = base64.urlsafe_b64encode(
        message.as_bytes()
    ).decode()

    # Send the email using Gmail API
    service = get_gmail_service()

    result = service.users().messages().send(
        userId="me",
        body={"raw": encoded_message}
    ).execute()

    return result
