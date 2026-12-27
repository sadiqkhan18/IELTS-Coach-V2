from app.services.writing_catalog import ACADEMIC_TASK1, GENERAL_TASK1, TASK2, get_writing_catalog, get_writing_task
from app.services.writing_examiner_service import analyze_writing_draft


def test_phase06_catalog_has_required_original_content() -> None:
    catalog = get_writing_catalog()
    assert len(ACADEMIC_TASK1) == 15
    assert len(GENERAL_TASK1) == 10
    assert len(TASK2) == 30
    assert catalog["counts"] == {"academic_task1": 15, "general_task1": 10, "task2": 30}
    assert get_writing_task("academic-chart-01")["visual_data"]["labels"] == ["Bus", "Car", "Bicycle", "Rail"]
    assert all(item["source"].startswith("IELTS-Coach") for item in catalog["academic_task1"] + catalog["general_task1"] + catalog["task2"])


def test_phase06_annotations_keep_issue_identity_and_unicode_offsets() -> None:
    response = "I has a café. People is happy."
    result = analyze_writing_draft("task2", "academic", "Discuss the topic.", response, revision=12)
    assert result["offset_encoding"] == "unicode_code_points"
    assert result["annotations"]
    for annotation in result["annotations"]:
        assert annotation["issue_id"]
        assert annotation["source"] == "deterministic_surface_rule"
        assert response[annotation["start"]:annotation["end"]] == annotation["original"]

