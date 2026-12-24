# MAXMCP -- run maximo-mcp-server INSIDE this Maximo Manage pod and reach it through Maximo's own
# script endpoint, so no new route, port or certificate is needed.
#
#   MCP client --HTTPS + apikey--> {maximo}/api/script/MAXMCP --http--> 127.0.0.1:PORT/mcp
#                                                                       (node, this pod)
#                                   the MCP server calls Maximo back at http://localhost:9080/maximo
#
# MCP endpoint (Streamable HTTP, JSON responses):
#   POST {maximo}/api/script/MAXMCP          JSON-RPC body. Authenticate to Maximo with your API key
#                                            (`apikey` header, or `?apikey=` query parameter).
#                                            mcp-session-id is passed through both ways.
#
# IDENTITY (chosen at op=start, "caller" by default):
#   caller   every MCP call runs in Maximo as the user whose API key sent it: the key Maximo just
#            authenticated is forwarded (x-maximo-apikey) and the server uses it for that request,
#            so that user's own security groups, data restrictions and esig rules apply. Working
#            sets are private to the user who created them. Any user allowed to run this script
#            may use the endpoint; a request authenticated without an API key is refused.
#   service  every MCP call runs as the API key given at op=start (one shared identity), so the
#            endpoint is limited to PROXY_GROUP.
#   Either way the start key is used for metadata (the shared object-structure index) and is kept
#   in this pod's BASE (mode 600) so a crashed server can be restarted; op=stop deletes it.
#
# STORAGE: if PERSISTENT_BASE (/mxmcp) is a writable directory -- a PVC mounted into the Manage pods
# through the ManageWorkspace CR (spec.settings.deployment.persistentVolumes) -- Node, the package,
# metadata, working sets, settings and the saved key live there and survive pod restarts: after a
# restart the next MCP call only starts the server (a few seconds), nothing is downloaded. On a
# ReadWriteMany volume every Manage pod shares one install. Otherwise everything goes to
# FALLBACK_BASE in the pod's /tmp and a pod restart removes it.
#
# Management (caller must be in ADMIN_GROUP). Deploy, install and start it all in one step from a
# workstation with `maximo-mcp-server --deploy-pod` (see the server's --help).
#   GET  ?op=status                  installed / running / health on this pod
#   POST ?op=install                 body {"package": "<npm spec>"} or {"source": "upload"}; add
#                                    "force": true to restart a stuck install
#                                    -- asynchronous: downloads Node + npm-installs; poll op=status
#   POST ?op=upload&part=N[&last=1]  body: one base64 chunk of an `npm pack` tarball (part 0 first)
#   POST ?op=start                   body {"identity": "caller"|"service", "maximoUrl": "...",
#                                          "env": {"MCP_READONLY": "true"}, "apikey": "..."}
#                                    (all optional; apikey defaults to the caller's)
#   POST ?op=stop | ?op=restart | ?op=uninstall
#   GET  ?op=logs&which=install|out|server&lines=200
#
# The server listens on 127.0.0.1 only and requires an OAuth token that only this script knows.
#
# Jython 2.7 inside Maximo: no Python stdlib (no re/json/os) -- Java classes only.

from java.lang import System, ProcessBuilder, String, Long, Throwable
from java.io import File, BufferedReader, InputStreamReader, ByteArrayOutputStream
from java.net import URL, URLEncoder
from java.nio.file import Files, Paths
from java.nio.file.attribute import PosixFilePermissions
from java.security import SecureRandom
from java.util import Base64
from java.util.concurrent import TimeUnit
from com.ibm.json.java import JSONObject, JSONArray
from psdi.server import MXServer
from psdi.mbo import SqlFormat

# ----------------------------------------------------------------------------- settings
PERSISTENT_BASE = "/mxmcp"            # mount a PVC here; --deploy-pod --pod-base rewrites this line
FALLBACK_BASE = "/tmp/maximo-mcp"     # pod-local, lost on restart
PORT = 8765
NODE_VERSION = "v22.23.3"
DEFAULT_PACKAGE = "@soumyaprasadrana/maximo-mcp-server@latest"
PACKAGE_NAME = "@soumyaprasadrana/maximo-mcp-server"
DEFAULT_MAXIMO_URL = "http://localhost:9080/maximo"
ADMIN_GROUP = "MAXADMIN"   # may install / start / stop / read logs
PROXY_GROUP = "MAXADMIN"   # may use the MCP endpoint in "service" identity mode (see IDENTITY above)
DEFAULT_IDENTITY = "caller"
# In caller mode several users share one server: these would expose other users' activity.
CALLER_MODE_DISABLED_TOOLS = "mcp_read_logs,ctx_list"
NODE_HEAP_MB = "1024"      # keep node from competing with the Maximo JVM for memory

