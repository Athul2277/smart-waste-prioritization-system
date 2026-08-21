from typing import Literal, Optional

from pydantic import BaseModel, EmailStr

# The system has exactly two staff roles. "citizen" is intentionally not a
# role here -- citizens are anonymous and never authenticate.
StaffRole = Literal["cleaner", "admin"]
UserRole = Literal["citizen", "cleaner", "admin"]


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class TokenData(BaseModel):
    email: Optional[str] = None
    role: Optional[str] = None


class UserCreate(BaseModel):
    """Public self-registration payload. Deliberately has NO role field --
    role is never client-controlled. See routers/auth.py: public /auth/register
    always creates a 'cleaner' account; only an authenticated admin can create
    other admins, via POST /auth/users."""

    email: EmailStr
    password: str
    full_name: Optional[str] = None


class AdminUserCreate(BaseModel):
    """Used only by POST /auth/users (admin-only) to create staff accounts
    with an explicit role."""

    email: EmailStr
    password: str
    full_name: Optional[str] = None
    role: StaffRole = "cleaner"


class UserResponse(BaseModel):
    id: int
    email: str
    full_name: Optional[str] = None
    role: str
    is_active: bool

    class Config:
        from_attributes = True
