"""Explainable 4-Factor Risk Engine implementing deterministic weighted scoring and factor breakdown.

Formula:
    R = 0.35(Threat Likelihood) + 0.30(Asset Criticality) + 0.20(Impact) + 0.15(Detection Confidence)
"""

from typing import Any
import yaml
from pathlib import Path

from app.core.config import settings
from app.schemas.risk import RiskBreakdown, RiskFactorDetail, RiskScoreResponse
from app.schemas.telemetry import NormalizedEvent


class RiskEngine:
    """Computes transparent, inspectable risk scores for correlated incident cases."""

    def __init__(self, asset_inventory_path: str = "data/policies/asset_criticality_inventory.yaml") -> None:
        self.asset_inventory_path = asset_inventory_path
        self._asset_cache: dict[str, dict[str, Any]] = {}
        self._load_asset_inventory()

    def _load_asset_inventory(self) -> None:
        """Load asset criticality definitions from YAML into memory cache."""
        path = Path(self.asset_inventory_path)
        if not path.exists():
            return

        try:
            with open(path, "r", encoding="utf-8") as f:
                data = yaml.safe_load(f)
                if data and "assets" in data:
                    for asset in data["assets"]:
                        if "host_id" in asset:
                            self._asset_cache[asset["host_id"].lower()] = asset
                        if "ip_address" in asset:
                            self._asset_cache[asset["ip_address"]] = asset
        except Exception:
            # Fallback to empty cache on error
            self._asset_cache = {}

    def get_asset_criticality(self, host_id: str | None, ip_address: str | None) -> tuple[float, str]:
        """Look up asset criticality score (0-100) and rationale from inventory."""
        target = None
        if host_id and host_id.lower() in self._asset_cache:
            target = self._asset_cache[host_id.lower()]
        elif ip_address and ip_address in self._asset_cache:
            target = self._asset_cache[ip_address]

        if target:
            score = float(target.get("criticality_score", 50.0))
            role = target.get("role", "Known Business Asset")
            tier = target.get("criticality_tier", "MEDIUM")
            return score, f"Asset '{target.get('hostname', host_id)}' ({role}) classified as {tier} ({score}/100)."

        return 50.0, f"Unregistered asset '{host_id or ip_address or 'Unknown'}'; default baseline criticality applied (50/100)."

    def calculate_threat_likelihood(self, events: list[NormalizedEvent]) -> tuple[float, str]:
        """Compute threat likelihood based on detection severities and event burst volume."""
        if not events:
            return 10.0, "No telemetry events present; minimal baseline likelihood."

        # Severity is rated 1-10; map maximum severity to 0-100 base
        max_sev = max(e.severity for e in events)
        avg_sev = sum(e.severity for e in events) / len(events)
        base_score = (max_sev * 0.7 + avg_sev * 0.3) * 10.0

        # Frequency modifier (burst of multiple events raises likelihood)
        freq_bonus = min(len(events) * 3.0, 20.0)
        final_score = min(base_score + freq_bonus, 100.0)

        explanation = (
            f"Evaluated {len(events)} correlated event(s). Max severity was {max_sev}/10 "
            f"with an average of {avg_sev:.1f}/10, yielding {final_score:.1f}/100 likelihood."
        )
        return round(final_score, 1), explanation

    def calculate_impact(self, events: list[NormalizedEvent]) -> tuple[float, str]:
        """Compute operational impact based on event categorization and threat indicators."""
        high_impact_types = {
            "ransomware": (95.0, "Ransomware / File Encryption activity detected"),
            "credential_dumping": (85.0, "Credential Harvesting / LSASS memory access"),
            "privilege_escalation": (80.0, "Unauthorized administrator privilege escalation"),
            "lateral_movement": (75.0, "Internal network lateral movement / remote service creation"),
            "c2_communication": (75.0, "External Command & Control (C2) beaconing"),
            "persistence": (70.0, "Persistence mechanism (registry run key / scheduled task)"),
            "logon_failure": (40.0, "Authentication brute-force or logon failures"),
        }

        max_impact = 30.0
        reason = "Standard system telemetry with moderate operational risk."

        for event in events:
            ev_type = event.event_type.lower()
            for key, (impact_val, impact_desc) in high_impact_types.items():
                if key in ev_type:
                    if impact_val > max_impact:
                        max_impact = impact_val
                        reason = impact_desc

        return max_impact, reason

    def calculate_detection_confidence(self, events: list[NormalizedEvent]) -> tuple[float, str]:
        """Compute detection confidence based on multi-source confirmation (Wazuh + Suricata)."""
        sources = {e.source_type.lower() for e in events}
        has_endpoint = any("wazuh" in s or "sysmon" in s or "osquery" in s for s in sources)
        has_network = any("suricata" in s or "zeek" in s for s in sources)

        if has_endpoint and has_network:
            return 95.0, "Cross-domain correlation confirmed across Endpoint (Wazuh/Sysmon) and Network (Suricata)."
        elif has_endpoint:
            return 80.0, "Single-source endpoint behavioral and rule-based confirmation."
        elif has_network:
            return 75.0, "Single-source network signature detection."

        return 60.0, "Heuristic or preliminary detection confidence."

    def evaluate_incident_risk(
        self,
        events: list[NormalizedEvent],
        primary_host_id: str | None = None,
        primary_ip: str | None = None,
    ) -> RiskScoreResponse:
        """Compute complete 4-factor explainable risk score R in [0, 100]."""
        # 1. Likelihood
        likelihood_score, likelihood_exp = self.calculate_threat_likelihood(events)
        w_likelihood = settings.WEIGHT_LIKELIHOOD
        w_likelihood_contrib = likelihood_score * w_likelihood

        # 2. Criticality
        criticality_score, criticality_exp = self.get_asset_criticality(primary_host_id, primary_ip)
        w_criticality = settings.WEIGHT_CRITICALITY
        w_criticality_contrib = criticality_score * w_criticality

        # 3. Impact
        impact_score, impact_exp = self.calculate_impact(events)
        w_impact = settings.WEIGHT_IMPACT
        w_impact_contrib = impact_score * w_impact

        # 4. Confidence
        confidence_score, confidence_exp = self.calculate_detection_confidence(events)
        w_confidence = settings.WEIGHT_CONFIDENCE
        w_confidence_contrib = confidence_score * w_confidence

        # Composite Score: R
        composite = round(
            w_likelihood_contrib + w_criticality_contrib + w_impact_contrib + w_confidence_contrib,
            1,
        )
        composite = min(max(composite, 0.0), 100.0)

        # Severity categorization
        if composite >= 80.0:
            tier = "CRITICAL"
        elif composite >= 60.0:
            tier = "HIGH"
        elif composite >= 40.0:
            tier = "MEDIUM"
        else:
            tier = "LOW"

        breakdown = RiskBreakdown(
            threat_likelihood=RiskFactorDetail(
                score=likelihood_score,
                weight=w_likelihood,
                weighted_contribution=round(w_likelihood_contrib, 1),
                explanation=likelihood_exp,
            ),
            asset_criticality=RiskFactorDetail(
                score=criticality_score,
                weight=w_criticality,
                weighted_contribution=round(w_criticality_contrib, 1),
                explanation=criticality_exp,
            ),
            impact=RiskFactorDetail(
                score=impact_score,
                weight=w_impact,
                weighted_contribution=round(w_impact_contrib, 1),
                explanation=impact_exp,
            ),
            confidence=RiskFactorDetail(
                score=confidence_score,
                weight=w_confidence,
                weighted_contribution=round(w_confidence_contrib, 1),
                explanation=confidence_exp,
            ),
        )

        return RiskScoreResponse(
            composite_score=composite,
            severity_tier=tier,
            breakdown=breakdown,
        )


risk_engine = RiskEngine()