POD = System.getenv("HOSTNAME") or "unknown-pod"

def _pick_base():
    f = File(PERSISTENT_BASE)
    if not f.exists() and f.getParentFile() is not None and f.getParentFile().canWrite() \
            and PERSISTENT_BASE != "/mxmcp":
        f.mkdirs()   # a custom --pod-base under a writable parent is created on first use
    if f.isDirectory() and f.canWrite():
        return PERSISTENT_BASE, True
    return FALLBACK_BASE, False

BASE, PERSISTENT = _pick_base()
RUN = BASE + "/run"                      # shared: install state, settings, OAuth client, saved key
POD_RUN = RUN + "/pods/" + POD           # this pod only: pid, process output
NODE = BASE + "/node/bin/node"
CLI = BASE + "/app/node_modules/" + PACKAGE_NAME + "/cli.js"

# ----------------------------------------------------------------------------- helpers
def jstr(s):
    return String(s if s is not None else "")

def exists(path):
    return File(path).exists()

def read_text(path):
    f = File(path)
    if not f.exists():
        return None
    return String(Files.readAllBytes(f.toPath()), "UTF-8")

def write_text(path, text, private=False):
    f = File(path)
    f.getParentFile().mkdirs()
    Files.write(f.toPath(), jstr(text).getBytes("UTF-8"))
    if private:
        try:
            Files.setPosixFilePermissions(f.toPath(), PosixFilePermissions.fromString("rw-------"))
        except (Exception, Throwable):
            pass

def delete(path):
    try:
        Files.deleteIfExists(Paths.get(path))
    except (Exception, Throwable):
        pass

def sh(cmd, env=None, timeout_s=60):
    pb = ProcessBuilder(["sh", "-c", cmd])
    pb.redirectErrorStream(True)
    if env is not None:
        e = pb.environment()
        for k in env.keys():
            e.put(k, env.get(k))
    p = pb.start()
    out = ByteArrayOutputStream()
    ins = p.getInputStream()
    buf = jarray_bytes(8192)
    n = ins.read(buf)
    while n >= 0:
        out.write(buf, 0, n)
        n = ins.read(buf)
    if not p.waitFor(timeout_s, TimeUnit.SECONDS):
        p.destroyForcibly()
        return (-1, String(out.toByteArray(), "UTF-8") + "\n[timed out]")
    return (p.exitValue(), String(out.toByteArray(), "UTF-8"))

def jarray_bytes(n):
    from jarray import zeros
    return zeros(n, "b")

def spawn(cmd, env):
    """Start cmd detached (it must background itself); never wait on its output."""
    pb = ProcessBuilder(["sh", "-c", cmd])
    pb.redirectErrorStream(True)
    File(POD_RUN).mkdirs()
    pb.redirectOutput(ProcessBuilder.Redirect.appendTo(File(POD_RUN + "/spawn.log")))
    e = pb.environment()
    for k in env.keys():
        e.put(k, env.get(k))
    p = pb.start()
    p.waitFor(10, TimeUnit.SECONDS)

def q(s):
    """Single-quote for sh."""
    return "'" + str(s).replace("'", "'\"'\"'") + "'"

def safe_chars(s, extra):
    for c in s:
        if not (c.isalnum() or c in extra):
            return False
    return len(s) > 0

def random_hex(nbytes):
    b = jarray_bytes(nbytes)
    SecureRandom().nextBytes(b)
    return "".join(["%02x" % (x & 0xff) for x in b])

def in_group(group):
    mx = MXServer.getMXServer()
    s = mx.getMboSet("GROUPUSER", mx.getSystemUserInfo())
    try:
        sf = SqlFormat("userid = :1 and groupname = :2")
        sf.setObject(1, "GROUPUSER", "USERID", userInfo.getUserName())
        sf.setObject(2, "GROUPUSER", "GROUPNAME", group)
        s.setWhere(sf.format())
        return not s.isEmpty()
    finally:
        s.close()

