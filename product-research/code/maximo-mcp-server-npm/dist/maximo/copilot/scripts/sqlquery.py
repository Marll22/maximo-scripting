#
# MCPUTILS.SQLQUERY -- read-only SQL against the Maximo database.
#
# Deployed with the shared prelude prepended (see _prelude.py), which supplies
# the authorization gate, JSON output and the ?action= dispatcher.
#
#   GET  ?action=query&sql=<urlencoded SELECT>   run a SELECT
#   POST ?action=query                           SELECT in the request body
#   GET  ?action=limits                          report the enforced limits
#
# WHY THIS IS READ-ONLY, AND STAYS READ-ONLY
# ------------------------------------------
# It exists for diagnosis -- answering "what did that change actually do?" when
# the object structures cannot see it. It found the sameas cascade that rewrote
# 217 attributes across 158 objects. That is a legitimate need, but a general
# SQL executor inside a Maximo instance is a liability, so:
#
#   - only a single SELECT (or WITH ... SELECT) statement is accepted;
#   - every DML/DDL keyword is refused BEFORE the database is touched;
#   - multiple statements are refused, so nothing can be smuggled after a ';';
#   - results are capped;
#   - the connection is always returned in a finally block.
#
# Do not add a write path here. If a write is genuinely needed, it belongs in a
# purpose-built, separately-permissioned utility with its own gate.
#
MAX_ROWS = 500

BANNED = ["INSERT ", "UPDATE ", "DELETE ", "DROP ", "ALTER ", "CREATE ",
          "TRUNCATE", "MERGE ", "GRANT ", "REVOKE ", "EXEC", "CALL ",
          "COMMIT", "ROLLBACK", "INTO ", "LOCK "]


def _read_body():
    try:
        if requestBody is not None and ("%s" % requestBody).strip() != "":
            return "%s" % requestBody
    except NameError:
        pass
    try:
        from java.io import BufferedReader, InputStreamReader
        hsr = request.getHttpServletRequest()
        reader = BufferedReader(InputStreamReader(hsr.getInputStream(), "UTF-8"))
        parts = []
        line = reader.readLine()
        while line is not None:
            parts.append(line)
            line = reader.readLine()
        return "\n".join(parts)
    except:
        return None


def _reject_reason(sql):
    """None when the statement is a safe single SELECT, else why it was refused."""
    if sql is None:
        return "no sql supplied"
    s = ("%s" % sql).strip()
    if s == "":
        return "no sql supplied"
    if s.endswith(";"):
        s = s[:-1].strip()
    if ";" in s:
        return "multiple statements are not allowed"
    flat = " " + s.upper().replace("\n", " ").replace("\r", " ").replace("\t", " ") + " "
    stripped = flat.strip()
    if not (stripped.startswith("SELECT") or stripped.startswith("WITH")):
        return "only SELECT (or WITH ... SELECT) statements are allowed"
    for bad in BANNED:
        if bad in flat:
            return "statement contains a forbidden keyword: %s" % bad.strip()
    return None


def _clean(sql):
    s = ("%s" % sql).strip()
    if s.endswith(";"):
        s = s[:-1].strip()
    return s


def _run(sql):
    cfg = _mx().lookup("CONFIGURE")
    key = _ui().getConnectionKey()
    conn = None
    stmt = None
    rs = None
    try:
        conn = cfg.getDBConnection(key)
        stmt = conn.createStatement()
        rs = stmt.executeQuery(sql)
        meta = rs.getMetaData()
        ncols = meta.getColumnCount()
        cols = []
        for i in range(1, ncols + 1):
            cols.append("%s" % meta.getColumnLabel(i))
        rows = []
        count = 0
        truncated = False
        while rs.next():
            if count >= MAX_ROWS:
                truncated = True
                break
            row = {}
            for i in range(1, ncols + 1):
                val = rs.getObject(i)
                row[cols[i - 1]] = None if val is None else ("%s" % val)
            rows.append(row)
            count = count + 1
        return {"columns": cols, "rowCount": len(rows), "truncated": truncated,
                "maxRows": MAX_ROWS, "rows": rows}
    finally:
        try:
            if rs is not None:
                rs.close()
        except:
            pass
        try:
            if stmt is not None:
                stmt.close()
        except:
            pass
        try:
            if conn is not None:
                cfg.freeDBConnection(key)
        except:
            pass


def _query():
    sql = request.getQueryParam("sql")
    if sql is None or ("%s" % sql).strip() == "":
        sql = _read_body()
    reason = _reject_reason(sql)
    if reason is not None:
        raise ValueError("rejected: %s" % reason)
    statement = _clean(sql)
    result = _run(statement)
    result["sql"] = statement
    result["user"] = "%s" % _ui().getUserName()
    return result


def _limits():
    return {"maxRows": MAX_ROWS, "readOnly": True,
            "allowedStatements": ["SELECT", "WITH ... SELECT"],
            "bannedKeywords": [b.strip() for b in BANNED],
            "singleStatementOnly": True}


run({
    "query": (("GET", "POST"), _query),
    "limits": (("GET",), _limits),
})
