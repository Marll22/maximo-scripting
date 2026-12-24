#
# MCPUTILS.SYSPROP -- system property read/write.
#
# Deployed with the shared prelude prepended (see _prelude.py).
# Gated on PROPMAINT.MCPSYSPROP: properties belong to the System Properties app,
# not to Database Configuration, so a Database Configuration grant does not
# silently confer property write.
#
#   GET  ?action=get&name=       one property: definition + effective value
#   GET  ?action=list&filter=    property names matching a substring
#   POST ?action=set&name=&value= set the GLOBAL value, then live-refresh it
#
# Closes a real gap: the DMMAXPROP object structure returns no rows on this
# instance, so there is otherwise no property read/write path over MCP at all.
#
# MAXPROP holds the definition; MAXPROPVALUE holds per-server values (the row
# with a null SERVERNAME is the global one). A property whose LIVEREFRESH flag
# is 0 does NOT take effect until a restart -- that is reported, never hidden.
#
from psdi.mbo import SqlFormat


def _prop_set(name=None, like=None):
    prop_set = _mx().getMboSet("MAXPROP", _ui())
    if name is not None:
        sqlf = SqlFormat("propname = :1")
        sqlf.setObject(1, "MAXPROP", "PROPNAME", name)
        prop_set.setWhere(sqlf.format())
    elif like is not None:
        sqlf = SqlFormat("upper(propname) like :1")
        sqlf.setObject(1, "MAXPROP", "PROPNAME", "%" + like.upper() + "%")
        prop_set.setWhere(sqlf.format())
    prop_set.setOrderBy("PROPNAME")
    return prop_set


def _describe(prop):
    values = []
    value_set = prop.getMboSet("MAXPROPVALUE")
    value = value_set.moveFirst()
    while value is not None:
        server = value.getString("SERVERNAME")
        values.append({
            "serverName": ("%s" % server) if server else None,
            "scope": "global" if not server else "server",
            "value": "%s" % value.getString("PROPVALUE"),
        })
        value = value_set.moveNext()
    effective = None
    try:
        effective = "%s" % _mx().getProperty(prop.getString("PROPNAME"))
    except:
        effective = None
    return {
        "propName": "%s" % prop.getString("PROPNAME"),
        "description": "%s" % prop.getString("DESCRIPTION"),
        "effectiveValue": effective,
        "liveRefresh": bool(prop.getBoolean("LIVEREFRESH")),
        "onlineChanges": bool(prop.getBoolean("ONLINECHANGES")),
        "secureProperty": bool(prop.getBoolean("SECURELEVEL") == "SECURE"),
        "userDefined": bool(prop.getBoolean("USERDEFINED")),
        "values": values,
    }


def _get():
    raw = request.getQueryParam("name")
    if raw is None or ("%s" % raw).strip() == "":
        raise ValueError("missing_parameter: 'name' is required")
    name = ("%s" % raw).strip()
    prop_set = None
    try:
        prop_set = _prop_set(name=name)
        prop = prop_set.moveFirst()
        if prop is None:
            return {"found": False, "propName": name}
        result = _describe(prop)
        result["found"] = True
        return result
    finally:
        _close(prop_set)


def _list():
    raw = request.getQueryParam("filter")
    like = None
    if raw is not None and ("%s" % raw).strip() != "":
        like = ("%s" % raw).strip()
    prop_set = None
    try:
        prop_set = _prop_set(like=like)
        names = []
        prop = prop_set.moveFirst()
        count = 0
        while prop is not None and count < 500:
            names.append("%s" % prop.getString("PROPNAME"))
            prop = prop_set.moveNext()
            count = count + 1
        return {"filter": like, "count": len(names), "truncated": count >= 500,
                "propNames": names}
    finally:
        _close(prop_set)


def _set():
    raw_name = request.getQueryParam("name")
    raw_value = request.getQueryParam("value")
    if raw_name is None or ("%s" % raw_name).strip() == "":
        raise ValueError("missing_parameter: 'name' is required")
    if raw_value is None:
        raise ValueError("missing_parameter: 'value' is required")
    name = ("%s" % raw_name).strip()
    new_value = "%s" % raw_value

    prop_set = None
    try:
        prop_set = _prop_set(name=name)
        prop = prop_set.moveFirst()
        if prop is None:
            return {"updated": False, "reason": "not_found", "propName": name,
                    "message": "no MAXPROP row named %s -- this tool does not "
                               "create properties" % name}
        before = _describe(prop)

        # Locate (or create) the GLOBAL value row -- the one with no SERVERNAME.
        value_set = prop.getMboSet("MAXPROPVALUE")
        target = None
        value = value_set.moveFirst()
        while value is not None:
            if not value.getString("SERVERNAME"):
                target = value
                break
            value = value_set.moveNext()
        if target is None:
            target = value_set.add()
            target.setValue("PROPNAME", name)
        target.setValue("PROPVALUE", new_value)
        prop_set.save()

        # Live-refresh just the property cache -- far cheaper than a full reload.
        refreshed = False
        try:
            _mx().reloadMaximoCache("MAXPROP", False)
            refreshed = True
        except:
            refreshed = False

        after = _describe(prop)
        return {
            "updated": True,
            "propName": name,
            "previousValue": before.get("effectiveValue"),
            "newValue": after.get("effectiveValue"),
            "requestedValue": new_value,
            "liveRefresh": after.get("liveRefresh"),
            "propertyCacheReloaded": refreshed,
            "restartRequired": not after.get("liveRefresh"),
            "note": ("value is live" if after.get("liveRefresh")
                     else "LIVEREFRESH is off for this property -- the new value "
                          "does NOT take effect until the server is restarted"),
        }
    finally:
        _close(prop_set)


run({
    "get": (("GET",), _get),
    "list": (("GET",), _list),
    "set": (("POST",), _set),
})