def parse_json(text):
    if text is None or len(str(text).strip()) == 0:
        return JSONObject()
    return JSONObject.parse(str(text))

# ----------------------------------------------------------------------------- replies
# Maximo overwrites the status of a script response unless the script writes and commits the
# body itself, so every reply goes straight to the servlet response.
def reply(status, body, headers=None, ctype="application/json"):
    resp = request.getHttpServletResponse()
    resp.setStatus(status)
    resp.setContentType(ctype)
    resp.setHeader("Cache-Control", "no-store")
    if headers:
        for k in headers.keys():
            if headers.get(k) is not None:
                resp.setHeader(k, headers.get(k))
    data = jstr(body).getBytes("UTF-8") if not hasattr(body, "__len__") or isinstance(body, basestring) else body
    resp.setContentLength(len(data))
    os_ = resp.getOutputStream()
    os_.write(data)
    os_.flush()
    resp.flushBuffer()

def reply_json(status, obj):
    reply(status, obj.serialize(True))

def rpc_error(status, message, req_text=None):
    rid = None
    try:
        rid = parse_json(req_text).get("id")
    except (Exception, Throwable):
        pass
    o = JSONObject()
    o.put("jsonrpc", "2.0")
    o.put("id", rid)
    e = JSONObject()
    e.put("code", -32000)
    e.put("message", message)
    o.put("error", e)
    reply(status, o.serialize())

# ----------------------------------------------------------------------------- local MCP server
def pid():
    t = read_text(POD_RUN + "/server.pid")
    return t.strip() if t else None

def _ours(p, cli):
    """True when pid p is alive and runs `cli` (read from /proc -- no shell, cheap per request)."""
    if not p or not safe_chars(p, ""):
        return False
    f = File("/proc/" + p + "/cmdline")
    if not f.exists():
        return False
    try:
        return cli in String(Files.readAllBytes(f.toPath()), "UTF-8").replace(chr(0), " ")
    except (Exception, Throwable):
        return False

def process_alive():
    # The pid file may survive a pod restart (persistent base); a pid from the old container can
    # belong to an unrelated process now, so also require that it is our node running our CLI.
    return _ours(pid(), CLI)

def running():
    """Up = our own process AND answering. A healthy port alone may be another server (e.g. one
    started from the other base before a PVC was mounted) that does not know our OAuth client."""
    return process_alive() and healthy()

def http(method, url, body=None, headers=None, timeout_ms=120000):
    c = URL(url).openConnection()
    c.setConnectTimeout(3000)
    c.setReadTimeout(timeout_ms)
    c.setRequestMethod(method)
    c.setInstanceFollowRedirects(False)
    if headers:
        for k in headers.keys():
            c.setRequestProperty(k, headers.get(k))
    if body is not None:
        c.setDoOutput(True)
        o = c.getOutputStream()
        o.write(jstr(body).getBytes("UTF-8"))
        o.close()
    code = c.getResponseCode()
    stream = c.getErrorStream() if code >= 400 else c.getInputStream()
    data = ByteArrayOutputStream()
    if stream is not None:
        buf = jarray_bytes(8192)
        n = stream.read(buf)
        while n >= 0:
            data.write(buf, 0, n)
            n = stream.read(buf)
        stream.close()
    return code, data.toByteArray(), c

def healthy():
    try:
        code, _, _ = http("GET", "http://127.0.0.1:%d/health" % PORT, timeout_ms=3000)
        return code == 200
    except (Exception, Throwable):
        return False

def installed_version():
    t = read_text(BASE + "/app/node_modules/" + PACKAGE_NAME + "/package.json")
    if t is None:
        return None
    try:
        return parse_json(t).get("version")
    except (Exception, Throwable):
        return "unknown"

def oauth_creds():
    t = read_text(RUN + "/oauth.json")
    return parse_json(t) if t else None

