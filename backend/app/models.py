from app.database import DB


# ── USERS ───────────────────────────────────────────────────

def _user_row(row) -> dict:
    return {
        "id": row[0], "email": row[1], "password_hash": row[2],
        "role": row[3], "org_name": row[4], "is_active": row[5],
        "full_name": row[6], "age": row[7],
        "height_cm": float(row[8]) if row[8] else None,
        "weight_kg": float(row[9]) if row[9] else None,
        "avatar_url": row[10],
    }


def get_user_by_email(email: str) -> dict | None:
    with DB() as conn:
        cur = conn.cursor()
        cur.execute("""
            SELECT u.id, u.email, u.password_hash, u.role, u.org_name, u.is_active,
                   p.full_name, p.age, p.height_cm, p.weight_kg, p.avatar_url
            FROM users u LEFT JOIN profiles p ON p.user_id = u.id
            WHERE u.email = %s
        """, (email,))
        row = cur.fetchone()
        return _user_row(row) if row else None


def get_user_by_id(user_id: int) -> dict | None:
    with DB() as conn:
        cur = conn.cursor()
        cur.execute("""
            SELECT u.id, u.email, u.password_hash, u.role, u.org_name, u.is_active,
                   p.full_name, p.age, p.height_cm, p.weight_kg, p.avatar_url
            FROM users u LEFT JOIN profiles p ON p.user_id = u.id
            WHERE u.id = %s
        """, (user_id,))
        row = cur.fetchone()
        return _user_row(row) if row else None


# Change the function signature to have "None" as defaults for optional fields
# In models.py
def create_user(
    email: str, 
    password_hash: str, 
    role: str, 
    org_name: str | None = None,
    full_name: str = "New User", 
    age: int | None = None,
    height_cm: float | None = None, 
    weight_kg: float | None = None
) -> dict:

    with DB() as conn:
        cur = conn.cursor()
        # 1. Insert into users table
        cur.execute(
            "INSERT INTO users (email, password_hash, role, org_name) VALUES (%s,%s,%s,%s) RETURNING id",
            (email, password_hash, role, org_name)
        )
        user_id = cur.fetchone()[0]
        
        # 2. Insert into profiles table
        cur.execute(
            "INSERT INTO profiles (user_id, full_name, age, height_cm, weight_kg) VALUES (%s,%s,%s,%s,%s)",
            (user_id, full_name, age, height_cm, weight_kg)
        )
        conn.commit()
    return get_user_by_id(user_id)


def update_profile(user_id: int, full_name=None, age=None,
                   height_cm=None, weight_kg=None, bio=None, avatar_url=None) -> dict | None:
    with DB() as conn:
        cur = conn.cursor()
        cur.execute("""
            UPDATE profiles SET
                full_name  = COALESCE(%s, full_name),
                age        = COALESCE(%s, age),
                height_cm  = COALESCE(%s, height_cm),
                weight_kg  = COALESCE(%s, weight_kg),
                bio        = COALESCE(%s, bio),
                avatar_url = COALESCE(%s, avatar_url),
                updated_at = now()
            WHERE user_id = %s
        """, (full_name, age, height_cm, weight_kg, bio, avatar_url, user_id))
        conn.commit()
    return get_user_by_id(user_id)


# ── RELATIONSHIPS ────────────────────────────────────────────

def get_coach_players(coach_id: int):
    with DB() as conn:
        cur = conn.cursor()
        # Explicitly name columns so we know the exact order
        cur.execute("""
            SELECT 
                u.id, 
                u.email, 
                u.org_name, 
                p.full_name, 
                p.age, 
                p.height_cm, 
                p.weight_kg
            FROM users u
            JOIN coach_player_links cpl ON u.id = cpl.player_id
            LEFT JOIN profiles p ON u.id = p.user_id
            WHERE cpl.coach_id = %s
        """, (coach_id,))
        
        rows = cur.fetchall()
        results = []
        for row in rows:
            results.append({
                "id": row[0],
                "email": row[1],
                "org_name": row[2],      # Was getting 'age' data before
                "full_name": row[3] or "Unknown Athlete",
                "age": row[4],           # Was getting 'org_name' data before
                "height_cm": row[5],
                "weight_kg": row[6]
            })
        return results


def get_player_coach(player_id: int) -> dict | None:
    with DB() as conn:
        cur = conn.cursor()
        cur.execute("""
            SELECT u.id, u.email, u.org_name, p.full_name, p.avatar_url
            FROM relationships r
            JOIN users u    ON u.id = r.coach_id
            JOIN profiles p ON p.user_id = u.id
            WHERE r.player_id = %s LIMIT 1
        """, (player_id,))
        row = cur.fetchone()
        if not row:
            return None
        return {"id":row[0],"email":row[1],"org_name":row[2],
                "full_name":row[3],"avatar_url":row[4]}


