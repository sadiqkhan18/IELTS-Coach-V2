from app.routers.health import readiness_check


class FakeDatabase:
    def execute(self, _query: object) -> object:
        return object()


def test_readiness_check_uses_a_read_only_database_probe() -> None:
    response = readiness_check(FakeDatabase())

    assert response.status == "ready"
    assert response.database == "postgresql"
