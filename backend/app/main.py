"""
StrikeVec — FastAPI main
All routes: auth, profile, coach dashboard, player dashboard, CSV upload.
"""

from fastapi.security import OAuth2PasswordBearer

import os
import csv
import io
import uuid
import aiofiles
from datetime import datetime, timezone
from typing import Optional

from fastapi import FastAPI, HTTPException, Depends, Header, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.security import APIKeyHeader
from app.database import init_db
from app import models
from app.auth import (
    hash_password, verify_password,
    create_access_token, create_refresh_token, decode_token,
)
from app.schemas import (
    SignupRequest, LoginRequest, TokenResponse, RefreshRequest,
    UserOut, ProfileUpdateRequest,
    CoachPlayerLink, CoachOut, PlayerCard,
    SessionOut, UploadResponse, Msg,
)

UPLOAD_DIR = os.getenv("UPLOAD_DIR", "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)

app = FastAPI(title="StrikeVec API", version="2.0.0")
oauth2_scheme = APIKeyHeader(name="Authorization", auto_error=False)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve uploaded files
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")


# ══════════════════════════════════════════════════════════════
# AUTH DEPENDENCY
# ══════════════════════════════════════════════════════════════

def current_user(token: str = Depends(oauth2_scheme)) -> dict:
    if not token:
        raise HTTPException(401, "No token provided")
    
    # If the user pasted "Bearer <token>", we strip the "Bearer " part
    if token.startswith("Bearer "):
        token = token.split(" ", 1)[1]
        
    payload = decode_token(token)
    if not payload:
        raise HTTPException(401, "Token expired or invalid")
    
    user = models.get_user_by_id(int(payload["sub"]))
    if not user or not user["is_active"]:
        raise HTTPException(401, "User not found")
    return user


def require(*roles: str):
    def dep(user: dict = Depends(current_user)):
        if user["role"] not in roles:
            raise HTTPException(403, f"Access denied. Required: {roles}")
        return user
    return dep


# ══════════════════════════════════════════════════════════════
# HEALTH
# ══════════════════════════════════════════════════════════════

@app.get("/health")
def health():
    return {"status": "ok", "service": "StrikeVec API v2"}


# ══════════════════════════════════════════════════════════════
# AUTH ROUTES
# ══════════════════════════════════════════════════════════════

@app.post("/auth/signup", response_model=TokenResponse, status_code=201)
def signup(body: SignupRequest):
    if body.role not in ("player", "coach"):
        raise HTTPException(400, "role must be 'player' or 'coach'")
    if models.get_user_by_email(body.email):
        raise HTTPException(409, "Email already registered")

    user = models.create_user(
        email=body.email,
        password_hash=hash_password(body.password),
        role=body.role,
        org_name=body.org_name,
        full_name=body.full_name,
        age=body.age,
        height_cm=body.height_cm,
        weight_kg=body.weight_kg,
    )

    # If player supplied a coach_id, link them
    if body.role == "player" and body.coach_id:
        models.link_player_to_coach(body.coach_id, user["id"])

    access = create_access_token(user["id"], user["role"])
    refresh, exp = create_refresh_token(user["id"])
    models.save_refresh_token(user["id"], refresh, exp)

    return TokenResponse(
        access_token=access, refresh_token=refresh,
        role=user["role"], user_id=user["id"],
        full_name=user["full_name"] or body.full_name,
    )


@app.post("/auth/login", response_model=TokenResponse)
def login(body: LoginRequest):
    user = models.get_user_by_email(body.email)
    if not user or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(401, "Invalid email or password")
    if not user["is_active"]:
        raise HTTPException(403, "Account deactivated")

    access = create_access_token(user["id"], user["role"])
    refresh, exp = create_refresh_token(user["id"])
    models.save_refresh_token(user["id"], refresh, exp)

    return TokenResponse(
        access_token=access, refresh_token=refresh,
        role=user["role"], user_id=user["id"],
        full_name=user.get("full_name") or "User"
    )


@app.post("/auth/refresh", response_model=TokenResponse)
def refresh(body: RefreshRequest):
    rec = models.get_refresh_token(body.refresh_token)
    if not rec or rec["revoked"]:
        raise HTTPException(401, "Invalid refresh token")
    if rec["expires_at"].replace(tzinfo=timezone.utc) < datetime.now(timezone.utc):
        raise HTTPException(401, "Refresh token expired")

    models.revoke_refresh_token(body.refresh_token)
    user = models.get_user_by_id(rec["user_id"])
    if not user:
        raise HTTPException(401, "User not found")

    access = create_access_token(user["id"], user["role"])
    new_refresh, exp = create_refresh_token(user["id"])
    models.save_refresh_token(user["id"], new_refresh, exp)

    return TokenResponse(
        access_token=access, refresh_token=new_refresh,
        role=user["role"], user_id=user["id"],
        full_name=user["full_name"] or "",
    )


@app.post("/auth/logout", response_model=Msg)
def logout(body: RefreshRequest):
    models.revoke_refresh_token(body.refresh_token)
    return {"message": "Logged out successfully"}


@app.get("/auth/me", response_model=UserOut)
def me(user: dict = Depends(current_user)):
    return user


# ══════════════════════════════════════════════════════════════
# PROFILE
# ══════════════════════════════════════════════════════════════

@app.patch("/profile", response_model=UserOut)
def update_profile(body: ProfileUpdateRequest, user: dict = Depends(current_user)):
    updated = models.update_profile(
        user["id"], body.full_name, body.age,
        body.height_cm, body.weight_kg, body.bio if hasattr(body, "bio") else None, None
    )
    if not updated:
        raise HTTPException(404, "Profile not found")
    return updated


# ══════════════════════════════════════════════════════════════
# COACH ROUTES
# ══════════════════════════════════════════════════════════════

@app.get("/coach/players", response_model=list[PlayerCard])
def coach_players(user: dict = Depends(require("coach", "admin"))):
    return models.get_coach_players(user["id"])


@app.get("/coach/sessions")
def coach_sessions(user: dict = Depends(require("coach", "admin"))):
    return models.get_coach_all_sessions(user["id"])


@app.post("/coach/link-player", response_model=Msg)
def link_player(body: CoachPlayerLink, user: dict = Depends(require("coach", "admin"))):
    ok = models.link_player_to_coach(user["id"], body.player_id)
    return {"message": "Player linked" if ok else "Already linked"}


@app.get("/coaches", response_model=list[CoachOut])
def list_coaches():
    """Public — used on signup form so player can pick their coach."""
    return models.get_all_coaches()


# ══════════════════════════════════════════════════════════════
# PLAYER ROUTES
# ══════════════════════════════════════════════════════════════

@app.get("/player/coach")
def player_coach(user: dict = Depends(require("player", "admin"))):
    coach = models.get_player_coach(user["id"])
    if not coach:
        return {"coach": None}
    return {"coach": coach}


@app.get("/player/sessions", response_model=list[SessionOut])
def player_sessions(user: dict = Depends(require("player", "admin"))):
    return models.get_player_sessions(user["id"])


# ══════════════════════════════════════════════════════════════
# CSV UPLOAD (2026 StrikeVec Standard)
# ══════════════════════════════════════════════════════════════

ALLOWED_HEADERS = {
    "timestamp", "acc_x", "acc_y", "acc_z", 
    "gyro_x", "gyro_y", "gyro_z", "heart_rate", "player_load"
}

@app.post("/upload/session", response_model=UploadResponse)
async def upload_session(
    player_id: int,  # <--- ADD THIS PARAMETER HERE
    file: UploadFile = File(...),
    user: dict = Depends(require("player", "coach", "admin")),
):
    if not file.filename.endswith(".csv"):
        raise HTTPException(400, "Only .csv files are accepted")

    content = await file.read()
    try:
        text = content.decode("utf-8")
    except UnicodeDecodeError:
        text = content.decode("latin-1")

    # 1. Validate headers
    reader = csv.DictReader(io.StringIO(text))
    headers = set(reader.fieldnames or [])
    if not ALLOWED_HEADERS.issubset(headers):
        missing = ALLOWED_HEADERS - headers
        raise HTTPException(422, f"CSV missing columns: {missing}")

    rows = list(reader)
    if not rows:
        raise HTTPException(400, "CSV file is empty")

    # 2. ALPHA ANALYTICS: Calculate Metrics without ML
    try:
        # Convert values to float for calculation
        max_g = max(float(row['acc_z']) for row in rows)
        avg_hr = sum(float(row['heart_rate']) for row in rows) / len(rows)
        peak_twist = max(float(row['gyro_x']) for row in rows)
        total_load = sum(float(row['player_load']) for row in rows)
    except (ValueError, KeyError):
        max_g, avg_hr, peak_twist, total_load = 0.0, 0.0, 0.0, 0.0

    # 3. Save file to disk
    safe_name = f"{user['id']}_{uuid.uuid4().hex[:8]}_{file.filename}"
    save_path = os.path.join(UPLOAD_DIR, safe_name)
    async with aiofiles.open(save_path, "wb") as f:
        await f.write(content)

    # 4. Handle Coaching Link
    coach_id = None
    if user["role"] == "player":
        coach_data = models.get_player_coach(user["id"])
        if coach_data and "coach" in coach_data:
             coach_id = coach_data["coach"].get("id")
        elif coach_data:
             coach_id = coach_data.get("id")

    # 5. Save to Database (Passing the new metrics!)
    session = models.create_session(
        player_id=player_id, # <--- USE THE PARAMETER, NOT user["id"]
        coach_id=user["id"] if user["role"] == "coach" else coach_id,
        csv_filename=file.filename,
        csv_url=f"/uploads/{safe_name}",
        ball_count=len(rows),
        max_g=max_g,
        avg_hr=avg_hr,
        peak_twist=peak_twist,
        total_load=total_load
    )

    return UploadResponse(
        session_id=session["id"],
        filename=file.filename,
        ball_count=len(rows),
        status="uploaded",
        message=f"Success: Peak Impact {max_g:.2f}g | Avg HR: {int(avg_hr)} bpm",
    )

# 2. Look for (or add) this startup block
@app.on_event("startup")
async def startup_event():
    init_db()  # This runs the function we just wrote