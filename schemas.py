import datetime
from typing import Optional

from pydantic import BaseModel, EmailStr


# ========== AUTH ==========
class UserRegister(BaseModel):
    email: str
    password: str
    first_name: str
    last_name: str
    phone: Optional[str] = None


class UserLogin(BaseModel):
    email: str
    password: str


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    id: int
    email: str
    first_name: str
    last_name: str
    phone: Optional[str] = None
    role: str
    tickets: int
    is_active: bool
    created_at: datetime.datetime

    class Config:
        from_attributes = True


# ========== AUCTIONS ==========
class AuctionCreate(BaseModel):
    title: str
    category: str
    description: Optional[str] = None
    image_url: Optional[str] = None
    images: Optional[str] = None
    year: Optional[int] = None
    fuel: Optional[str] = None
    km: Optional[str] = None
    engine: Optional[str] = None
    transmission: Optional[str] = None
    color: Optional[str] = None
    power: Optional[str] = None
    location: Optional[str] = None
    seller: Optional[str] = None
    start_price: float
    badge: Optional[str] = "new"
    end_date: datetime.datetime


class AuctionUpdate(BaseModel):
    title: Optional[str] = None
    category: Optional[str] = None
    description: Optional[str] = None
    image_url: Optional[str] = None
    images: Optional[str] = None
    year: Optional[int] = None
    fuel: Optional[str] = None
    km: Optional[str] = None
    engine: Optional[str] = None
    transmission: Optional[str] = None
    color: Optional[str] = None
    power: Optional[str] = None
    location: Optional[str] = None
    seller: Optional[str] = None
    start_price: Optional[float] = None
    badge: Optional[str] = None
    end_date: Optional[datetime.datetime] = None
    status: Optional[str] = None


class AuctionOut(BaseModel):
    id: int
    title: str
    category: str
    description: Optional[str] = None
    image_url: Optional[str] = None
    images: Optional[str] = None
    year: Optional[int] = None
    fuel: Optional[str] = None
    km: Optional[str] = None
    engine: Optional[str] = None
    transmission: Optional[str] = None
    color: Optional[str] = None
    power: Optional[str] = None
    location: Optional[str] = None
    seller: Optional[str] = None
    start_price: float
    current_price: float
    bid_count: int
    status: str
    badge: Optional[str] = None
    end_date: datetime.datetime
    created_at: datetime.datetime

    class Config:
        from_attributes = True


# ========== BIDS ==========
class BidCreate(BaseModel):
    auction_id: int
    amount: float


class BidOut(BaseModel):
    id: int
    user_id: int
    auction_id: int
    amount: float
    created_at: datetime.datetime
    user_name: Optional[str] = None
    auction_title: Optional[str] = None

    class Config:
        from_attributes = True


# ========== TICKETS ==========
class TicketPackageOut(BaseModel):
    id: int
    name: str
    ticket_count: int
    price: float
    description: Optional[str] = None
    is_popular: bool
    is_premium: bool

    class Config:
        from_attributes = True


class TicketPurchaseCreate(BaseModel):
    package_id: int


class TicketPurchaseOut(BaseModel):
    id: int
    user_id: int
    package_id: int
    tickets_bought: int
    amount_paid: float
    created_at: datetime.datetime

    class Config:
        from_attributes = True


# ========== ADMIN STATS ==========
class AdminStats(BaseModel):
    total_users: int
    total_auctions: int
    active_auctions: int
    total_bids: int
    total_revenue: float
    total_tickets_sold: int
