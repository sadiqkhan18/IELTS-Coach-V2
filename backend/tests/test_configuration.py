from app.config import Settings


def test_development_configuration_keeps_local_cors_aliases() -> None:
    settings = Settings(app_env="development", frontend_url="http://localhost:5173")

    assert "http://127.0.0.1:5173" in settings.cors_origins


def test_production_configuration_restricts_cors_to_deployed_origin() -> None:
    settings = Settings(app_env="production", frontend_url="https://ielts.example.com", secret_key="long-production-secret")

    assert settings.cors_origins == ["https://ielts.example.com"]
    settings.validate_production()


def test_production_configuration_rejects_default_secret() -> None:
    settings = Settings(
        app_env="production",
        frontend_url="https://ielts.example.com",
        secret_key="local-development-only-change-me",
    )

    try:
        settings.validate_production()
    except ValueError as exc:
        assert "SECRET_KEY" in str(exc)
    else:
        raise AssertionError("Unsafe production secret was accepted")
