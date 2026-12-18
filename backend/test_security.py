
from app.security import (hash_password, verify_password, create_access_token, decode_access_token)

# Test password hashing
password = "TestPassword@123"

hashed_password = hash_password(password)
assert hashed_password != password
assert verify_password(password, hashed_password)
assert not verify_password("WrongPassword", hashed_password)
print("Password hashing: PASSED")

# Test JWT generation
token = create_access_token(user_id=1)
assert isinstance(token, str)
print("JWT generation: PASSED")

# Test JWT validation
payload = decode_access_token(token)
assert payload["sub"] == "1"
print("JWT validation: PASSED")
print("\nAll security tests passed!")