def token(force=False):
    props = System.getProperties()
    tok = props.getProperty("maxmcp.token")
    exp = Long.parseLong(props.getProperty("maxmcp.tokenExp", "0"))
    if tok and not force and System.currentTimeMillis() < exp:
        return tok
    creds = oauth_creds()
    if creds is None:
        raise Exception("no OAuth client -- run op=start")
    form = "grant_type=client_credentials&client_id=" + URLEncoder.encode(creds.get("clientId"), "UTF-8") + \
           "&client_secret=" + URLEncoder.encode(creds.get("clientSecret"), "UTF-8")
    code, data, _ = http("POST", "http://127.0.0.1:%d/oauth/token" % PORT, form,
                         {"Content-Type": "application/x-www-form-urlencoded"}, 10000)
    if code != 200:
        raise Exception("token request failed: HTTP %d %s" % (code, String(data, "UTF-8")[:200]))
    j = parse_json(String(data, "UTF-8"))
    tok = j.get("access_token")
    ttl = int(j.get("expires_in") or 3600)
    props.setProperty("maxmcp.token", tok)
    props.setProperty("maxmcp.tokenExp", str(System.currentTimeMillis() + (ttl - 60) * 1000))
    return tok

def server_env(maximo_url, apikey, extra, identity):
    env = {
        "HOME": BASE + "/home",
        "PATH": BASE + "/node/bin:/usr/local/bin:/usr/bin:/bin",
        "NODE_OPTIONS": "--max-old-space-size=" + NODE_HEAP_MB,
        "MAXIMO_URL": maximo_url,
        "MAXIMO_API_KEY": apikey,
        "MCP_TRANSPORT": "http",
        "MCP_SERVER_PORT": str(PORT),
        "MCP_DATA_BASE_DIR": BASE + "/data",
        "MCP_LOGS_DIR": BASE + "/logs/" + POD,
        "MCP_RECONCILE_LAZY": "true",
        "MCP_ENABLE_DEV_MODE": "true",
        # Only this script may connect; nothing else in the pod network can reach the port.
        "MCP_SERVER_HOST": "127.0.0.1",
    }
    if identity == "caller":
        env["MCP_CALLER_APIKEY"] = "true"
        env["MCP_DISABLED_TOOLS"] = CALLER_MODE_DISABLED_TOOLS
    if extra is not None:
        for k in extra.keySet():
            if safe_chars(str(k), "_") and str(k).upper() == str(k) and k not in ("PATH", "HOME"):
                env[str(k)] = str(extra.get(k))
    return env

def start(opts, caller_key):
    if installed_version() is None or not exists(NODE):
        return (409, "not installed on this pod -- run op=install first")
    if running():
        return (200, "already running")
    stop()   # ours but unhealthy, or a server from the other base holding the port
    apikey = opts.get("apikey") or caller_key
    if not apikey:
        return (400, "no API key: send the apikey header, or pass {\"apikey\": ...}")
    identity = opts.get("identity") or DEFAULT_IDENTITY
    if identity not in ("caller", "service"):
        return (400, "identity must be \"caller\" or \"service\"")
    maximo_url = opts.get("maximoUrl") or DEFAULT_MAXIMO_URL
    if not (maximo_url.startswith("http://") or maximo_url.startswith("https://")):
        return (400, "maximoUrl must be http(s)")
    env = server_env(maximo_url, apikey, opts.get("env"), identity)

    # One OAuth client for this pod's server: the proxy is its only HTTP client.
    if oauth_creds() is None:
        cid = "maxmcp-" + random_hex(6)
        secret = random_hex(24)
        e2 = dict(env)
        e2["MCP_SETUP_OAUTH"] = "1"
        e2["OAUTH_CLIENT_ID"] = cid
        e2["OAUTH_CLIENT_SECRET"] = secret
        code, out = sh(q(NODE) + " " + q(CLI), e2, 120)
        if code != 0:
            return (500, "OAuth client setup failed (exit %d): %s" % (code, unicode(out)[-1500:]))
        c = JSONObject()
        c.put("clientId", cid)
        c.put("clientSecret", secret)
        write_text(RUN + "/oauth.json", c.serialize(), True)

    saved = JSONObject()
    saved.put("maximoUrl", maximo_url)
    saved.put("identity", identity)
    saved.put("env", opts.get("env") if opts.get("env") is not None else JSONObject())
    write_text(RUN + "/start.json", saved.serialize(), True)
    write_text(RUN + "/key", apikey, True)
    System.getProperties().remove("maxmcp.token")

    # `cd; nohup ... &` (not `cd && nohup ... &`) so that $! is node's own pid, not a subshell's.
    spawn("cd " + q(BASE) + "; nohup " + q(NODE) + " " + q(CLI) + " >> " + q(POD_RUN + "/server.out") +
          " 2>&1 < /dev/null & echo $! > " + q(POD_RUN + "/server.pid"), env)
    t0 = System.currentTimeMillis()
    deadline = t0 + 25000
    while System.currentTimeMillis() < deadline:
        if running():
            return (200, "started")
        # Right after launch /proc/<pid>/cmdline still shows the nohup/sh wrapper until it execs
        # node, so "not ours" only means "dead" after a short grace period.
        if System.currentTimeMillis() - t0 > 5000 and not process_alive() and exists(POD_RUN + "/server.pid"):
            break
        Thread_sleep(500)
    out = unicode(read_text(POD_RUN + "/server.out") or "")
    return (500, "server did not become healthy: " + out[-1500:])

