#
# TEMPORARY provisioning bootstrap -- NOT a shipped utility.
#
# provision.ts generates this script from a template (filling in the token, mode
# and option-list placeholders below), deploys it, invokes it once, and DELETES
# it in a finally block. If you are reading this in a live system, provisioning
# failed to clean up: delete this script.
#
# The placeholder tokens are substituted globally, so do not mention them in
# prose anywhere in this file -- a stray occurrence would be rewritten too.
#
# WHY IT EXISTS
# -------------
# 1. Signature options must be written with the MBO API. Doing it over the
#    DMMAXAPPS object structure means PATCHing a child collection on an IBM app,
#    where the merge semantics are not a reliable pure append -- observed live:
#    a second child PATCH swapped rows instead of adding one. MboSet on SIGOPTION
#    is deterministic and touches exactly the row named.
# 2. It cannot be permission-gated the way the shipped utilities are: the script
#    handler denies an ungranted caller with HTTP 400 BMXAA0028E *before* the
#    script runs, so nothing gated can execute until a human grants the options
#    -- which is the very thing this script is bootstrapping.
#
# COMPENSATING CONTROLS, since this one is ungated:
#   - it exists for seconds and is deleted in a finally block;
#   - it requires a single-use random token generated per provisioning run;
#   - the option list is baked into the source, so a caller cannot choose targets;
#   - it refuses to delete any option outside our own name prefixes, so an IBM
#     row can never be removed through it (prefix allowlist is baked in too).
#
from psdi.server import MXServer
from psdi.mbo import SqlFormat

TOKEN = "__TOKEN__"
MODE = "__MODE__"
# [(app, optionname, description), ...] -- baked in, not caller-supplied.
OPTIONS = __OPTIONS__

# Prefixes this run is permitted to delete -- baked in, never caller-supplied.
ALLOWED_PREFIXES = __PREFIXES__


def _mx():
    return MXServer.getMXServer()


def _ui():
    try:
        return request.getUserInfo()
    except:
        return userInfo


def _close(mbo_set):
    if mbo_set is not None:
        try:
            mbo_set.cleanup()
            mbo_set.close()
        except:
            pass


def _jstr(value):
    text = "%s" % value
    out = []
    for ch in text:
        if ch == '"':
            out.append('\\"')
        elif ch == "\\":
            out.append("\\\\")
        elif ch in "\n\r\t":
            out.append(" ")
        else:
            out.append(ch)
    return '"' + "".join(out) + '"'


def _jval(value):
    if value is None:
        return "null"
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, (int, long, float)):
        return "%s" % value
    if isinstance(value, (list, tuple)):
        return "[" + ",".join([_jval(v) for v in value]) + "]"
    if isinstance(value, dict):
        return "{" + ",".join([_jstr(k) + ":" + _jval(value[k])
                               for k in sorted(value.keys())]) + "}"
    return _jstr(value)


def _sigoption_set(app, option):
    mbo_set = _mx().getMboSet("SIGOPTION", _ui())
    sqlf = SqlFormat("app = :1 and optionname = :2")
    sqlf.setObject(1, "SIGOPTION", "APP", app)
    sqlf.setObject(2, "SIGOPTION", "OPTIONNAME", option)
    mbo_set.setWhere(sqlf.format())
    return mbo_set


def inventory():
    """Which of our options currently exist, per app."""
    present = []
    missing = []
    for entry in OPTIONS:
        app = entry[0]
        option = entry[1]
        mbo_set = None
        try:
            mbo_set = _sigoption_set(app, option)
            if mbo_set.isEmpty():
                missing.append("%s.%s" % (app, option))
            else:
                present.append("%s.%s" % (app, option))
        finally:
            _close(mbo_set)
    return {"present": present, "missing": missing}


def add_options():
    created = []
    already = []
    failed = []
    for entry in OPTIONS:
        app = entry[0]
        option = entry[1]
        description = entry[2]
        mbo_set = None
        try:
            mbo_set = _sigoption_set(app, option)
            if not mbo_set.isEmpty():
                already.append("%s.%s" % (app, option))
                continue
            mbo = mbo_set.add()
            mbo.setValue("APP", app)
            mbo.setValue("OPTIONNAME", option)
            mbo.setValue("DESCRIPTION", description)
            mbo.setValue("ESIGENABLED", 0)
            mbo.setValue("VISIBLE", 1)
            mbo.setValue("LANGCODE", "EN")
            mbo_set.save()
            created.append("%s.%s" % (app, option))
        except Exception, error:
            failed.append({"option": "%s.%s" % (app, option), "error": "%s" % error})
        finally:
            _close(mbo_set)
    return {"created": created, "alreadyPresent": already, "failed": failed}


def remove_options():
    deleted = []
    missing = []
    failed = []
    refused = []
    for entry in OPTIONS:
        app = entry[0]
        option = entry[1]
        # Hard guard: never delete an option we did not create.
        allowed = False
        for prefix in ALLOWED_PREFIXES:
            if option.startswith(prefix):
                allowed = True
                break
        if not allowed:
            refused.append("%s.%s" % (app, option))
            continue
        mbo_set = None
        try:
            mbo_set = _sigoption_set(app, option)
            if mbo_set.isEmpty():
                missing.append("%s.%s" % (app, option))
                continue
            mbo = mbo_set.moveFirst()
            while mbo is not None:
                mbo.delete()
                mbo = mbo_set.moveNext()
            mbo_set.save()
            deleted.append("%s.%s" % (app, option))
        except Exception, error:
            # A granted option can be held by APPLICATIONAUTH rows; say so plainly
            # rather than reporting a clean uninstall.
            failed.append({
                "option": "%s.%s" % (app, option),
                "error": "%s" % error,
                "hint": "the option may still be granted to a security group -- revoke it "
                        "in Security Groups, then retry the uninstall",
            })
        finally:
            _close(mbo_set)
    return {"deleted": deleted, "notPresent": missing, "failed": failed,
            "refusedNonPrefixed": refused}


def reload_caches():
    """Make freshly written SIGOPTION rows visible to the security layer."""
    skip = ["TENANTREG", "ADMINMODE"]
    names = []
    iterator = _mx().getMaximoCacheNames().iterator()
    while iterator.hasNext():
        names.append("%s" % iterator.next())
    count = 0
    for name in names:
        if name in skip:
            continue
        try:
            _mx().reloadMaximoCache(name, False)
            count = count + 1
        except:
            pass
    return {"reloadedCount": count}


def main():
    supplied = request.getQueryParam("token")
    if supplied is None or ("%s" % supplied) != TOKEN:
        return {"status": "error", "reason": "bad_token",
                "message": "this temporary script requires the single-use "
                           "provisioning token"}
    result = {"mode": MODE}
    if MODE == "apply":
        result["options"] = add_options()
        result["cache"] = reload_caches()
    elif MODE == "remove":
        result["options"] = remove_options()
        result["cache"] = reload_caches()
    elif MODE == "inventory":
        result["options"] = inventory()
    else:
        return {"status": "error", "reason": "bad_mode", "message": "unknown mode %s" % MODE}
    result["status"] = "ok"
    return result


try:
    responseBody = _jval(main())
except Exception, error:
    responseBody = _jval({"status": "error", "reason": "bootstrap_error",
                          "message": "%s" % error})
