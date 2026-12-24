#
# MCPUTILS.DBCONFIG -- Configure Database status + Admin Mode control.
#
# Deployed with the shared prelude prepended (see _prelude.py) which supplies
# the authorization gate, JSON output and the ?action= dispatcher.
#
#   GET  ?action=status          composite state (levels, admin mode, permissions)
#   GET  ?action=applystatus     poll a Configure Database run: phase + messages + state
#   GET  ?action=messages        Configure Database message stream
#   GET  ?action=capabilities    read-only reflection of the CONFIGURE service
#   POST ?action=adminmodeon     start Admin Mode ON   (needs OOTB ADMINMODE)
#   POST ?action=adminmodeoff    start Admin Mode OFF  (needs OOTB ADMINMODE)
#   POST ?action=adminmodecancel abort a stalled transition (needs OOTB ADMINMODE)
#   POST ?action=discard         Discard Configuration Changes (needs OOTB REMOVE)
#   POST ?action=apply           Apply Configuration Changes  (needs OOTB CONFIGURE)
#
# Apply and discard both act on PENDING configuration. Discard is the safe exit
# from an unintended cascade; apply alters physical schema and is asynchronous.
#
# NOTE: Admin Mode transitions are ASYNCHRONOUS. reloadAdminModeByThread returns
# immediately, so these actions report "started" -- the caller must poll status.
#
from psdi.app.configure import ConfigureServiceRemote
from psdi.security import AdminModeManager

ADMINMODE_OPTION = "ADMINMODE"


def _cfg():
    return _mx().lookup("CONFIGURE")


def _level_name(level):
    for name, value in _constants(ConfigureServiceRemote, "CONFIGDB").items():
        if value == level:
            return name
    return "UNKNOWN"


def _is_configuring():
    maxvars = _mx().lookup("MAXVARS")
    return bool(maxvars.getBoolean("CONFIGURING", None)) or bool(_cfg().configIsRunning())


def _config_messages():
    listener_set = None
    try:
        listener_set = _mx().getMboSet("PROCESSMONITOR", _ui())
        listener = listener_set.add()
        _cfg().listenToConfigDB(listener, True)
        return {"messages": listener.getString("STATUS")}
    finally:
        _close(listener_set)


def _status():
    level = _cfg().getConfigLevel(_ui())
    # Only STRUCT (2) needs Admin Mode; NONSTRUCT (1) can be applied live.
    return {
        "adminModeOn": bool(_mx().isAdminModeOn(True)),
        "adminModeOff": bool(_mx().isAdminModeOff(True)),
        "configuring": _is_configuring(),
        "configDBLevel": level,
        "configDBLevelName": _level_name(level),
        "configDBRequired": level != ConfigureServiceRemote.CONFIGDB_NONE,
        "configDBRequiresAdminMode": level == ConfigureServiceRemote.CONFIGDB_STRUCT,
        "canApply": _has_option("CONFIGUR", "CONFIGURE"),
        "canManageAdminMode": _has_option("CONFIGUR", ADMINMODE_OPTION),
        "user": "%s" % _ui().getUserName(),
    }


def _admin_mode_on():
    require_ootb(ADMINMODE_OPTION, "Manage Admin Mode", "CONFIGUR")
    started = False
    note = "admin mode already on or mid-transition"
    if _mx().isAdminModeOff(True):
        _mx().reloadAdminModeByThread(AdminModeManager.ADMIN_ON, None)
        started = True
        note = "STARTED -- asynchronous; poll action=status until adminModeOn is true"
    return {"adminModeOnStarted": started, "note": note, "state": _status()}


def _admin_mode_off():
    require_ootb(ADMINMODE_OPTION, "Manage Admin Mode", "CONFIGUR")
    started = False
    note = "admin mode already off or mid-transition"
    if _mx().isAdminModeOn(True):
        _mx().reloadAdminModeByThread(AdminModeManager.ADMIN_OFF, None)
        started = True
        note = "STARTED -- asynchronous; poll action=status until adminModeOff is true"
    return {"adminModeOffStarted": started, "note": note, "state": _status()}


def _admin_mode_cancel():
    """Abort an in-progress transition -- the Admin Mode dialog's Cancel button.
    The escape hatch when a transition stalls waiting for sessions to drain."""
    require_ootb(ADMINMODE_OPTION, "Manage Admin Mode", "CONFIGUR")
    _mx().reloadAdminModeByThread(AdminModeManager.ADMIN_CANCEL, None)
    return {"adminModeCancelRequested": True, "state": _status()}


def _call_first_working(target, names, arglists):
    """Invoke the first (method, args) combination Maximo accepts.

    ConfigureService method signatures vary across Manage versions and we have no
    javadoc for this instance, so try the plausible ones and report which worked
    rather than guessing one and failing.
    """
    errors = []
    for name in names:
        method = getattr(target, name, None)
        if method is None:
            errors.append("%s: not present" % name)
            continue
        for args in arglists:
            try:
                result = method(*args)
                return (True, name, len(args), result, errors)
            except TypeError, terr:
                errors.append("%s/%d args: %s" % (name, len(args), terr))
            except Exception, err:
                # A real failure from the right method -- do not keep trying others.
                raise err
    return (False, None, None, None, errors)


