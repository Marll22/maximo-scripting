# Maximo API Cookbook

Practical, copy-and-run recipes for the IBM Maximo REST/JSON API, for Maximo Manage on IBM Maximo Application Suite (MAS).

> **Work in progress.** Recipes go up one at a time, each tested on Maximo Manage first. Watch or star the repo to follow along.

Each recipe states the goal, the request, a sample response and the gotchas I've run into. Every request is also in the Postman collection, so you can try it without writing code.

## Who this is for

- Integration developers and Maximo admins starting with the REST API
- Functional consultants and analysts who want to pull or check data without waiting on a developer
- Non-technical team members: start with the [plain-English glossary](glossary.md)

## Recipes

| # | Recipe | What you'll learn | Status |
|---|---|---|---|
| 01 | [Authentication and API keys](recipes/01-authentication.md) | Connecting to Manage with an API key, and checking who you are | Ready |
| 02 | [Querying records](recipes/02-querying.md) | `oslc.select`, `oslc.where`, `oslc.orderBy` and `lean=1` | Ready |
| 03 | [Creating and updating work orders](recipes/03-create-update-workorder.md) | POST, PATCH with `x-method-override`, and approving with `changeStatus` | Ready |
| 04 | [Bulk loads and paging](recipes/04-bulk-and-paging.md) | `x-method-override: BULK`, `oslc.pageSize` and following `nextPage` | Ready |

Each recipe gets its link here once it's tested and published.

## Quick start with Postman

New to Postman? Follow [Setting up Postman](docs/setting-up-postman.md) first.

1. Import `postman/maximo-api-cookbook.postman_collection.json` into Postman. Requests are added as each recipe is published.
2. Set the collection variables: `baseUrl` (e.g. `https://<workspace>.manage.<instance>.<domain>/maximo`) and `siteid` (`BEDFORD` for the demo data, or your own site).
3. Put your API key in a Postman environment as `apikey`.
4. Run **01 Who am I** first. If it returns your user, you're connected.
5. Then try **02 Query work orders** to see the work orders waiting for approval at your site.
6. **03a, 03b and 03c write to Manage**, so use a non-production environment. Set `assetnum` to an asset at your site, then run them in order: 03a creates a work order and saves its URL in `woHref`, 03b updates it and 03c approves it.
7. **04a also writes to Manage:** it bulk-creates three test assets and logs each record's status in the Postman console. Then run **04b Page through assets**, and send **04c Next page** again to walk the pages.

Never commit your API key. Keep it in a Postman environment or a local variable, not in the collection.

## Conventions

- Every recipe is written for Maximo Manage on MAS, and its "Tested on" line says where I ran it. Coming from Maximo 7.6? The [glossary](glossary.md) maps the terms, but don't assume the requests work as-is on 7.6.1.x.
- Examples use the Maximo demo data (site `BEDFORD`). Replace it with your own site (in Postman, the `siteid` variable).
- All requests use `lean=1`, which returns plain JSON without namespace prefixes and leaves empty fields out of the response.
- Object structures are the out-of-the-box ones (`MXAPIWODETAIL`, `MXAPIASSET`). In MAS, the user behind the API key needs object structure security grants for each one.
- Test in a non-production environment first.

## Reference

- [Maximo REST API documentation (IBM)](https://ibm-maximo-dev.github.io/maximo-restapi-documentation/overview/overview)

## About

Maintained by Fernando Corcuera, Principal Maximo Consultant at FMSC Consulting Ltd. Suggestions and corrections are welcome: open an issue.

© 2026 FMSC Consulting Ltd. Released under the [MIT License](LICENSE).

Not affiliated with or endorsed by IBM. Maximo is a trademark of IBM.