def Thread_sleep(ms):
    from java.lang import Thread
    Thread.sleep(ms)

def _kill(p):
    sh("kill " + p + " 2>/dev/null; for i in 1 2 3 4 5 6 7 8 9 10; do kill -0 " + p +
       " 2>/dev/null || exit 0; sleep 0.5; done; kill -9 " + p + " 2>/dev/null", timeout_s=15)

def stop():
    # This base's server, and one this pod may still run from the other base (it holds the port).
    for b in (BASE, FALLBACK_BASE if BASE != FALLBACK_BASE else PERSISTENT_BASE):
        pf = b + "/run/pods/" + POD + "/server.pid"
        t = read_text(pf)
        p = t.strip() if t else None
        if _ours(p, b + "/app/node_modules/" + PACKAGE_NAME + "/cli.js"):
            _kill(p)
        if b == BASE:
            delete(pf)
    System.getProperties().remove("maxmcp.token")

def ensure_running():
    """Proxy path: restart a stopped server with the saved settings. Never installs."""
    if running():
        return None
    if installed_version() is None:
        return "maximo-mcp-server is not installed on pod %s -- an admin must run op=install" % POD
    key = read_text(RUN + "/key")
    if key is None:
        return "maximo-mcp-server is not running on pod %s -- an admin must run op=start" % POD
    saved = parse_json(read_text(RUN + "/start.json"))
    opts = JSONObject()
    opts.put("maximoUrl", saved.get("maximoUrl"))
    opts.put("identity", saved.get("identity"))
    opts.put("env", saved.get("env"))
    opts.put("apikey", key.strip())
    code, msg = start(opts, None)
    return None if code == 200 else "restart failed on pod %s: %s" % (POD, msg)

# ----------------------------------------------------------------------------- install
INSTALL_SH = """#!/bin/sh
BASE=__BASE__
NV=__NV__
SPEC=__SPEC__
STATE="$BASE/run/install.state"
fail() { echo "FAILED: $1"; echo failed > "$STATE"; exit 1; }
echo running > "$STATE"
case "$(uname -m)" in
  x86_64) NA=x64;; aarch64) NA=arm64;; ppc64le) NA=ppc64le;; s390x) NA=s390x;;
  *) fail "unsupported architecture $(uname -m)";;
esac
export HOME="$BASE/home" npm_config_cache="$BASE/npm-cache" npm_config_update_notifier=false
mkdir -p "$HOME" "$npm_config_cache" "$BASE/app" "$BASE/data" "$BASE/logs" || fail "mkdir"
if [ ! -x "$BASE/node/bin/node" ] || [ "$("$BASE/node/bin/node" -v 2>/dev/null)" != "$NV" ]; then
  command -v curl >/dev/null 2>&1 || fail "curl is not available in this pod"
  echo "downloading node $NV for linux-$NA"
  curl -fsSL --retry 3 -o "$BASE/node.tgz" "https://nodejs.org/dist/$NV/node-$NV-linux-$NA.tar.gz" || fail "node download"
  rm -rf "$BASE/node" && mkdir -p "$BASE/node" || fail "node dir"
  tar -xzf "$BASE/node.tgz" -C "$BASE/node" --strip-components=1 || fail "node extract"
  rm -f "$BASE/node.tgz"
fi
export PATH="$BASE/node/bin:$PATH"
echo "node $(node -v), npm $(npm -v)"
cd "$BASE/app" || fail "cd app"
[ -f package.json ] || echo '{"name":"maximo-mcp-host","private":true}' > package.json
echo "npm install $SPEC"
npm install --no-audit --no-fund --omit=dev "$SPEC" || fail "npm install"
[ -f "$BASE/app/node_modules/__PKG__/cli.js" ] || fail "package installed but cli.js not found"
echo ok > "$STATE"
echo INSTALL_OK
"""

