# IBM Maximo Application Suite — API & Integration Reference

## 1. API Roots & Discovery
- **API Home:** `GET /oslc` or `GET /api` (returns links to `systeminfo`, `whoami`, `products`, `members` for MMI).
- **Live OpenAPI 3.0 Spec:** `GET /maximo/oslc/oas?lean=1` (full spec) or `GET /maximo/oslc/oas?os=MXAPIASSET` (filtered by Object Structure).
- **Authentication:** API Keys (`apikey` header/query param), OAuth/OIDC (MAS), or `MAXAUTH` / session cookies.

## 2. Core Endpoints & Query Parameters
- **Object Structures:** `/oslc/os/mxapiwodetail`, `/oslc/os/mxapiasset`, `/oslc/os/mxapilocation`, `/oslc/os/mxapiinventory`, `/oslc/os/mxapisr`.
- **Query Params:** `lean=1`, `oslc.select=...`, `oslc.where=...`, `oslc.orderBy=...`, `oslc.pageSize=...`, `pageno=...`.
- **System & Script APIs:** `/oslc/systeminfo`, `/oslc/whoami`, `/oslc/products`, `/oslc/members`, `/oslc/script/<scriptname>`.

## 3. Collected Public Code & Postman Collections
Saved in `product-research/code/`:
- `code/maximo-api-cookbook/` — Full recipes (`01-authentication.md` through `04-bulk-and-paging.md`), glossary, and `postman/maximo-api-cookbook.postman_collection.json`.
- `code/openfn-language-maximo/` — Unpacked npm `@openfn/language-maximo@0.6.4` OpenFn adaptor source.
- `code/maximo-mcp-server-npm/` — Unpacked npm `@soumyaprasadrana/maximo-mcp-server@2.1.1` enterprise Maximo MCP server.

Forked in `@Marll22`: `maximo-scripting`, `cli`, `ansible-devops`, `vscode-autoscript-deploy`, `maximo-api-client-public`, `Max_autoscripts`.

## Verified Sources
- https://ibm-maximo-dev.github.io/maximo-restapi-documentation/oas
- https://ibm-maximo-dev.github.io/maximo-restapi-documentation/apihome/apihome
- https://github.com/fmscor/maximo-api-cookbook