def _discard_changes():
    """Discard Configuration Changes -- the counterpart to Apply.

    Reverts PENDING configuration only; nothing already applied is touched. This
    is the safe way out of an unintended cascade (e.g. a sameas family rewrite):
    far cheaper and more reversible than applying it and undoing afterwards.
    """
    require_ootb("REMOVE", "Discard Configuration Changes", "CONFIGUR")
    if _is_configuring():
        raise ValueError(
            "configure_running: a Configure Database run is in progress -- refusing to "
            "discard while it executes. Poll action=status until configuring is false.")

    before = _status()
    monitor_set = None
    try:
        monitor_set = _mx().getMboSet("PROCESSMONITOR", _ui())
        monitor = monitor_set.add()
        ok, method, argc, _result, errors = _call_first_working(
            _cfg(),
            ["removeChanges"],
            [(_ui(),), (), (monitor,), (monitor, _ui())],
        )
        if not ok:
            raise ValueError(
                "discard_unsupported: could not invoke removeChanges on this Manage "
                "version. Attempts: %s" % "; ".join(errors))
        return {"discarded": True, "invoked": "%s(%d args)" % (method, argc),
                "before": before, "after": _status(),
                "note": "Pending configuration reverted. Nothing already applied was "
                        "touched. Re-check action=status to confirm configDBLevel is "
                        "CONFIGDB_NONE."}
    finally:
        _close(monitor_set)


def _apply_config():
    """Apply Configuration Changes (runConfigDB) -- ALTERS PHYSICAL SCHEMA.

    Destructive and asynchronous. Guard rails here are deliberately independent of
    the MCP tool layer, so they hold even if this script is invoked directly.
    """
    require_ootb("CONFIGURE", "Apply Configuration Changes", "CONFIGUR")

    state = _status()
    if state["configuring"]:
        raise ValueError(
            "configure_running: a Configure Database run is already in progress. "
            "Poll action=status until configuring is false.")
    if not state["configDBRequired"]:
        return {"applyStarted": False, "reason": "nothing_to_apply",
                "note": "configDBLevel is CONFIGDB_NONE -- there are no pending "
                        "configuration changes.", "state": state}
    if state["configDBRequiresAdminMode"] and not state["adminModeOn"]:
        raise ValueError(
            "admin_mode_required: configDBLevel is CONFIGDB_STRUCT, which requires Admin "
            "Mode. Turn Admin Mode ON first (action=adminmodeon) and wait until "
            "adminModeOn is true, then apply. Refusing to start a structural apply "
            "without it.")

    monitor_set = None
    try:
        monitor_set = _mx().getMboSet("PROCESSMONITOR", _ui())
        monitor = monitor_set.add()
        _cfg().runConfigDB(monitor)
        return {"applyStarted": True, "before": state,
                "note": "STARTED -- asynchronous. Poll action=status until configuring "
                        "is false and configDBLevel is CONFIGDB_NONE, and read "
                        "action=messages for Maximo's own progress output. Do NOT "
                        "start another apply while configuring is true."}
    finally:
        _close(monitor_set)


def _apply_status():
    """One call to poll a Configure Database run: state + Maximo's own messages.

    Read-only, so it is safe to poll repeatedly while an apply executes.
    """
    state = _status()
    messages = None
    try:
        messages = _config_messages().get("messages")
    except Exception, err:
        messages = "unavailable: %s" % err

    if state["configuring"]:
        phase = "RUNNING"
        note = "A Configure Database run is executing. Keep polling; do not start another."
    elif state["configDBRequired"]:
        phase = "PENDING"
        note = ("Changes are staged but NOT applied. configDBLevel=%s%s"
                % (state["configDBLevelName"],
                   " (Admin Mode required)" if state["configDBRequiresAdminMode"] else ""))
    else:
        phase = "CLEAN"
        note = "No pending configuration changes -- nothing staged, nothing running."

    return {"phase": phase, "note": note, "messages": messages, "state": state}


def _capabilities():
    service = _cfg()
    skip = set(dir(object)) | set(["class", "getClass", "equals", "hashCode",
                                   "notify", "notifyAll", "wait", "toString"])
    members = []
    for name in dir(service):
        if name.startswith("_") or name in skip or name.isupper():
            continue
        members.append(name)
    return {
        "configureServiceRepr": "%s" % service,
        "configureServiceMembers": sorted(set(members)),
        "configureServiceRemoteConstants": _constants(ConfigureServiceRemote),
        "adminModeManagerConstants": _constants(AdminModeManager),
    }


run({
    "status": (("GET",), _status),
    "applystatus": (("GET",), _apply_status),
    "messages": (("GET",), _config_messages),
    "capabilities": (("GET",), _capabilities),
    "adminmodeon": (("POST",), _admin_mode_on),
    "adminmodeoff": (("POST",), _admin_mode_off),
    "adminmodecancel": (("POST",), _admin_mode_cancel),
    "discard": (("POST",), _discard_changes),
    "apply": (("POST",), _apply_config),
})
