# 03 · Creating and updating work orders

**Goal:** create a work order, update it, and approve it, all through the API.

> Tested on: Maximo Manage 9.0 (sandbox with the Maximo demo data)

Every call in this recipe writes to Manage. Run it in a non-production environment.

## Create

```http
POST https://<workspace>.manage.<instance>.<domain>/maximo/api/os/mxapiwodetail?lean=1
apikey: <your-api-key>
Content-Type: application/json
properties: wonum,status,href

{
  "siteid": "BEDFORD",
  "description": "Inspect pump vibration",
  "assetnum": "11430",
  "worktype": "CM"
}
```

For example: `https://main.manage.inst1.apps.example.com/maximo/api/os/mxapiwodetail?lean=1`

Below is what your Postman should look like before you click the blue **Send** button. Pasting the URL fills the **Params** tab for you:

![Postman Params tab for the create request, with lean set to 1](../images/postman-create-workorder-params.png)

Add the `apikey`, `Content-Type` and `properties` headers on the **Headers** tab:

![Postman Headers tab for the create request, with apikey, Content-Type and properties](../images/postman-create-workorder-headers.png)

Then set the body to **raw** and **JSON**:

![Postman POST request to /maximo/api/os/mxapiwodetail with a raw JSON body for a new work order](../images/postman-create-workorder-body.png)

A **201 Created** means the work order exists. The `properties` header asks Maximo to send back the fields you list:

```json
{
  "wonum": "1204",
  "status": "WAPPR",
  "status_description": "Waiting on approval",
  "href": "https://<workspace>.manage.<instance>.<domain>/maximo/api/os/mxapiwodetail/_QkVERk9SRC8xMjA0"
}
```

(Trimmed. You also get the `_collectionref` links from [recipe 02](02-querying.md).)

Without the `properties` header you still get a 201, but the body is empty. The new record's URL is in the `Location` response header instead.

Keep the `href`. Every call below goes to that work order's URL, shown as `<href>`.

## Update

POST to the record's `href` with `x-method-override: PATCH`. Send only the fields you're changing:

```http
POST <href>?lean=1
apikey: <your-api-key>
Content-Type: application/json
x-method-override: PATCH

{
  "description": "Inspect pump vibration and alignment",
  "wopriority": 2
}
```

For example: `https://main.manage.inst1.apps.example.com/maximo/api/os/mxapiwodetail/_QkVERk9SRC8xMjA0?lean=1`

In Postman, the method stays **POST**. The **Params** tab shows `lean`:

![Postman Params tab for the update request, with lean set to 1](../images/postman-update-workorder-params.png)

The **Headers** tab swaps `properties` for `x-method-override: PATCH`:

![Postman Headers tab for the update request, with apikey, Content-Type and x-method-override set to PATCH](../images/postman-update-workorder-headers.png)

And the body holds only the fields you're changing:

![Postman POST request to the work order's href with a raw JSON body changing description and wopriority](../images/postman-update-workorder-body.png)

A **204 No Content** means it worked. There's no body. To see the result, GET the `href`, or add a `properties` header to the PATCH: then you get a **200** with the fields you listed instead of the 204.

## Approve

In the UI you'd open the work order, click **Change Status**, pick the **New Status**, add a **Memo** and click **OK**. Through the API, `action=wsmethod:changeStatus` does the same job:

```http
POST <href>?lean=1&action=wsmethod:changeStatus
apikey: <your-api-key>
Content-Type: application/json
x-method-override: PATCH

{
  "status": "APPR",
  "memo": "Approved through the API"
}
```

For example: `https://main.manage.inst1.apps.example.com/maximo/api/os/mxapiwodetail/_QkVERk9SRC8xMjA0?lean=1&action=wsmethod:changeStatus`

In Postman, the **Params** tab now shows `action` next to `lean`:

![Postman Params tab for the approve request, with lean set to 1 and action set to wsmethod:changeStatus](../images/postman-approve-workorder-params.png)

The headers are the same as the update:

![Postman Headers tab for the approve request, with apikey, Content-Type and x-method-override set to PATCH](../images/postman-approve-workorder-headers.png)

And the body carries the new status and the memo:

![Postman POST request with changeStatus and a raw JSON body setting status to APPR with a memo](../images/postman-approve-workorder-body.png)

Another **204**. Reading the work order back shows `"status": "APPR"` and `"status_description": "Approved"`.

In Postman these are **03a Create work order**, **03b Update work order** and **03c Approve work order**. Run them in order. 03a saves the new work order's URL in the collection variable `woHref`, so 03b and 03c go to the work order you just created. If 03a fails, it clears `woHref`, and 03b and 03c stop with a message instead of changing an older work order. The asset comes from the collection variable `assetnum` (`11430` in the demo data). Change it along with `siteid`.

### What `wsmethod:changeStatus` means

A normal update (the PATCH above) only writes field values, like typing in a field and clicking **Save**. `wsmethod` runs one of Manage's own actions on the record instead, and `changeStatus` is the action behind **Change Status**.

The URL says which work order. The body holds the dialog's fields:

| Change Status dialog | Body field |
|---|---|
| New Status | `status` |
| Status Date | `date` (optional; leave it out and Manage uses the current time) |
| Memo | `memo` (optional) |

Manage's status rules still apply. Moving a completed work order back to WAPPR returned a 400: `BMXAA4678E - Work Order ... has COMP status. Cannot be unapproved.` Each change adds a row to the status history, with your memo.

## Gotchas

- **`changeStatus` vs patching `status`.** On the Manage 9.0 sandbox, a plain PATCH with `"status": "APPR"` also approved the work order and wrote a status history row. Only `changeStatus` saved the memo on that row. Use `changeStatus` so the history shows why the status changed.
- **Without `x-method-override: PATCH` the action fails.** A plain POST to `?action=wsmethod:changeStatus` returned a 500: `BMXAA1649E - A programming error resulted in a null pointer exception.` The status didn't change.
- **A typo in the method name** returns a 400: `BMXAA9372E - The action method ... was not found. Fix the name of the action to point to the right method name.`
- **A status date earlier than the last change is refused.** `BMXAA4673E - The status change date cannot be earlier than the date of the last status change.`
- **No site, no work order.** Leave `siteid` out of the create and you get a 400: `BMXAA4153E - null is not a valid site`. Send `siteid` in the payload, or make sure the user's default site is set.
- **Approved work orders can lock the plan.** On the sandbox's default settings, adding plan labor after approval returned a 400: `BMXAA4606E - Work plan labor editing not enabled for Work Order ... which has a status of APPR`. Which statuses allow plan edits can differ by environment, so check yours. If it's locked, build the plan while the work order is still WAPPR.
- **The `href` host may not be the one you called.** Maximo builds the `href` from its own URL settings. Behind a proxy or a non-standard port it can point at a host or port you can't reach. On the sandbox it dropped the port, and calls to the `href` as returned failed. If that happens, keep the path (from `/maximo/...`) and put your own host in front. The Postman collection does this for you.
