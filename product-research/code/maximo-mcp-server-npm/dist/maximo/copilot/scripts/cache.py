#
# MCPUTILS.CACHE -- live Maximo cache reload (no Admin Mode, no restart).
#
# Deployed with the shared prelude prepended (see _prelude.py).
#
#   GET  ?action=reload          reload every safe cache (the expensive one)
#   GET  ?action=reloadone&name= reload a single named cache
#   GET  ?action=list            list the cache names this instance exposes
#
# Mirrors Maximo's own admin-mode reloadMaximoCache() ordering: the priority
# caches (properties, data dictionary, messages, MAXVARS) first, then the rest,
# skipping the ones that must never be live-reloaded.
#
# Supersedes the ungated MXKIT.RELOADCACHE helper.
#
SKIP = ["TENANTREG", "ADMINMODE", "MAXPROP", "MAXIMODD", "MAXIMOMLDD",
        "MAXMESSAGECACHE", "MAXVARS"]
PRIORITY = ["MAXPROP", "MAXIMODD", "MAXIMOMLDD", "MAXMESSAGECACHE", "MAXVARS"]


def _cache_names():
    names = []
    iterator = _mx().getMaximoCacheNames().iterator()
    while iterator.hasNext():
        names.append("%s" % iterator.next())
    return names


def _reload_one(name):
    try:
        _mx().reloadMaximoCache(name, False)
        return True
    except:
        return False


def _reload_all():
    reloaded = []
    failed = []
    for name in PRIORITY:
        if _reload_one(name):
            reloaded.append(name)
        else:
            failed.append(name)
    for name in _cache_names():
        if name in SKIP:
            continue
        if _reload_one(name):
            reloaded.append(name)
        else:
            failed.append(name)
    return {"reloadedCount": len(reloaded), "reloaded": reloaded,
            "failedCount": len(failed), "failed": failed}


def _reload_named():
    raw = request.getQueryParam("name")
    if raw is None or ("%s" % raw).strip() == "":
        raise ValueError("missing_parameter: 'name' is required for reloadone")
    name = ("%s" % raw).strip().upper()
    if name in ("TENANTREG", "ADMINMODE"):
        raise ValueError(
            "unsafe_cache: %s must never be live-reloaded" % name)
    return {"cache": name, "reloaded": _reload_one(name)}


run({
    "reload": (("GET", "POST"), _reload_all),
    "reloadone": (("GET", "POST"), _reload_named),
    "list": (("GET",), lambda: {"caches": sorted(_cache_names())}),
})
