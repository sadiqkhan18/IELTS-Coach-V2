"""Typed, research-only Writing Task 2 score-estimation contract."""

from typing import Literal

from pydantic import BaseModel, Field, model_validator


WritingResearchStatus = Literal["AVAILABLE", "NOT_ENOUGH_EVIDENCE", "UNSUPPORTED", "PROCESSING_FAILED"]
WritingValidationStatus = Literal["CONDITIONAL_RESEARCH_ONLY", "WEAK", "NOT_VALIDATED"]
WritingUncertaintyStatus = Literal["NOT_VALIDATED", "NOT_ENOUGH_EVIDENCE"]


class WritingScoreResearchResponse(BaseModel):
    assessment_status: WritingResearchStatus
    estimated_writing_score: float | None = Field(default=None, ge=0.0, le=9.0)
    score_scale: str = "publisher-labelled Writing Task 2 overall_band on 0.0-9.0 in 0.5 increments"
    model_version: str
    target_definition: Literal["overall_band"] = "overall_band"
    task_type: Literal["task2"] = "task2"
    dataset_label_source: str
    validation_status: WritingValidationStatus
    uncertainty_status: WritingUncertaintyStatus
    research_only: Literal[True] = True
    limitations: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def enforce_research_safety(self) -> "WritingScoreResearchResponse":
        if self.assessment_status == "AVAILABLE" and self.estimated_writing_score is None:
            raise ValueError("AVAILABLE writing research responses require an estimated score")
        if self.assessment_status != "AVAILABLE" and self.estimated_writing_score is not None:
            raise ValueError("non-available writing research responses must not contain a fabricated score")
        if self.task_type != "task2":
            raise ValueError("the Phase 05 model is restricted to Writing Task 2")
        return self
