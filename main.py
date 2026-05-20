import datetime
import json
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, Depends, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import HTMLResponse, FileResponse
from sqlalchemy import select, func, desc
from sqlalchemy.ext.asyncio import AsyncSession

from config import settings
from database import get_db, init_db, async_session
from models import User, Auction, Bid, TicketPackage, TicketPurchase, UserRole, AuctionStatus
from schemas import (
    UserRegister, UserLogin, Token, UserOut,
    AuctionCreate, AuctionUpdate, AuctionOut,
    BidCreate, BidOut,
    TicketPackageOut, TicketPurchaseCreate, TicketPurchaseOut,
    AdminStats,
)
from auth import hash_password, verify_password, create_access_token, get_current_user, get_admin_user
from seed import seed_data


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    async with async_session() as db:
        await seed_data(db)
    yield


app = FastAPI(title="TURBOBID.MD API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==================== AUTH ====================

@app.post("/api/auth/register", response_model=Token)
async def register(data: UserRegister, db: AsyncSession = Depends(get_db)):
    existing = await db.execute(select(User).where(User.email == data.email))
    if existing.scalar_one_or_none():
        raise HTTPException(status_code=400, detail="Email-ul este deja înregistrat")

    user = User(
        email=data.email,
        hashed_password=hash_password(data.password),
        first_name=data.first_name,
        last_name=data.last_name,
        phone=data.phone,
        tickets=1,  # Free ticket on registration
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)

    token = create_access_token({"sub": str(user.id)})
    return Token(access_token=token)


@app.post("/api/auth/login", response_model=Token)
async def login(data: UserLogin, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).where(User.email == data.email))
    user = result.scalar_one_or_none()
    if not user or not verify_password(data.password, user.hashed_password):
        raise HTTPException(status_code=401, detail="Email sau parolă incorectă")

    token = create_access_token({"sub": str(user.id)})
    return Token(access_token=token)


@app.get("/api/auth/me", response_model=UserOut)
async def get_me(user: User = Depends(get_current_user)):
    return user


# ==================== AUCTIONS ====================

@app.get("/api/auctions", response_model=list[AuctionOut])
async def list_auctions(
    category: Optional[str] = None,
    search: Optional[str] = None,
    status: Optional[str] = "active",
    sort: Optional[str] = "ending",
    db: AsyncSession = Depends(get_db),
):
    query = select(Auction)
    if category and category != "all":
        query = query.where(Auction.category == category)
    if status:
        query = query.where(Auction.status == status)
    if search:
        query = query.where(Auction.title.ilike(f"%{search}%"))
    if sort == "ending":
        query = query.order_by(Auction.end_date.asc())
    elif sort == "price-asc":
        query = query.order_by(Auction.current_price.asc())
    elif sort == "price-desc":
        query = query.order_by(Auction.current_price.desc())
    elif sort == "popular":
        query = query.order_by(Auction.bid_count.desc())
    else:
        query = query.order_by(Auction.created_at.desc())

    result = await db.execute(query)
    return result.scalars().all()


@app.get("/api/auctions/{auction_id}", response_model=AuctionOut)
async def get_auction(auction_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Auction).where(Auction.id == auction_id))
    auction = result.scalar_one_or_none()
    if not auction:
        raise HTTPException(status_code=404, detail="Licitația nu a fost găsită")
    return auction


@app.get("/api/auctions/{auction_id}/bids", response_model=list[BidOut])
async def get_auction_bids(auction_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Bid).where(Bid.auction_id == auction_id).order_by(desc(Bid.amount)).limit(20)
    )
    bids = result.scalars().all()
    out = []
    for b in bids:
        user_result = await db.execute(select(User).where(User.id == b.user_id))
        user = user_result.scalar_one_or_none()
        out.append(BidOut(
            id=b.id, user_id=b.user_id, auction_id=b.auction_id,
            amount=b.amount, created_at=b.created_at,
            user_name=f"{user.first_name} {user.last_name[0]}." if user else "Anonim",
        ))
    return out


# ==================== BIDDING ====================

