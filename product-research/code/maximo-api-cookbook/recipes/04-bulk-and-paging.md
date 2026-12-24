# 04 · Bulk loads and paging

**Goal:** send many records in one call, and read a large result set page by page.

> Tested on: Maximo Manage 9.0 (sandbox with the Maximo demo data)

The bulk calls write to Manage. Run them in a non-production environment.

## Bulk create

Send a JSON array instead of a single object, and add `x-method-override: BULK`:

```http
POST https://<workspace>.manage.<instance>.<domain>/maximo/api/os/mxapiasset?lean=1
apikey: <your-api-key>
Content-Type: application/json
x-method-override: BULK

[
  { "assetnum": "API-001",
    "siteid": "BEDFORD",
    "description": "Test pump 1"
  },
  { "assetnum": "API-002",
    "siteid": "BEDFORD",
    "description": "Test pump 2"
  },
  { "assetnum": "API-003",
    "siteid": "BEDFORD",
    "description": "Test pump 3"
  }
]
```

For example: `https://main.manage.inst1.apps.example.com/maximo/api/os/mxapiasset?lean=1`

Below is what your Postman should look like before you click the blue **Send** button. Add the `x-method-override: BULK` header on the **Headers** tab:

![Postman Headers tab for the bulk request, with apikey, Content-Type and x-method-override set to BULK](../images/postman-bulk-create-headers.png)

And put the array in the body, set to **raw** and **JSON**:

![Postman POST request to /maximo/api/os/mxapiasset with a raw JSON array of three assets](../images/postman-bulk-create-body.png)

The call itself returns **200 OK**, even when some records fail. The body has one entry per record, in the order you sent them, and each entry has its own status in `_responsemeta`. Here I sent the second record with `"siteid": "NOSITE"`, a site that doesn't exist:

```json
[
  { "_responsemeta": {
      "status": "201",
      "Location": "https://<host>/maximo/oslc/os/mxapiasset/_QVBJLTAwMS9CRURGT1JE"
    }
  },
  { "_responsedata": {
      "Error": {
        "reasonCode": "BMXAA4153E",
        "message": "BMXAA4153E - NOSITE is not a valid site. ...",
        "statusCode": "400"
      }
    },
    "_responsemeta": {
      "status": "400"
    }
  },
  { "_responsemeta": {
      "status": "201",
      "Location": "https://<host>/maximo/oslc/os/mxapiasset/_QVBJLTAwMy9CRURGT1JE"
    }
  }
]
```

(Trimmed.) Records 1 and 3 were created. Record 2 wasn't, and the other two didn't roll back.

## Bulk update

Same header, same URL. Wrap each record's changes in `_data`, and point at the record with `_meta`:

```http
POST https://<workspace>.manage.<instance>.<domain>/maximo/api/os/mxapiasset?lean=1
apikey: <your-api-key>
Content-Type: application/json
x-method-override: BULK

[
  { "_data": {
      "description": "Test pump 1 (updated)"
    },
    "_meta": {
      "uri": "<href of API-001>",
      "method": "PATCH",
      "patchtype": "MERGE"
    }
  },
  { "_data": {
      "description": "Test pump 3 (updated)"
    },
    "_meta": {
      "uri": "<href of API-003>",
      "method": "PATCH",
      "patchtype": "MERGE"
    }
  }
]
```

- `_data` holds only the fields you're changing.
- `uri` is the record's `href`: the `Location` from the bulk create, or the `href` from a query.
- `method: PATCH` with `patchtype: MERGE` updates the record in place.

Each entry comes back with `"status": "204"` when it worked.

## Paging

Ask for one page at a time with `oslc.pageSize`, and add `collectioncount=1` to get the totals:

```http
GET https://<workspace>.manage.<instance>.<domain>/maximo/api/os/mxapiasset?lean=1&oslc.select=assetnum,description,status&oslc.where=siteid="BEDFORD"&oslc.orderBy=%2Bassetnum&oslc.pageSize=100&collectioncount=1
apikey: <your-api-key>
```

For example: `https://main.manage.inst1.apps.example.com/maximo/api/os/mxapiasset?lean=1&oslc.select=assetnum,description,status&oslc.where=siteid="BEDFORD"&oslc.orderBy=%2Bassetnum&oslc.pageSize=100&collectioncount=1`

In Postman, the **Params** tab lists each part:

![Postman Params tab for the paging request, with lean, oslc.select, oslc.where, oslc.orderBy, oslc.pageSize and collectioncount](../images/postman-page-assets-params.png)

The paging details are in `responseInfo`:

```json
{
  "member": [
    { "assetnum": "1001" }
  ],
  "responseInfo": {
    "totalCount": 538,
    "totalPages": 6,
    "pagenum": 1,
    "nextPage": {
      "href": "https://<host>/maximo/api/os/mxapiasset?pageno=2&..."
    }
  }
}
```

(Trimmed. `member` holds the page's 100 records, starting at asset 1001.)

- `oslc.pageSize` sets how many records come back per page.
- `collectioncount=1` adds `totalCount` and `totalPages`. Without it you still get `nextPage` and `pagenum`, just not the totals.
- `nextPage.href` is the next page's URL, with your query already in it. Keep calling it until `nextPage` isn't there. From page 2 on there's also a `previousPage`.

On my sandbox, BEDFORD had 538 assets (the demo data plus a few test assets): five pages of 100 and a last page of 38, with no `nextPage` on page 6.

In Postman these are **04a Bulk create assets**, **04b Page through assets** and **04c Next page**. 04b saves `nextPage` in the collection variable `nextPage`. Send 04c again and again to walk the pages. When there's no next page, 04c stops with a message.

## Gotchas

- **A 200 doesn't mean everything worked.** A bulk call returns 200 even when records fail. Check every entry's `_responsemeta.status`.
- **A 400 for the whole call means the payload itself is broken.** Keys need double quotes: `"assetnum": "API-001"`, not `assetnum: "API-001"`. With unquoted keys the whole call failed with a 400 and `BMXAA9233E - An error occurred when the JSON data was parsed`, and nothing was created. A bad record, by contrast, still gets a 200 with its own 400 inside.
- **Bulk create isn't an upsert.** Send a record that already exists and its entry fails with `BMXAA4129E - The record for Site=BEDFORD, Asset=API-001 already exists`. Run **04a** twice and you'll see it. To change existing records, use the bulk update shape.
- **The `href` host may not be the one you called.** The `Location` in each bulk entry can point at a host or port you can't reach, the same as in [recipe 03](03-create-update-workorder.md). Keep the path and put your own host in front before you use it as a `uri`.
- **Sort when you page.** Add an `oslc.orderBy` on a field that's unique for what you're reading (here `assetnum` within one site), so each page picks up where the last one ended.