def install(opts):
    state = (read_text(RUN + "/install.state") or "").strip()
    if state == "running" and not opts.get("force"):
        return (409, "an install is already running -- poll op=status (pass {\"force\": true} if it is stuck)")
    if opts.get("source") == "upload":
        spec = BASE + "/upload/pkg.tgz"
        if not exists(spec):
            return (400, "no uploaded tarball -- send it with op=upload first")
    else:
        spec = opts.get("package") or DEFAULT_PACKAGE
        if not safe_chars(spec, "@/._-^~:"):
            return (400, "package spec has unexpected characters")
    nv = opts.get("nodeVersion") or NODE_VERSION
    if not safe_chars(nv, ".v"):
        return (400, "nodeVersion has unexpected characters")
    script = INSTALL_SH.replace("__BASE__", q(BASE)).replace("__NV__", q(nv)) \
                       .replace("__SPEC__", q(spec)).replace("__PKG__", PACKAGE_NAME)
    # Maximo may store the script source with CRLF line ends; sh rejects a CR after `in` etc.
    script = script.replace(chr(13), "")
    File(RUN).mkdirs()
    write_text(RUN + "/install.sh", script)
    write_text(RUN + "/install.state", "running")
    # If the script dies without reaching fail() (syntax error, killed), mark the state failed
    # so a later op=install is not refused as "already running" forever.
    st = q(RUN + "/install.state")
    spawn("nohup sh -c " + q("sh " + q(RUN + "/install.sh") + " || { [ \"$(cat " + st + ")\" = running ] && echo failed > " +
          st + "; }") + " > " + q(RUN + "/install.log") + " 2>&1 < /dev/null &", {"HOME": BASE + "/home"})
    return (202, "install started (" + spec + ") -- poll op=status, details in op=logs&which=install")

def upload(part, last, body):
    up = BASE + "/upload"
    File(up).mkdirs()
    b64 = up + "/pkg.tgz.b64"
    data = jstr(body.strip()).getBytes("US-ASCII")
    if part == 0:
        Files.write(Paths.get(b64), data)
    else:
        from java.nio.file import StandardOpenOption
        Files.write(Paths.get(b64), data, [StandardOpenOption.APPEND])
    if last:
        raw = Base64.getMimeDecoder().decode(Files.readAllBytes(Paths.get(b64)))
        Files.write(Paths.get(up + "/pkg.tgz"), raw)
        delete(b64)
        return (200, "tarball stored (%d bytes)" % len(raw))
    return (200, "part %d stored" % part)

def tail(path, lines):
    if not exists(path):
        return ""
    _, out = sh("tail -n " + str(lines) + " " + q(path), timeout_s=10)
    return out

def newest_server_log():
    _, out = sh("ls -t " + q(BASE + "/logs/" + POD) + "/mcp.*.log 2>/dev/null | head -1", timeout_s=5)
    return out.strip() or None

def status_obj():
    o = JSONObject()
    o.put("pod", POD)
    o.put("base", BASE)
    o.put("persistent", PERSISTENT)
    o.put("persistentBase", PERSISTENT_BASE)
    if not PERSISTENT:
        o.put("note", "no writable " + PERSISTENT_BASE + ": installed in this pod's /tmp, a pod restart removes it")
    o.put("port", PORT)
    o.put("node", NODE_VERSION if exists(NODE) else None)
    o.put("installState", (read_text(RUN + "/install.state") or "none").strip())
    o.put("packageVersion", installed_version())
    o.put("pid", pid())
    o.put("processAlive", process_alive())
    o.put("healthy", healthy())
    o.put("running", running())
    o.put("keySaved", exists(RUN + "/key"))
    saved = read_text(RUN + "/start.json")
    if saved:
        o.put("startSettings", parse_json(saved))
    o.put("identity", (parse_json(saved).get("identity") if saved else None) or DEFAULT_IDENTITY)
    o.put("endpoint", "POST " + str(request.getRequestURL()))
    return o

