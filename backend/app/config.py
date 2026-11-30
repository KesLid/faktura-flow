from functools import lru_cache
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "FakturaFlow API"
    app_env: str = "development"
    database_url: str = "sqlite:///./fakturaflow_dev.db"
    cors_origins: str = "http://localhost:5173,http://localhost:8080,https://keslid.github.io"
    seed_demo_data: bool = True

    # IMAP configuration (optional — demo inbox used when host/credentials are empty)
    imap_host: str = ""
    imap_port: int = 993
    imap_username: str = ""
    imap_password: str = ""
    imap_folder: str = "INBOX"
    imap_subject_filter: str = "faktura"

    # Optional external Google Sheets / automation webhook
    sheets_webhook_url: str = ""

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def imap_configured(self) -> bool:
        return bool(self.imap_host and self.imap_username and self.imap_password)


@lru_cache
def get_settings() -> Settings:
    return Settings()