def link_player_to_coach(coach_id: int, player_id: int):
    try:
        # Check if the player exists first
        check_query = "SELECT id FROM users WHERE id = %s AND role = 'player';"
        player = DB.execute_query(check_query, (player_id,))
        
        if not player:
            print(f"DEBUG: Player {player_id} not found in database!")
            return None

        # Perform the link
        query = """
            UPDATE users 
            SET coach_id = %s 
            WHERE id = %s 
            RETURNING id;
        """
        result = DB.execute_query(query, (coach_id, player_id))
        return result
    except Exception as e:
        print(f"!!! DATABASE ERROR: {e}")
        raise e


def get_all_coaches() -> list[dict]:
    with DB() as conn:
        cur = conn.cursor()
        cur.execute("""
            SELECT u.id, u.email, u.org_name, p.full_name
            FROM users u JOIN profiles p ON p.user_id = u.id
            WHERE u.role = 'coach' AND u.is_active = TRUE ORDER BY p.full_name
        """)
        return [{"id":r[0],"email":r[1],"org_name":r[2],"full_name":r[3]} for r in cur.fetchall()]


# ── SESSIONS ─────────────────────────────────────────────────

def create_session(player_id, coach_id, csv_filename, csv_url, ball_count, 
                   max_g=0.0, avg_hr=0.0, peak_twist=0.0, total_load=0.0):
    query = """
        INSERT INTO sessions 
        (player_id, coach_id, csv_filename, csv_url, ball_count, max_g_force, avg_heart_rate, peak_twist, total_load)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
        RETURNING id;
    """
    params = (player_id, coach_id, csv_filename, csv_url, ball_count, 
              max_g, avg_hr, peak_twist, total_load)
    
    # Try to execute the query
    result = DB.execute_query(query, params)
    
    # FIX: Check if your DB object has a commit method or if we use the one on the pool
    if hasattr(DB, 'commit'):
        DB.commit()
    elif hasattr(DB, 'conn') and DB.conn:
        DB.conn.commit()
    # If your execute_query already handles commits internally, we don't need to do anything else!

    return {"id": result[0][0]} if result else None


def get_player_sessions(player_id: int, limit: int = 20) -> list[dict]:
    with DB() as conn:
        cur = conn.cursor()
        cur.execute("""
            SELECT id, player_id, session_date, csv_filename, status, ball_count, notes, created_at
            FROM sessions WHERE player_id = %s ORDER BY created_at DESC LIMIT %s
        """, (player_id, limit))
        cols = ["id","player_id","session_date","csv_filename","status","ball_count","notes","created_at"]
        result = []
        for row in cur.fetchall():
            d = dict(zip(cols, row))
            d["session_date"] = str(d["session_date"]) if d["session_date"] else None
            d["created_at"] = str(d["created_at"]) if d["created_at"] else None
            result.append(d)
        return result


def get_coach_all_sessions(coach_id: int) -> list[dict]:
    with DB() as conn:
        cur = conn.cursor()
        cur.execute("""
            SELECT s.id, s.player_id, p.full_name AS player_name,
                   s.session_date, s.csv_filename, s.status, s.ball_count, s.created_at
            FROM sessions s
            JOIN relationships r ON r.player_id = s.player_id AND r.coach_id = %s
            JOIN profiles p      ON p.user_id = s.player_id
            ORDER BY s.created_at DESC LIMIT 100
        """, (coach_id,))
        cols = ["id","player_id","player_name","session_date","csv_filename","status","ball_count","created_at"]
        result = []
        for row in cur.fetchall():
            d = dict(zip(cols, row))
            d["session_date"] = str(d["session_date"]) if d["session_date"] else None
            d["created_at"] = str(d["created_at"]) if d["created_at"] else None
            result.append(d)
        return result


def update_session_status(session_id: int, status: str) -> None:
    with DB() as conn:
        cur = conn.cursor()
        cur.execute("UPDATE sessions SET status=%s WHERE id=%s", (status, session_id))
        conn.commit()


# ── REFRESH TOKENS ───────────────────────────────────────────

def save_refresh_token(user_id: int, token: str, expires_at) -> None:
    with DB() as conn:
        cur = conn.cursor()
        cur.execute(
            "INSERT INTO refresh_tokens (user_id, token, expires_at) VALUES (%s,%s,%s)",
            (user_id, token, expires_at)
        )
        conn.commit()


def get_refresh_token(token: str) -> dict | None:
    with DB() as conn:
        cur = conn.cursor()
        cur.execute(
            "SELECT id, user_id, expires_at, revoked FROM refresh_tokens WHERE token=%s",
            (token,)
        )
        row = cur.fetchone()
        if not row:
            return None
        return {"id":row[0],"user_id":row[1],"expires_at":row[2],"revoked":row[3]}


def revoke_refresh_token(token: str) -> None:
    with DB() as conn:
        cur = conn.cursor()
        cur.execute("UPDATE refresh_tokens SET revoked=TRUE WHERE token=%s", (token,))
        conn.commit()