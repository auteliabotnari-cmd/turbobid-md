import datetime
import json

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select

from models import Auction, AuctionCategory, AuctionStatus, TicketPackage, User, UserRole
from auth import hash_password
from config import settings


async def seed_data(db: AsyncSession):
    # Check if data already exists
    result = await db.execute(select(Auction).limit(1))
    if result.scalar_one_or_none() is not None:
        return

    # Create admin user
    admin_exists = await db.execute(select(User).where(User.email == settings.ADMIN_EMAIL))
    if admin_exists.scalar_one_or_none() is None:
        admin = User(
            email=settings.ADMIN_EMAIL,
            hashed_password=hash_password(settings.ADMIN_PASSWORD),
            first_name="Admin",
            last_name="TurboBid",
            phone="+373 60 000 000",
            role=UserRole.ADMIN,
            tickets=999,
        )
        db.add(admin)

    # Create ticket packages
    packages = [
        TicketPackage(name="Starter", ticket_count=1, price=49, description="Acces la 1 licitație", is_popular=False, is_premium=False),
        TicketPackage(name="Turbo Pack", ticket_count=5, price=199, description="Acces la 5 licitații", is_popular=True, is_premium=False),
        TicketPackage(name="Mega Pack", ticket_count=15, price=499, description="Acces la 15 licitații", is_popular=False, is_premium=True),
    ]
    for p in packages:
        db.add(p)

    # Create auctions
    now = datetime.datetime.utcnow()
    auctions_data = [
        {
            "title": "BMW X5 M Sport 2022", "category": AuctionCategory.AUTO,
            "image_url": "https://images.unsplash.com/photo-1555215695-3004980ad54e?w=600&q=80",
            "images": json.dumps(["https://images.unsplash.com/photo-1555215695-3004980ad54e?w=600&q=80", "https://images.unsplash.com/photo-1549399542-7e3f8b79c341?w=600&q=80", "https://images.unsplash.com/photo-1580273916550-e323be2ae537?w=600&q=80"]),
            "year": 2022, "fuel": "Diesel", "km": "35,000 km", "engine": "3.0L", "transmission": "Automată",
            "color": "Negru Metalic", "power": "340 CP", "start_price": 35000, "current_price": 42500,
            "bid_count": 23, "location": "Chișinău", "seller": "AutoPremium SRL",
            "badge": "hot", "end_date": now + datetime.timedelta(days=2, hours=14),
            "description": "BMW X5 M Sport în stare impecabilă. Dotări complete: panoramic, head-up display, camera 360°, harman kardon, scaune ventilate."
        },
        {
            "title": "Mercedes-Benz E-Class 2023", "category": AuctionCategory.AUTO,
            "image_url": "https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=600&q=80",
            "images": json.dumps(["https://images.unsplash.com/photo-1618843479313-40f8afb4b4d8?w=600&q=80"]),
            "year": 2023, "fuel": "Hybrid", "km": "12,000 km", "engine": "2.0L", "transmission": "Automată",
            "color": "Alb Polar", "power": "313 CP", "start_price": 48000, "current_price": 55000,
            "bid_count": 31, "location": "Chișinău", "seller": "StarAuto Moldova",
            "badge": "new", "end_date": now + datetime.timedelta(days=1, hours=8),
            "description": "Mercedes-Benz E-Class AMG Line, dotări full. Interior din piele Nappa, sistem MBUX."
        },
        {
            "title": "Yamaha MT-09 2023", "category": AuctionCategory.MOTO,
            "image_url": "https://images.unsplash.com/photo-1558981806-ec527fa84c39?w=600&q=80",
            "images": json.dumps(["https://images.unsplash.com/photo-1558981806-ec527fa84c39?w=600&q=80"]),
            "year": 2023, "fuel": "Benzină", "km": "5,200 km", "engine": "890cc", "transmission": "6 viteze",
            "color": "Cyan Storm", "power": "119 CP", "start_price": 7500, "current_price": 8900,
            "bid_count": 15, "location": "Bălți", "seller": "MotoWorld",
            "badge": "hot", "end_date": now + datetime.timedelta(days=3, hours=6),
            "description": "Yamaha MT-09 în stare ca nouă. Motor CP3 triplu cilindru. Quickshifter, cruise control."
        },
        {
            "title": "John Deere 6130R Tractor", "category": AuctionCategory.TECH,
            "image_url": "https://images.unsplash.com/photo-1605338803155-f9b2e9983668?w=600&q=80",
            "images": json.dumps(["https://images.unsplash.com/photo-1605338803155-f9b2e9983668?w=600&q=80"]),
            "year": 2021, "fuel": "Diesel", "km": "1,200 ore", "engine": "4.5L", "transmission": "AutoPowr",
            "color": "Verde", "power": "130 CP", "start_price": 55000, "current_price": 68000,
            "bid_count": 8, "location": "Soroca", "seller": "AgroTech Moldova",
            "badge": "new", "end_date": now + datetime.timedelta(days=5, hours=12),
            "description": "John Deere 6130R cu transmisie AutoPowr. Cabină premium cu suspensie, GPS AutoTrac."
        },
        {
            "title": "Audi A6 Avant 2022", "category": AuctionCategory.AUTO,
            "image_url": "https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6?w=600&q=80",
            "images": json.dumps(["https://images.unsplash.com/photo-1606664515524-ed2f786a0bd6?w=600&q=80"]),
            "year": 2022, "fuel": "Diesel", "km": "28,000 km", "engine": "3.0L TDI", "transmission": "Automată",
            "color": "Gri Daytona", "power": "286 CP", "start_price": 40000, "current_price": 47800,
            "bid_count": 42, "location": "Chișinău", "seller": "Premium Motors",
            "badge": "ending", "end_date": now + datetime.timedelta(hours=4),
            "description": "Audi A6 Avant S-Line cu pachet complet. Matrix LED, virtual cockpit, Bang & Olufsen."
        },
        {
            "title": "Kawasaki Z900 2024", "category": AuctionCategory.MOTO,
            "image_url": "https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?w=600&q=80",
            "images": json.dumps(["https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?w=600&q=80"]),
            "year": 2024, "fuel": "Benzină", "km": "800 km", "engine": "948cc", "transmission": "6 viteze",
            "color": "Verde Kawasaki", "power": "125 CP", "start_price": 8000, "current_price": 9200,
            "bid_count": 18, "location": "Chișinău", "seller": "KawaDealer MD",
            "badge": "new", "end_date": now + datetime.timedelta(days=4, hours=2),
            "description": "Kawasaki Z900 aproape nouă. Display TFT color, riding modes, traction control."
        },
        {
            "title": "Mercedes Sprinter 316 CDI", "category": AuctionCategory.COMMERCIAL,
            "image_url": "https://images.unsplash.com/photo-1519003722824-194d4455a60c?w=600&q=80",
            "images": json.dumps(["https://images.unsplash.com/photo-1519003722824-194d4455a60c?w=600&q=80"]),
            "year": 2022, "fuel": "Diesel", "km": "45,000 km", "engine": "2.2L CDI", "transmission": "Automată",
            "color": "Alb", "power": "163 CP", "start_price": 27000, "current_price": 32000,
            "bid_count": 12, "location": "Bălți", "seller": "CommercialAuto",
            "badge": "hot", "end_date": now + datetime.timedelta(days=3, hours=18),
            "description": "Mercedes Sprinter 316 CDI furgon lung și înalt. Ideal pentru transport marfă."
        },
        {
            "title": "CAT 320 Excavator 2020", "category": AuctionCategory.TECH,
            "image_url": "https://images.unsplash.com/photo-1581094288338-2314dddb7ece?w=600&q=80",
            "images": json.dumps(["https://images.unsplash.com/photo-1581094288338-2314dddb7ece?w=600&q=80"]),
            "year": 2020, "fuel": "Diesel", "km": "3,400 ore", "engine": "7.0L", "transmission": "Hidraulică",
            "color": "Galben CAT", "power": "162 CP", "start_price": 80000, "current_price": 95000,
            "bid_count": 6, "location": "Cahul", "seller": "BuildTech SRL",
            "badge": "ending", "end_date": now + datetime.timedelta(hours=8),
            "description": "Caterpillar 320 GC excavator pe șenile. Sistem hidraulic de înaltă performanță."
        },
        {
            "title": "Tesla Model 3 Long Range", "category": AuctionCategory.AUTO,
            "image_url": "https://images.unsplash.com/photo-1560958089-b8a1929cea89?w=600&q=80",
            "images": json.dumps(["https://images.unsplash.com/photo-1560958089-b8a1929cea89?w=600&q=80"]),
            "year": 2023, "fuel": "Electric", "km": "15,000 km", "engine": "Dual Motor", "transmission": "Automată",
            "color": "Midnight Silver", "power": "366 CP", "start_price": 32000, "current_price": 38000,
            "bid_count": 35, "location": "Chișinău", "seller": "EcoDrive MD",
            "badge": "hot", "end_date": now + datetime.timedelta(days=1, hours=22),
            "description": "Tesla Model 3 Long Range AWD. Autopilot enhanced, autonomie 614km."
        },
        {
            "title": "Ducati Monster 937", "category": AuctionCategory.MOTO,
            "image_url": "https://images.unsplash.com/photo-1558981285-6f0c94958bb6?w=600&q=80",
            "images": json.dumps(["https://images.unsplash.com/photo-1558981285-6f0c94958bb6?w=600&q=80"]),
            "year": 2023, "fuel": "Benzină", "km": "3,100 km", "engine": "937cc", "transmission": "6 viteze",
            "color": "Roșu Ducati", "power": "111 CP", "start_price": 9800, "current_price": 11500,
            "bid_count": 21, "location": "Chișinău", "seller": "Ducati Moldova",
            "badge": "hot", "end_date": now + datetime.timedelta(days=1, hours=16),
            "description": "Ducati Monster 937+ cu suspensie Öhlins. Cornering ABS, launch control."
        },
    ]

    for data in auctions_data:
        auction = Auction(**data, status=AuctionStatus.ACTIVE)
        db.add(auction)

    await db.commit()
    print("Database seeded successfully!")
