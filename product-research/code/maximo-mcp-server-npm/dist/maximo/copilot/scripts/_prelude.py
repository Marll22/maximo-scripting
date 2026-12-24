#
# Maximo MCP copilot utilities -- SHARED PRELUDE (do not deploy on its own)
#
# Prepended to every utility body by provisionCopilotUtils() so that the
# authorization gate exists in exactly ONE place. Do not copy this logic into a
# body; a body that bypasses run() is a security defect.
#
# WHY THE SCRIPT ALSO CHECKS ITS OWN PERMISSIONS
# ----------------------------------------------
# The REST script handler DOES enforce the `authapp` / `authsigoption` variables
# (vartype IN, binding LITERAL): a caller without the option gets HTTP 400
# BMXAA0028E before this code runs. Verified live on Manage 9.x.
#
# BUT the handler's check FAILS OPEN when the signature option does not exist as
# a SIGOPTION row: an unresolvable option is treated as "allowed" (verified --
# option present + ungranted => 400 denied; option deleted => 200 allowed).
# So if someone removes our SIGOPTION row, the framework silently stops
# protecting these utilities. The gate below closes that hole, which is why it
# stays even though it is normally redundant.
#
# The ADMINGROUP fallback therefore CANNOT rescue the pre-grant window (the
# framework denies first) -- it only softens the fail-open case for admins.
# Provisioning must not call a gated utility before the grants exist.
#
from psdi.server import MXServer


def _mx():
    return MXServer.getMXServer()


def _ui():
    try:
        return request.getUserInfo()
    except:
        return userInfo


def _profile():
    return _mx().lookup("SECURITY").getProfile(_ui())


def _has_option(app, option):
    try:
        return bool(_profile().hasAppOption(app, option))
    except:
        return False


def _in_admin_group():
    """Is the caller in the group named by the ADMINGROUP MAXVAR?"""
    try:
        admin_group = _mx().lookup("MAXVARS").getString("ADMINGROUP", None)
        if admin_group is None:
            return False
        for group in _profile().getGroupNames():
            if ("%s" % group) == ("%s" % admin_group):
                return True
    except:
        return False
    return False


def _gate():
    """(allowed, detail) for the authapp/authsigoption literals bound by the handler."""
    try:
        app = "%s" % authapp
        option = "%s" % authsigoption
    except NameError:
        # Fail CLOSED: a script deployed without its auth vars is not callable.
        return (False, {"reason": "vars_not_bound",
                        "message": "authapp/authsigoption script variables are missing"})
    granted = _has_option(app, option)
    fallback = False
    if not granted:
        fallback = _in_admin_group()
    return (granted or fallback, {"app": app, "option": option,
                                  "granted": granted,
                                  "viaAdminGroupFallback": fallback})


def require_ootb(option, label, app=None):
    """Additional OOTB permission check for privileged operations.

    An MCP* grant must never substitute for the real IBM permission, so the
    privileged actions call this on top of the gate.
    """
    target = app
    if target is None:
        target = "%s" % authapp
    if not _has_option(target, option):
        raise ValueError(
            "no_ootb_permission: user lacks the OOTB '%s' (%s.%s) permission"
            % (label, target, option))


# ---------------------------------------------------------------- json output
# Hand-rolled so the utilities carry no import-time dependency on Jython's json.

def _jstr(value):
    text = "%s" % value
    out = []
    for ch in text:
        if ch == '"':
            out.append('\\"')
        elif ch == "\\":
            out.append("\\\\")
        elif ch == "\n":
            out.append("\\n")
        elif ch == "\r":
            out.append("\\r")
        elif ch == "\t":
            out.append("\\t")
        elif ord(ch) < 32:
            out.append("\\u%04x" % ord(ch))
        else:
            out.append(ch)
    return '"' + "".join(out) + '"'


def _jval(value):
    if value is None:
        return "null"
    if isinstance(value, bool):
        if value:
            return "true"
        return "false"
    if isinstance(value, (int, long, float)):
        return "%s" % value
    if isinstance(value, (list, tuple)):
        return "[" + ",".join([_jval(v) for v in value]) + "]"
    if isinstance(value, dict):
        parts = []
        for key in sorted(value.keys()):
            parts.append(_jstr(key) + ":" + _jval(value[key]))
        return "{" + ",".join(parts) + "}"
    return _jstr(value)


def _close(mbo_set):
    if mbo_set is not None:
        try:
            mbo_set.cleanup()
            mbo_set.close()
        except:
            pass


def _constants(java_class, prefix=None):
    """Static Java fields, read the Jython way. java.lang.reflect is unreliable
    here: Class instances arrive as Python type objects, so getSimpleName() on a
    getParameterTypes() element fails as an unbound method and getDeclaredFields()
    behaves differently for interfaces vs classes."""
    out = {}
    for name in dir(java_class):
        if name.startswith("_"):
            continue
        if prefix is not None and not name.startswith(prefix):
            continue
        if prefix is None and not name.isupper():
            continue
        try:
            value = getattr(java_class, name)
        except:
            continue
        if isinstance(value, (int, long, float, basestring)):
            out[name] = value
    return out


# ---------------------------------------------------------------- dispatcher

def run(handlers):
    """Gate, dispatch on ?action=, and serialise the result into responseBody.

    handlers maps action name -> (allowed_methods_tuple, callable).
    """
    global responseBody
    try:
        if typeof_request_missing():
            return
        allowed, gate = _gate()
        if not allowed:
            responseBody = _jval({
                "status": "error", "reason": "no_permission",
                "message": "user %s lacks %s.%s -- grant it in Security Groups"
                           % (_ui().getUserName(), gate.get("app"), gate.get("option")),
                "gate": gate,
            })
            return

        raw_action = request.getQueryParam("action")
        if raw_action is None or ("%s" % raw_action).strip() == "":
            responseBody = _jval({
                "status": "error", "reason": "missing_action",
                "message": "query parameter 'action' is required",
                "supportedActions": sorted(handlers.keys()),
            })
            return

        action = ("%s" % raw_action).strip().lower()
        if action not in handlers:
            responseBody = _jval({
                "status": "error", "reason": "unknown_action",
                "message": "unsupported action: %s" % action,
                "supportedActions": sorted(handlers.keys()),
            })
            return

        methods, handler = handlers[action]
        method = "%s" % httpMethod
        if method not in methods:
            responseBody = _jval({
                "status": "error", "reason": "method_not_allowed",
                "message": "%s requires %s, got %s" % (action, "/".join(methods), method),
            })
            return

        responseBody = _jval({"status": "ok", "action": action, "result": handler()})

    except Exception, error:
        responseBody = _jval({
            "status": "error", "reason": "script_error",
            "message": "%s" % error,
            "errorType": "%s" % type(error),
        })


def typeof_request_missing():
    """True when the script was run outside a REST request (e.g. from the UI
    Test button), in which case there is nothing to respond to."""
    try:
        return request is None
    except NameError:
        return True
