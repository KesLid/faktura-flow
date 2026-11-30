from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.database import Base, SessionLocal, engine
from app.routers import automation, contractors, dashboard, inquiries, invoices
from app.seed import seed_initial_data


@asynccontextmanager
async def lifespan(_: FastAPI):
    Base.metadata.create_all(bind=engine)
    settings = get_settings()
    if settings.seed_demo_data:
        db = SessionLocal()
        try:
            seed_initial_data(db)
        finally:
            db.close()
    yield


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version="1.0.0",
        description="Aplikacja do automatyzacji faktur PDF z poczty, eksportu do arkuszy i CRM zapytań dla małych firm.",
        lifespan=lifespan,
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/api/health", tags=["health"])
    def healthcheck() -> dict[str, str]:
        return {"status": "ok", "service": "fakturaflow-api"}

    app.include_router(dashboard.router)
    app.include_router(invoices.router)
    app.include_router(inquiries.router)
    app.include_router(contractors.router)
    app.include_router(automation.router)

    return app


app = create_app()