# ----------------------------------------------------------------------------- dispatch
def handle():
    op = request.getQueryParam("op")
    method = str(httpMethod).upper()
    body_text = requestBody if "requestBody" in globals() and requestBody is not None else ""

    if op is None or op == "":
        # ---- MCP endpoint
        if method != "POST":
            reply(405, '{"error":"MCP over this endpoint is POST only (no SSE stream)"}', {"Allow": "POST"})
            return
        identity = (parse_json(read_text(RUN + "/start.json")).get("identity") or DEFAULT_IDENTITY) \
            if exists(RUN + "/start.json") else DEFAULT_IDENTITY
        caller_key = request.getApiKey()
        if identity == "service" and not in_group(PROXY_GROUP):
            rpc_error(403, "user %s is not in %s, which may use this MCP endpoint" % (userInfo.getUserName(), PROXY_GROUP), body_text)
            return
        if identity == "caller" and not caller_key:
            rpc_error(401, "authenticate with your Maximo API key (apikey header or ?apikey=): this MCP endpoint "
                           "runs every call as the user whose key sent it", body_text)
            return
        problem = ensure_running()
        if problem:
            rpc_error(503, problem, body_text)
            return
        hdrs = {"Content-Type": "application/json", "Accept": "application/json, text/event-stream"}
        if identity == "caller":
            hdrs["x-maximo-apikey"] = caller_key
        for h in ("mcp-session-id", "mcp-protocol-version", "last-event-id"):
            v = request.getHeader(h)
            if v:
                hdrs[h] = v
        for attempt in (0, 1):
            hdrs["Authorization"] = "Bearer " + token(force=attempt == 1)
            code, data, conn = http("POST", "http://127.0.0.1:%d/mcp" % PORT, body_text, hdrs)
            if code != 401:
                break
        out_h = {}
        sid = conn.getHeaderField("mcp-session-id")
        if sid:
            out_h["mcp-session-id"] = sid
            out_h["Access-Control-Expose-Headers"] = "mcp-session-id"
        ctype = conn.getHeaderField("Content-Type") or "application/json"
        reply(code, data, out_h, ctype)
        return

    # ---- management
    if not in_group(ADMIN_GROUP):
        reply_json(403, msg_obj(False, "user %s is not in %s" % (userInfo.getUserName(), ADMIN_GROUP)))
        return
    opts = parse_json(body_text) if method == "POST" and op != "upload" else JSONObject()

    if op == "status":
        reply_json(200, status_obj())
    elif op == "install":
        code, msg = install(opts)
        reply_json(code, msg_obj(code < 300, msg))
    elif op == "upload":
        part = int(request.getQueryParam("part") or "0")
        last = request.getQueryParam("last") in ("1", "true")
        code, msg = upload(part, last, body_text)
        reply_json(code, msg_obj(code < 300, msg))
    elif op == "start" or op == "restart":
        if op == "restart":
            stop()
        code, msg = start(opts, request.getApiKey())
        o = msg_obj(code < 300, msg)
        o.put("status", status_obj())
        reply_json(code, o)
    elif op == "stop":
        stop()
        delete(RUN + "/key")
        reply_json(200, msg_obj(True, "stopped; saved API key removed"))
    elif op == "uninstall":
        stop()
        sh("cd " + q(BASE) + " && rm -rf node app data logs run upload home npm-cache node.tgz", timeout_s=120)
        System.getProperties().remove("maxmcp.token")
        reply_json(200, msg_obj(True, "removed the installation under " + BASE))
    elif op == "logs":
        which = request.getQueryParam("which") or "server"
        lines = int(request.getQueryParam("lines") or "200")
        lines = max(1, min(lines, 5000))
        path = {"install": RUN + "/install.log", "out": POD_RUN + "/server.out"}.get(which) or newest_server_log()
        reply(200, tail(path, lines) if path else "", None, "text/plain; charset=utf-8")
    else:
        reply_json(400, msg_obj(False, "unknown op " + str(op)))

def msg_obj(ok, message):
    o = JSONObject()
    o.put("ok", ok)
    o.put("message", message)
    o.put("pod", POD)
    return o

try:
    handle()
except (Exception, Throwable), e:
    try:
        reply_json(500, msg_obj(False, "MAXMCP error: " + str(e)[:1000]))
    except (Exception, Throwable):
        pass
responseBody = ""
