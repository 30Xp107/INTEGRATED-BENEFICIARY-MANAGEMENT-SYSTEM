from fastapi import FastAPI, APIRouter, HTTPException, Depends, Query
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta
import bcrypt
import jwt
from enum import Enum

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
JWT_SECRET = os.environ.get('JWT_SECRET', 'your-secret-key-change-in-production')
JWT_ALGORITHM = "HS256"
JWT_EXPIRATION_HOURS = 24

app = FastAPI()
api_router = APIRouter(prefix="/api")
security = HTTPBearer()

# Configure logging
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

# Enums
class UserRole(str, Enum):
    ADMIN = "admin"
    USER = "user"

class UserStatus(str, Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"

class AttendanceStatus(str, Enum):
    PRESENT = "present"
    ABSENT = "absent"

# Models
class UserBase(BaseModel):
    email: EmailStr
    name: str
    role: UserRole = UserRole.USER

class UserCreate(BaseModel):
    email: EmailStr
    name: str
    password: str

class UserLogin(BaseModel):
    email: EmailStr
    password: str

class UserResponse(BaseModel):
    id: str
    email: str
    name: str
    role: UserRole
    status: UserStatus
    assigned_areas: List[str] = []
    created_at: str

class UserApproval(BaseModel):
    status: UserStatus
    assigned_areas: List[str] = []

class AreaCreate(BaseModel):
    name: str
    type: str  # province, municipality, barangay
    parent_id: Optional[str] = None

class AreaResponse(BaseModel):
    id: str
    name: str
    type: str
    parent_id: Optional[str]
    created_at: str

class BeneficiaryBase(BaseModel):
    hhid: str
    pkno: str
    first_name: str
    last_name: str
    middle_name: Optional[str] = ""
    birthdate: str
    gender: str
    address: str
    barangay: str
    municipality: str
    province: str
    contact: Optional[str] = ""

class BeneficiaryCreate(BeneficiaryBase):
    pass

class BeneficiaryUpdate(BaseModel):
    first_name: Optional[str] = None
    last_name: Optional[str] = None
    middle_name: Optional[str] = None
    birthdate: Optional[str] = None
    gender: Optional[str] = None
    address: Optional[str] = None
    barangay: Optional[str] = None
    municipality: Optional[str] = None
    province: Optional[str] = None
    contact: Optional[str] = None

class BeneficiaryResponse(BeneficiaryBase):
    id: str
    created_at: str
    updated_at: str

class RedemptionCreate(BaseModel):
    beneficiary_id: str
    hhid: str
    frm_period: str  # e.g., "January 2025"
    attendance: AttendanceStatus
    reason: Optional[str] = ""
    date_recorded: str

class RedemptionUpdate(BaseModel):
    attendance: Optional[AttendanceStatus] = None
    reason: Optional[str] = None
    date_recorded: Optional[str] = None

class RedemptionResponse(BaseModel):
    id: str
    beneficiary_id: str
    hhid: str
    frm_period: str
    attendance: AttendanceStatus
    reason: Optional[str]
    date_recorded: str
    created_at: str
    updated_at: str
    recorded_by: str

class NESCreate(BaseModel):
    beneficiary_id: str
    hhid: str
    frm_period: str
    attendance: AttendanceStatus
    reason: Optional[str] = ""
    date_recorded: str

class NESUpdate(BaseModel):
    attendance: Optional[AttendanceStatus] = None
    reason: Optional[str] = None
    date_recorded: Optional[str] = None

class NESResponse(BaseModel):
    id: str
    beneficiary_id: str
    hhid: str
    frm_period: str
    attendance: AttendanceStatus
    reason: Optional[str]
    date_recorded: str
    created_at: str
    updated_at: str
    recorded_by: str

class AuditLogResponse(BaseModel):
    id: str
    user_id: str
    user_name: str
    user_role: str
    action: str
    module: str
    record_id: str
    field_name: Optional[str]
    old_value: Optional[str]
    new_value: Optional[str]
    timestamp: str

# Helper Functions
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_token(user_id: str, email: str, role: str) -> str:
    payload = {
        "user_id": user_id,
        "email": email,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(hours=JWT_EXPIRATION_HOURS)
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALGORITHM)

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        user = await db.users.find_one({"id": payload["user_id"]}, {"_id": 0})
        if not user:
            raise HTTPException(status_code=401, detail="User not found")
        if user["status"] != UserStatus.APPROVED:
            raise HTTPException(status_code=403, detail="Account not approved")
        return user
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Token expired")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def require_admin(user: dict = Depends(get_current_user)):
    if user["role"] != UserRole.ADMIN:
        raise HTTPException(status_code=403, detail="Admin access required")
    return user

async def log_audit(user: dict, action: str, module: str, record_id: str, 
                    field_name: Optional[str] = None, old_value: Optional[str] = None, 
                    new_value: Optional[str] = None):
    audit_log = {
        "id": str(uuid.uuid4()),
        "user_id": user["id"],
        "user_name": user["name"],
        "user_role": user["role"],
        "action": action,
        "module": module,
        "record_id": record_id,
        "field_name": field_name,
        "old_value": str(old_value) if old_value else None,
        "new_value": str(new_value) if new_value else None,
        "timestamp": datetime.now(timezone.utc).isoformat()
    }
    await db.audit_logs.insert_one(audit_log)

# Auth Routes
@api_router.post("/auth/register", response_model=dict)
async def register(user_data: UserCreate):
    existing = await db.users.find_one({"email": user_data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    user = {
        "id": str(uuid.uuid4()),
        "email": user_data.email,
        "name": user_data.name,
        "password": hash_password(user_data.password),
        "role": UserRole.USER,
        "status": UserStatus.PENDING,
        "assigned_areas": [],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(user)
    return {"message": "Registration successful. Waiting for admin approval."}

@api_router.post("/auth/login", response_model=dict)
async def login(credentials: UserLogin):
    user = await db.users.find_one({"email": credentials.email}, {"_id": 0})
    if not user or not verify_password(credentials.password, user["password"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    
    if user["status"] == UserStatus.PENDING:
        raise HTTPException(status_code=403, detail="Account pending approval")
    if user["status"] == UserStatus.REJECTED:
        raise HTTPException(status_code=403, detail="Account has been rejected")
    
    token = create_token(user["id"], user["email"], user["role"])
    return {
        "token": token,
        "user": {
            "id": user["id"],
            "email": user["email"],
            "name": user["name"],
            "role": user["role"],
            "assigned_areas": user.get("assigned_areas", [])
        }
    }

@api_router.get("/auth/me", response_model=UserResponse)
async def get_me(user: dict = Depends(get_current_user)):
    return UserResponse(
        id=user["id"],
        email=user["email"],
        name=user["name"],
        role=user["role"],
        status=user["status"],
        assigned_areas=user.get("assigned_areas", []),
        created_at=user["created_at"]
    )

# User Management Routes (Admin)
@api_router.get("/users", response_model=List[UserResponse])
async def get_users(status: Optional[UserStatus] = None, user: dict = Depends(require_admin)):
    query = {}
    if status:
        query["status"] = status
    users = await db.users.find(query, {"_id": 0, "password": 0}).to_list(1000)
    return [UserResponse(**u) for u in users]

@api_router.put("/users/{user_id}/approve", response_model=UserResponse)
async def approve_user(user_id: str, approval: UserApproval, admin: dict = Depends(require_admin)):
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    
    update_data = {"status": approval.status}
    if approval.assigned_areas:
        update_data["assigned_areas"] = approval.assigned_areas
    
    await db.users.update_one({"id": user_id}, {"$set": update_data})
    await log_audit(admin, "UPDATE", "users", user_id, "status", user["status"], approval.status)
    
    updated = await db.users.find_one({"id": user_id}, {"_id": 0, "password": 0})
    return UserResponse(**updated)

@api_router.delete("/users/{user_id}")
async def delete_user(user_id: str, admin: dict = Depends(require_admin)):
    result = await db.users.delete_one({"id": user_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="User not found")
    await log_audit(admin, "DELETE", "users", user_id)
    return {"message": "User deleted"}

# Area Management Routes
@api_router.post("/areas", response_model=AreaResponse)
async def create_area(area: AreaCreate, user: dict = Depends(require_admin)):
    area_doc = {
        "id": str(uuid.uuid4()),
        "name": area.name,
        "type": area.type,
        "parent_id": area.parent_id,
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.areas.insert_one(area_doc)
    await log_audit(user, "CREATE", "areas", area_doc["id"])
    return AreaResponse(**area_doc)

@api_router.get("/areas", response_model=List[AreaResponse])
async def get_areas(type: Optional[str] = None, parent_id: Optional[str] = None):
    query = {}
    if type:
        query["type"] = type
    if parent_id:
        query["parent_id"] = parent_id
    areas = await db.areas.find(query, {"_id": 0}).to_list(1000)
    return [AreaResponse(**a) for a in areas]

@api_router.delete("/areas/{area_id}")
async def delete_area(area_id: str, user: dict = Depends(require_admin)):
    result = await db.areas.delete_one({"id": area_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Area not found")
    await log_audit(user, "DELETE", "areas", area_id)
    return {"message": "Area deleted"}

# Beneficiary Routes
@api_router.post("/beneficiaries", response_model=BeneficiaryResponse)
async def create_beneficiary(beneficiary: BeneficiaryCreate, user: dict = Depends(require_admin)):
    existing = await db.beneficiaries.find_one({"hhid": beneficiary.hhid})
    if existing:
        raise HTTPException(status_code=400, detail="HHID already exists")
    
    now = datetime.now(timezone.utc).isoformat()
    beneficiary_doc = {
        "id": str(uuid.uuid4()),
        **beneficiary.model_dump(),
        "created_at": now,
        "updated_at": now
    }
    await db.beneficiaries.insert_one(beneficiary_doc)
    await log_audit(user, "CREATE", "beneficiaries", beneficiary_doc["id"])
    return BeneficiaryResponse(**beneficiary_doc)

@api_router.get("/beneficiaries", response_model=List[BeneficiaryResponse])
async def get_beneficiaries(
    barangay: Optional[str] = None,
    municipality: Optional[str] = None,
    province: Optional[str] = None,
    search: Optional[str] = None,
    user: dict = Depends(get_current_user)
):
    query = {}
    
    # Filter by user's assigned areas if not admin
    if user["role"] != UserRole.ADMIN and user.get("assigned_areas"):
        query["$or"] = [
            {"barangay": {"$in": user["assigned_areas"]}},
            {"municipality": {"$in": user["assigned_areas"]}},
            {"province": {"$in": user["assigned_areas"]}}
        ]
    
    if barangay:
        query["barangay"] = barangay
    if municipality:
        query["municipality"] = municipality
    if province:
        query["province"] = province
    if search:
        query["$or"] = [
            {"hhid": {"$regex": search, "$options": "i"}},
            {"first_name": {"$regex": search, "$options": "i"}},
            {"last_name": {"$regex": search, "$options": "i"}},
            {"pkno": {"$regex": search, "$options": "i"}}
        ]
    
    beneficiaries = await db.beneficiaries.find(query, {"_id": 0}).to_list(1000)
    return [BeneficiaryResponse(**b) for b in beneficiaries]

@api_router.get("/beneficiaries/{beneficiary_id}", response_model=BeneficiaryResponse)
async def get_beneficiary(beneficiary_id: str, user: dict = Depends(get_current_user)):
    beneficiary = await db.beneficiaries.find_one({"id": beneficiary_id}, {"_id": 0})
    if not beneficiary:
        raise HTTPException(status_code=404, detail="Beneficiary not found")
    return BeneficiaryResponse(**beneficiary)

@api_router.put("/beneficiaries/{beneficiary_id}", response_model=BeneficiaryResponse)
async def update_beneficiary(beneficiary_id: str, update: BeneficiaryUpdate, user: dict = Depends(require_admin)):
    beneficiary = await db.beneficiaries.find_one({"id": beneficiary_id}, {"_id": 0})
    if not beneficiary:
        raise HTTPException(status_code=404, detail="Beneficiary not found")
    
    update_data = {k: v for k, v in update.model_dump().items() if v is not None}
    update_data["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    for field, new_value in update_data.items():
        if field != "updated_at" and beneficiary.get(field) != new_value:
            await log_audit(user, "UPDATE", "beneficiaries", beneficiary_id, field, beneficiary.get(field), new_value)
    
    await db.beneficiaries.update_one({"id": beneficiary_id}, {"$set": update_data})
    updated = await db.beneficiaries.find_one({"id": beneficiary_id}, {"_id": 0})
    return BeneficiaryResponse(**updated)

@api_router.delete("/beneficiaries/{beneficiary_id}")
async def delete_beneficiary(beneficiary_id: str, user: dict = Depends(require_admin)):
    result = await db.beneficiaries.delete_one({"id": beneficiary_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Beneficiary not found")
    await log_audit(user, "DELETE", "beneficiaries", beneficiary_id)
    return {"message": "Beneficiary deleted"}

# Redemption Routes
@api_router.post("/redemptions", response_model=RedemptionResponse)
async def create_redemption(redemption: RedemptionCreate, user: dict = Depends(get_current_user)):
    now = datetime.now(timezone.utc).isoformat()
    redemption_doc = {
        "id": str(uuid.uuid4()),
        **redemption.model_dump(),
        "recorded_by": user["id"],
        "created_at": now,
        "updated_at": now
    }
    await db.redemptions.insert_one(redemption_doc)
    await log_audit(user, "CREATE", "redemptions", redemption_doc["id"])
    return RedemptionResponse(**redemption_doc)

@api_router.get("/redemptions", response_model=List[RedemptionResponse])
async def get_redemptions(
    beneficiary_id: Optional[str] = None,
    hhid: Optional[str] = None,
    frm_period: Optional[str] = None,
    user: dict = Depends(get_current_user)
):
    query = {}
    if beneficiary_id:
        query["beneficiary_id"] = beneficiary_id
    if hhid:
        query["hhid"] = hhid
    if frm_period:
        query["frm_period"] = frm_period
    
    redemptions = await db.redemptions.find(query, {"_id": 0}).to_list(1000)
    return [RedemptionResponse(**r) for r in redemptions]

@api_router.put("/redemptions/{redemption_id}", response_model=RedemptionResponse)
async def update_redemption(redemption_id: str, update: RedemptionUpdate, user: dict = Depends(get_current_user)):
    redemption = await db.redemptions.find_one({"id": redemption_id}, {"_id": 0})
    if not redemption:
        raise HTTPException(status_code=404, detail="Redemption not found")
    
    update_data = {k: v for k, v in update.model_dump().items() if v is not None}
    update_data["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    for field, new_value in update_data.items():
        if field != "updated_at" and redemption.get(field) != new_value:
            await log_audit(user, "UPDATE", "redemptions", redemption_id, field, redemption.get(field), new_value)
    
    await db.redemptions.update_one({"id": redemption_id}, {"$set": update_data})
    updated = await db.redemptions.find_one({"id": redemption_id}, {"_id": 0})
    return RedemptionResponse(**updated)

@api_router.delete("/redemptions/{redemption_id}")
async def delete_redemption(redemption_id: str, user: dict = Depends(require_admin)):
    result = await db.redemptions.delete_one({"id": redemption_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Redemption not found")
    await log_audit(user, "DELETE", "redemptions", redemption_id)
    return {"message": "Redemption deleted"}

# NES Routes
@api_router.post("/nes", response_model=NESResponse)
async def create_nes(nes: NESCreate, user: dict = Depends(get_current_user)):
    now = datetime.now(timezone.utc).isoformat()
    nes_doc = {
        "id": str(uuid.uuid4()),
        **nes.model_dump(),
        "recorded_by": user["id"],
        "created_at": now,
        "updated_at": now
    }
    await db.nes.insert_one(nes_doc)
    await log_audit(user, "CREATE", "nes", nes_doc["id"])
    return NESResponse(**nes_doc)

@api_router.get("/nes", response_model=List[NESResponse])
async def get_nes_records(
    beneficiary_id: Optional[str] = None,
    hhid: Optional[str] = None,
    frm_period: Optional[str] = None,
    user: dict = Depends(get_current_user)
):
    query = {}
    if beneficiary_id:
        query["beneficiary_id"] = beneficiary_id
    if hhid:
        query["hhid"] = hhid
    if frm_period:
        query["frm_period"] = frm_period
    
    nes_records = await db.nes.find(query, {"_id": 0}).to_list(1000)
    return [NESResponse(**n) for n in nes_records]

@api_router.put("/nes/{nes_id}", response_model=NESResponse)
async def update_nes(nes_id: str, update: NESUpdate, user: dict = Depends(get_current_user)):
    nes = await db.nes.find_one({"id": nes_id}, {"_id": 0})
    if not nes:
        raise HTTPException(status_code=404, detail="NES record not found")
    
    update_data = {k: v for k, v in update.model_dump().items() if v is not None}
    update_data["updated_at"] = datetime.now(timezone.utc).isoformat()
    
    for field, new_value in update_data.items():
        if field != "updated_at" and nes.get(field) != new_value:
            await log_audit(user, "UPDATE", "nes", nes_id, field, nes.get(field), new_value)
    
    await db.nes.update_one({"id": nes_id}, {"$set": update_data})
    updated = await db.nes.find_one({"id": nes_id}, {"_id": 0})
    return NESResponse(**updated)

@api_router.delete("/nes/{nes_id}")
async def delete_nes(nes_id: str, user: dict = Depends(require_admin)):
    result = await db.nes.delete_one({"id": nes_id})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="NES record not found")
    await log_audit(user, "DELETE", "nes", nes_id)
    return {"message": "NES record deleted"}

# Audit Trail Routes
@api_router.get("/audit-logs", response_model=List[AuditLogResponse])
async def get_audit_logs(
    module: Optional[str] = None,
    user_id: Optional[str] = None,
    limit: int = Query(default=100, le=1000),
    user: dict = Depends(require_admin)
):
    query = {}
    if module:
        query["module"] = module
    if user_id:
        query["user_id"] = user_id
    
    logs = await db.audit_logs.find(query, {"_id": 0}).sort("timestamp", -1).to_list(limit)
    return [AuditLogResponse(**log) for log in logs]

# Dashboard Stats
@api_router.get("/dashboard/stats")
async def get_dashboard_stats(user: dict = Depends(get_current_user)):
    # Build query based on user's assigned areas
    beneficiary_query = {}
    if user["role"] != UserRole.ADMIN and user.get("assigned_areas"):
        beneficiary_query["$or"] = [
            {"barangay": {"$in": user["assigned_areas"]}},
            {"municipality": {"$in": user["assigned_areas"]}},
            {"province": {"$in": user["assigned_areas"]}}
        ]
    
    total_beneficiaries = await db.beneficiaries.count_documents(beneficiary_query)
    total_redemptions = await db.redemptions.count_documents({})
    total_nes = await db.nes.count_documents({})
    
    # Get current month stats
    current_month = datetime.now().strftime("%B %Y")
    month_redemptions = await db.redemptions.count_documents({"frm_period": current_month})
    month_nes = await db.nes.count_documents({"frm_period": current_month})
    
    # Attendance rates for current month
    present_redemptions = await db.redemptions.count_documents({"frm_period": current_month, "attendance": "present"})
    present_nes = await db.nes.count_documents({"frm_period": current_month, "attendance": "present"})
    
    stats = {
        "total_beneficiaries": total_beneficiaries,
        "total_redemptions": total_redemptions,
        "total_nes": total_nes,
        "current_month": current_month,
        "month_redemptions": month_redemptions,
        "month_nes": month_nes,
        "redemption_attendance_rate": round((present_redemptions / month_redemptions * 100) if month_redemptions > 0 else 0, 1),
        "nes_attendance_rate": round((present_nes / month_nes * 100) if month_nes > 0 else 0, 1)
    }
    
    if user["role"] == UserRole.ADMIN:
        pending_users = await db.users.count_documents({"status": UserStatus.PENDING})
        stats["pending_users"] = pending_users
    
    return stats

# Create initial admin
@api_router.post("/auth/setup-admin")
async def setup_admin():
    existing = await db.users.find_one({"role": UserRole.ADMIN})
    if existing:
        raise HTTPException(status_code=400, detail="Admin already exists")
    
    admin = {
        "id": str(uuid.uuid4()),
        "email": "admin@wgp.gov.ph",
        "name": "System Admin",
        "password": hash_password("admin123"),
        "role": UserRole.ADMIN,
        "status": UserStatus.APPROVED,
        "assigned_areas": [],
        "created_at": datetime.now(timezone.utc).isoformat()
    }
    await db.users.insert_one(admin)
    return {"message": "Admin created", "email": "admin@wgp.gov.ph", "password": "admin123"}

@api_router.get("/")
async def root():
    return {"message": "Walang Gutom Program API"}

app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
