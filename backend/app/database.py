
import os

from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

# Load environment variables
load_dotenv()

# Read database connection URL
DATABASE_URL = os.getenv("DATABASE_URL")

if not DATABASE_URL:
    raise ValueError("DATABASE_URL is not configured")

# Create database engine
#
# pool_pre_ping: before handing a pooled connection to a request, run a
# lightweight liveness check and transparently replace it if it's dead.
# Without this, a connection that went stale while idle in the pool (closed
# by Postgres, a firewall, VPN, or the OS after a period of inactivity) is
# handed out anyway, and the first real query on it hangs waiting for a TCP
# response that will never arrive - until the OS's own TCP timeout kicks in,
# which can be minutes. This is the standard, officially-recommended
# SQLAlchemy fix for exactly that failure mode.
# pool_recycle: proactively recycle any pooled connection older than 30
# minutes, as a second line of defense against the same problem.
engine = create_engine(
    DATABASE_URL,
    pool_pre_ping=True,
    pool_recycle=1800,
)

# Create database sessions
SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine
)

# Base class for database models
Base = declarative_base()

def get_db():
    db = SessionLocal()

    try:
        yield db
    finally:
        db.close()
