# Policy: POL-002 Privileged Commands and Script Execution Standard

## Policy Identification
* **Policy ID**: `POL-002`
* **Version**: `1.4`
* **Effective Date**: `2026-03-01`
* **Classification**: Internal Security Standard

## Scope
Applies to all Windows and Linux workstations and servers managed within the corporate Active Directory domain.

## Core Mandates
1. **Clause POL-002-C1 (Encoded Scripting Restrictions)**: Execution of base64-encoded PowerShell commands (`powershell.exe -enc`, `-EncodedCommand`) or obfuscated command interpreters (`cmd.exe /c certutil -decode`) on standard user workstations is strictly prohibited without prior authorization from the Lead SysAdmin.
2. **Clause POL-002-C2 (Credential Dumping Protection)**: Any attempt to access LSASS process memory (`lsass.exe`), read SAM database hives, or execute known credential-harvesting binaries (Mimikatz, procdump) must be treated as a confirmed Tier-3 (`HIGH`) security incident requiring immediate host isolation.
3. **Clause POL-002-C3 (Approved Administrative Tools)**: Legitimate administrative maintenance scripts must run from designated directories (`C:\IT_Admin\Scripts`) and be cryptographically signed by the internal enterprise code-signing certificate.
