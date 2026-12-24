# IBM Maximo Application Suite (MAS / Manage) — Product Overview & Architecture

**Target @Marll22 Repository:** `Marll22/maximo-scripting` (alongside `cli`, `ansible-devops`, `vscode-autoscript-deploy`, `maximo-api-client-public`, `Max_autoscripts`)
**Category:** Enterprise EAM / Asset Lifecycle Management Suite (Red Hat OpenShift containerized platform)
**Primary Industries:** Utilities, Energy, Transportation/Transit, Manufacturing, Oil & Gas, Government, Life Sciences

## 1. Core Architecture & Data Model
IBM Maximo Application Suite (MAS 8/9) runs on Red Hat OpenShift and unifies **Manage** (core EAM/CMMS), **Monitor** (IIoT/SCADA telemetry), **Health** (asset health scoring), **Predict** (ML predictive failure), **Visual Inspection**, and **Mobile**.

### Primary MBOs & Object Structures (Maximo Business Objects)
- **Multi-Org / Multi-Site Partitioning:** System -> Organization (`ORGID`) -> Site (`SITEID`) data isolation with shared item sets and company sets.
- **Work Management:** `WORKORDER` (`MXAPIWODETAIL` / `MXWO`), `JOBPLAN`, `PM` (Preventive Maintenance with time/meter/route triggers), `SR` (Service Requests), `WOACTIVITY`, `WPLABOR`, `WPMATERIAL`.
- **Assets & Locations:** `ASSET` (`MXAPIASSET`), `LOCATIONS` (`MXAPILOCATION`), parent-child hierarchies, linear assets, classifications/specifications (`CLASSSTRUCTURE`), and meters.
- **Inventory & Procurement:** `ITEM`, `INVENTORY`, `INVUSE`, `PR`, `PO`, `COMPANIES`, storerooms, rotating assets, and reorder routines.
- **Extensibility Layer:** Maximo Integration Framework (MIF), Object Structures, Automation Scripts (Jython/Python & JavaScript on Nashorn/GraalJS), Domains, and Application Designer.

## 2. Standout Differentiators for Nuvolo Bot to Study
1. **Metadata-Driven Live OpenAPI Generation:** `GET /maximo/oslc/oas?lean=1` (or `?os=MXAPIASSET`) dynamically generates OAS3 Swagger JSON straight from each instance's live Object Structures and custom fields.
2. **Automation Scripts Engine:** Event-driven server-side scripting (Object Launch Points, Attribute Launch Points, Action/Integration Launch Points) closely analogous to ServiceNow Business Rules & Script Includes.
3. **OSLC / Lean JSON REST API:** Rich query language (`oslc.where`, `oslc.select`, `oslc.orderBy`, `oslc.pageSize`, `lean=1`) and bulk operations.
4. **Enterprise DevOps / GitOps (`ibm-mas/cli`, `ansible-devops`, `vscode-autoscript-deploy`):** Full IaC and IDE deployment pipelines for MAS infrastructure and automation scripts.

## Verified Sources
- https://ibm-maximo-dev.github.io/maximo-restapi-documentation/oas
- https://ibm-maximo-dev.github.io/maximo-restapi-documentation/apihome/apihome
- https://developer.ibm.com/apis/catalog/maximo--maximo-manage-rest-api
- https://github.com/fmscor/maximo-api-cookbook