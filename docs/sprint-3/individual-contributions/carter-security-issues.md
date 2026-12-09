# Carter Security Issues

## Purpose

This document summarizes the three highest-priority security concerns identified during
the review of Niner Skills Quest. It uses the McCumber Cube to organize each finding
by security goal and affected system area.

## Priority Security Findings

| Component | Security Concern | McCumbers cube dimensions | Evidence/Impact | Mitigation | Priority |
|---|---|---|---|---|---|
| **API server**<br>`server/api.mjs` | **Missing authentication and account isolation** | **Confidentiality**<br>**Integrity**<br>Processing, Storage, Transmission | Every API request uses a hard-coded demo student ID. GET, POST, and DELETE operations do not verify identity or ownership. | Require authenticated sessions or tokens, derive identity from verified server-side credentials, and enforce ownership checks for every database operation. | 🔴 **CRITICAL** |
| **API and database configuration** | **Unprotected API and database traffic** | **Confidentiality**<br>**Integrity**<br>Transmission, Storage | The API uses plain HTTP on port 3001, and the database configuration does not explicitly require TLS. Traffic and credentials could be exposed or altered. | Enable HTTPS, require PostgreSQL TLS with certificate validation, and restrict network access between the API and database. | 🟠 **HIGH** |
| **JSON request parser**<br>`server/api.mjs:16-20` | **Unbounded request bodies can exhaust memory** | **Availability**<br>**Integrity**<br>Processing, Storage, Transmission | `readJson` accumulates every request chunk into memory without a size limit or upload timeout. Oversized or repeated requests could cause memory exhaustion and service disruption. | Add a maximum request-size limit, reject excess content early, and implement request timeouts and rate limiting. | 🟠 **HIGH** |