# Policy: POL-001 Remote Access & Authentication Standard

## Policy Identification
* **Policy ID**: `POL-001`
* **Version**: `2.1`
* **Effective Date**: `2026-01-15`
* **Classification**: Internal Security Standard

## Scope
Applies to all employees, contractors, and external vendors accessing corporate networks, VPN endpoints, and cloud identity resources.

## Core Mandates
1. **Clause POL-001-C1 (Mandatory MFA)**: All external remote access connections, including VPN gateways, Microsoft 365, and web admin consoles, must require phishing-resistant Multi-Factor Authentication (MFA).
2. **Clause POL-001-C2 (Impossible Travel & Anomaly Threshold)**: Any concurrent logins for the same user account from geographical locations separated by greater than 500 miles within a 60-minute window constitute an anomalous authentication event and must trigger immediate session revocation.
3. **Clause POL-001-C3 (Unauthorized Remote Access Tools)**: The unauthorized installation or execution of remote access software (including AnyDesk, TeamViewer, LogMeIn, and ngrok tunnels) on corporate endpoints is strictly prohibited. Detection of these tools without an active IT change ticket constitutes an active policy violation.
