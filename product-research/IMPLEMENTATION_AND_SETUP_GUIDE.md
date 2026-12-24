# IBM Maximo Application Suite — Implementation & Setup Guide

## 1. Architecture & Deployment Model
- MAS 8/9 deploys on **Red Hat OpenShift Container Platform (OCP)** (cloud or on-prem) using the official `ibm-mas/cli` and `ibm-mas/ansible-devops` Ansible collections.
- Core prerequisites: OpenShift cluster, MongoDB, IBM Suite License Service (SLS), Db2 / Oracle / SQL Server database for Manage, and identity provider (LDAP/SAML/OIDC).

## 2. Phased Implementation Plan
1. **Phase 1 — Infrastructure & MAS Core Setup:** Provision OCP, install MAS Core + Manage + Mobile via `mas install` / Ansible, configure Organization/Site/ItemSet/CompanySet structure.
2. **Phase 2 — Data Governance & Migration:** Standardize Asset/Location hierarchies, Failure Codes (Problem-Cause-Remedy), Classifications, Job Plans, and Inventory; load via MIF/OSLC REST or Maximo Data Loader.
3. **Phase 3 — Automation & Integration:** Configure Object Structures (`MXAPIASSET`, `MXAPIWODETAIL`), generate API keys, build Automation Scripts (deployed with `vscode-autoscript-deploy` / `@naviam/maximo-dev-tools`), and wire ERP/GIS/SCADA integrations.
4. **Phase 4 — Mobile, UAT & Go-Live:** Configure Maximo Mobile offline sync, run end-to-end UAT across planners/technicians/storeroom clerks, and cut over by site.

## Verified Sources
- https://ibm-maximo-dev.github.io/maximo-restapi-documentation/apihome/apihome
- https://github.com/ibm-mas/ansible-devops
- https://github.com/fmscor/maximo-api-cookbook