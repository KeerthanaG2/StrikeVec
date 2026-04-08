from pydantic import BaseModel, EmailStr, model_validator
from typing import Optional


# ── AUTH ─────────────────────────────────────────────────────

class SignupRequest(BaseModel):
    email: EmailStr
    password: str
    role: str  # "player" or "coach"
    full_name: str
    org_name: Optional[str] = None
    # Still defined as Optional at the top level so the Coach can skip them...
    age: Optional[int] = None
    height_cm: Optional[float] = None
    weight_kg: Optional[float] = None
    coach_id: Optional[int] = None

    @model_validator(mode="after")
    def check_player_stats(self) -> "SignupRequest":
        if self.role == "player":
            # If it's a player, these fields CANNOT be None
            if self.age is None or self.height_cm is None or self.weight_kg is None:
                raise ValueError("Players must provide age, height_cm, and weight_kg.")
        return self


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    role: str
    user_id: int
    full_name: str


class RefreshRequest(BaseModel):
    refresh_token: str


# ── USER / PROFILE ────────────────────────────────────────────

class UserOut(BaseModel):
    id: int
    email: str
    role: str
    org_name: Optional[str] = None
    is_active: bool
    full_name: Optional[str] = None
    age: Optional[int] = None
    height_cm: Optional[float] = None
    weight_kg: Optional[float] = None
    avatar_url: Optional[str] = None


class ProfileUpdateRequest(BaseModel):
    full_name: Optional[str] = None
    age: Optional[int] = None
    height_cm: Optional[float] = None
    weight_kg: Optional[float] = None
    bio: Optional[str] = None


# ── RELATIONSHIPS ─────────────────────────────────────────────

class CoachPlayerLink(BaseModel):
    player_id: int


class CoachOut(BaseModel):
    id: int
    email: str
    org_name: Optional[str] = None
    full_name: str


class PlayerCard(BaseModel):
    id: int
    # Making this Optional[str] allows it to handle NULLs without crashing
    full_name: Optional[str] = "Unknown Athlete" 
    email: str
    session_count: int = 0
    org_name: Optional[str] = None
    age: Optional[int] = None
    height_cm: Optional[float] = None
    weight_kg: Optional[float] = None
    last_session: Optional[str] = None


# ── SESSIONS ──────────────────────────────────────────────────

class SessionOut(BaseModel):
    id: int
    player_id: int
    session_date: Optional[str] = None
    csv_filename: Optional[str] = None
    status: str
    ball_count: Optional[int] = None
    created_at: Optional[str] = None


class UploadResponse(BaseModel):
    session_id: int
    filename: str
    ball_count: Optional[int] = None
    status: str
    message: str


# ── GENERIC ──────────────────────────────────────────────────

class Msg(BaseModel):
    message: str