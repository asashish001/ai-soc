"""Pydantic v2 schemas for the Explainable 4-Factor Risk Engine."""

from pydantic import BaseModel, ConfigDict, Field


class RiskFactorDetail(BaseModel):
    """Detailed score and explanation for an individual risk factor."""

    model_config = ConfigDict(extra="forbid")

    score: float = Field(..., ge=0.0, le=100.0, description="Normalized score from 0 to 100")
    weight: float = Field(..., ge=0.0, le=1.0, description="Formula weight applied to this factor")
    weighted_contribution: float = Field(..., ge=0.0, le=100.0, description="Contribution to composite score")
    explanation: str = Field(..., description="Human-readable explanation of why this factor received its score")


class RiskBreakdown(BaseModel):
    """Explainable 4-factor risk breakdown structure."""

    model_config = ConfigDict(extra="forbid")

    threat_likelihood: RiskFactorDetail
    asset_criticality: RiskFactorDetail
    impact: RiskFactorDetail
    confidence: RiskFactorDetail


class RiskScoreResponse(BaseModel):
    """Composite risk calculation result and categorization."""

    model_config = ConfigDict(extra="forbid")

    composite_score: float = Field(..., ge=0.0, le=100.0, description="Final composite risk score R in [0, 100]")
    severity_tier: str = Field(..., description="Verbal priority tier (LOW, MEDIUM, HIGH, CRITICAL)")
    formula: str = Field(
        default="R = 0.35(Likelihood) + 0.30(Criticality) + 0.20(Impact) + 0.15(Confidence)",
        description="Applied mathematical formulation",
    )
    breakdown: RiskBreakdown