@app.post("/api/bids", response_model=BidOut)
async def place_bid(data: BidCreate, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    # Check tickets
    if user.tickets <= 0:
        raise HTTPException(status_code=400, detail="Nu ai bilete suficiente. Cumpără bilete pentru a participa.")

    # Check auction
    result = await db.execute(select(Auction).where(Auction.id == data.auction_id))
    auction = result.scalar_one_or_none()
    if not auction:
        raise HTTPException(status_code=404, detail="Licitația nu a fost găsită")
    if auction.status.value != "active":
        raise HTTPException(status_code=400, detail="Licitația nu mai este activă")
    if data.amount <= auction.current_price:
        raise HTTPException(status_code=400, detail=f"Oferta trebuie să fie mai mare de €{auction.current_price:,.0f}")

    # Deduct ticket
    user.tickets -= 1

    # Update auction
    auction.current_price = data.amount
    auction.bid_count += 1

    # Create bid
    bid = Bid(user_id=user.id, auction_id=data.auction_id, amount=data.amount)
    db.add(bid)
    await db.commit()
    await db.refresh(bid)

    return BidOut(
        id=bid.id, user_id=bid.user_id, auction_id=bid.auction_id,
        amount=bid.amount, created_at=bid.created_at,
        user_name=f"{user.first_name} {user.last_name[0]}.",
        auction_title=auction.title,
    )


# ==================== TICKETS ====================

@app.get("/api/tickets/packages", response_model=list[TicketPackageOut])
async def list_ticket_packages(db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(TicketPackage).order_by(TicketPackage.price))
    return result.scalars().all()


@app.post("/api/tickets/purchase", response_model=TicketPurchaseOut)
async def purchase_tickets(
    data: TicketPurchaseCreate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(TicketPackage).where(TicketPackage.id == data.package_id))
    package = result.scalar_one_or_none()
    if not package:
        raise HTTPException(status_code=404, detail="Pachetul nu a fost găsit")

    # Add tickets to user
    user.tickets += package.ticket_count

    # Record purchase
    purchase = TicketPurchase(
        user_id=user.id,
        package_id=package.id,
        tickets_bought=package.ticket_count,
        amount_paid=package.price,
    )
    db.add(purchase)
    await db.commit()
    await db.refresh(purchase)
    return purchase


@app.get("/api/user/bids", response_model=list[BidOut])
async def get_user_bids(user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(
        select(Bid).where(Bid.user_id == user.id).order_by(desc(Bid.created_at))
    )
    bids = result.scalars().all()
    out = []
    for b in bids:
        auction_result = await db.execute(select(Auction).where(Auction.id == b.auction_id))
        auction = auction_result.scalar_one_or_none()
        out.append(BidOut(
            id=b.id, user_id=b.user_id, auction_id=b.auction_id,
            amount=b.amount, created_at=b.created_at,
            auction_title=auction.title if auction else "N/A",
        ))
    return out


# ==================== ADMIN ====================

@app.get("/api/admin/stats", response_model=AdminStats)
async def admin_stats(admin: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db)):
    users_count = (await db.execute(select(func.count(User.id)))).scalar() or 0
    auctions_count = (await db.execute(select(func.count(Auction.id)))).scalar() or 0
    active_auctions = (await db.execute(
        select(func.count(Auction.id)).where(Auction.status == AuctionStatus.ACTIVE)
    )).scalar() or 0
    bids_count = (await db.execute(select(func.count(Bid.id)))).scalar() or 0
    revenue = (await db.execute(select(func.coalesce(func.sum(TicketPurchase.amount_paid), 0)))).scalar() or 0
    tickets_sold = (await db.execute(select(func.coalesce(func.sum(TicketPurchase.tickets_bought), 0)))).scalar() or 0

    return AdminStats(
        total_users=users_count,
        total_auctions=auctions_count,
        active_auctions=active_auctions,
        total_bids=bids_count,
        total_revenue=float(revenue),
        total_tickets_sold=int(tickets_sold),
    )


@app.get("/api/admin/users", response_model=list[UserOut])
async def admin_list_users(admin: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(User).order_by(desc(User.created_at)))
    return result.scalars().all()


@app.put("/api/admin/users/{user_id}/tickets")
async def admin_set_tickets(
    user_id: int, tickets: int = Query(...),
    admin: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=404, detail="Utilizator negăsit")
    user.tickets = tickets
    await db.commit()
    return {"message": f"Bilete actualizate la {tickets}"}


@app.post("/api/admin/auctions", response_model=AuctionOut)
async def admin_create_auction(
    data: AuctionCreate,
    admin: User = Depends(get_admin_user),
    db: AsyncSession = Depends(get_db),
):
    auction = Auction(
        title=data.title, category=data.category,
        description=data.description, image_url=data.image_url, images=data.images,
        year=data.year, fuel=data.fuel, km=data.km, engine=data.engine,
        transmission=data.transmission, color=data.color, power=data.power,
        location=data.location, seller=data.seller,
        start_price=data.start_price, current_price=data.start_price,
        badge=data.badge, end_date=data.end_date,
        status=AuctionStatus.ACTIVE,
    )
    db.add(auction)
    await db.commit()
    await db.refresh(auction)
    return auction


@app.put("/api/admin/auctions/{auction_id}", response_model=AuctionOut)
async def admin_update_auction(
    auction_id: int, data: AuctionUpdate,
    admin: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Auction).where(Auction.id == auction_id))
    auction = result.scalar_one_or_none()
    if not auction:
        raise HTTPException(status_code=404, detail="Licitația nu a fost găsită")

    for field, value in data.model_dump(exclude_unset=True).items():
        setattr(auction, field, value)

    await db.commit()
    await db.refresh(auction)
    return auction


@app.delete("/api/admin/auctions/{auction_id}")
async def admin_delete_auction(
    auction_id: int,
    admin: User = Depends(get_admin_user), db: AsyncSession = Depends(get_db),
):
    result = await db.execute(select(Auction).where(Auction.id == auction_id))
    auction = result.scalar_one_or_none()
    if not auction:
        raise HTTPException(status_code=404, detail="Licitația nu a fost găsită")
    await db.delete(auction)
    await db.commit()
    return {"message": "Licitația a fost ștearsă"}


# ==================== SERVE ADMIN PANEL ====================

@app.get("/admin", response_class=HTMLResponse)
@app.get("/admin/{path:path}", response_class=HTMLResponse)
async def serve_admin(path: str = ""):
    admin_file = Path(__file__).parent / "admin" / "index.html"
    if admin_file.exists():
        return FileResponse(admin_file)
    return HTMLResponse("<h1>Admin panel not found</h1>", status_code=404)


# ==================== SERVE FRONTEND ====================

# Mount static files for the frontend
frontend_dir = Path(__file__).parent / "static"
if frontend_dir.exists():
    app.mount("/static", StaticFiles(directory=str(frontend_dir)), name="static")


@app.get("/", response_class=HTMLResponse)
async def serve_frontend():
    index_file = Path(__file__).parent / "static" / "index.html"
    if index_file.exists():
        return FileResponse(index_file)
    return HTMLResponse("<h1>TURBOBID.MD API</h1><p>API docs: <a href='/docs'>/docs</a></p>")
