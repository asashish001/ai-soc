"""Pydantic v2 schemas for normalized endpoint and network telemetry events."""

from datetime import datetime
from typing import Any
from pydantic import BaseModel, ConfigDict, Field


class NormalizedEvent(BaseModel):
    """Normalized security telemetry event conforming to the AI-SOC common event schema."""

    model_config = ConfigDict(extra="ignore", populate_by_name=True)

    raw_log_id: str = Field(..., description="Unique event pointer to the raw OpenSearch document")
    timestamp: datetime = Field(..., description="UTC timestamp of original event occurrence")
    source_type: str = Field(..., description="Collector source (e.g., wazuh, suricata, sysmon, osquery)")
    event_type: str = Field(..., description="Normalized category (e.g., process_creation, network_flow, logon_failure)")
    severity: int = Field(default=3, ge=1, le=10, description="Normalized severity rating on 1-10 scale")

    # Correlated entity descriptors
    host_id: str = Field(..., description="Hostname or unique agent ID of target machine")
    user: str | None = Field(default=None, description="Username or user principal associated with event")
    src_ip: str | None = Field(default=None, description="Source IP address")
    dest_ip: str | None = Field(default=None, description="Destination IP address")
    src_port: int | None = Field(default=None, description="Source port")
    dest_port: int | None = Field(default=None, description="Destination port")

    # Threat context
    rule_id: str | None = Field(default=None, description="Detection rule ID (e.g. Wazuh rule 5710, Suricata SID)")
    mitre_technique_id: str | None = Field(default=None, description="Mapped MITRE ATT&CK ID (e.g. T1059.001)")
    description: str = Field(..., description="Human-readable event message or rule description")

    # Original raw payload
    raw_payload: dict[str, Any] = Field(default_factory=dict, description="Complete un-flattened raw log JSON")
