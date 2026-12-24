#!/usr/bin/env node
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// --- Version ------------------------------------------------------------------

function readVersion() {
  const versionFromEnv = process.env.npm_package_version?.trim();
  if (versionFromEnv) return versionFromEnv;
  try {
    const pkgPath = path.join(__dirname, "package.json");
    const raw = fs.readFileSync(pkgPath, "utf8");
    const pkg = JSON.parse(raw);
    if (typeof pkg?.version === "string" && pkg.version.trim()) {
      return pkg.version.trim();
    }
  } catch {
    // no-op
  }
  return "0.0.0";
}

// --- CLI -> env-var mapping ----------------------------------------------------
// Each entry: [cliFlag, ENV_VAR, isBoolFlag]
// Boolean flags can be used without a value (presence = true) or with true/false.

const PARAM_MAP = [
  // Maximo connection
  ["--maximo-url",              "MAXIMO_URL",                    false],
  ["--maximo-api-key",          "MAXIMO_API_KEY",                false],
  ["--maximo-metadata-api-key", "MAXIMO_METADATA_API_KEY",       false],

  // Transport
  ["--transport",               "MCP_TRANSPORT",                 false],
  ["--port",                    "MCP_SERVER_PORT",               false],

  // Storage / paths
  ["--data-dir",                "MCP_DATA_BASE_DIR",             false],
  ["--logs-dir",                "MCP_LOGS_DIR",                  false],
  ["--log-file",                "MCP_LOG_FILE_PATH",             false],

  // Logging behaviour
  ["--log-to-console",          "MCP_LOG_TO_CONSOLE",            true ],
  ["--force-log-to-console",    "FORCE_LOG_TO_CONSOLE",          true ],
  ["--log-rotate-daily",        "MCP_LOG_ROTATE_DAILY",          true ],
  ["--log-max-mb",              "MCP_LOG_MAX_MB",                false],
  ["--log-max-files",           "MCP_LOG_MAX_FILES",             false],
  ["--debug",                   "MCP_SERVER_DEBUG",              true ],

  // Metadata sync / reconcile
  ["--reconcile-on-startup",    "MCP_RECONCILE_ON_STARTUP",      true ],
  ["--force-reconcile",         "MCP_RECONCILE_ON_RESTART",      true ],
  ["--reconcile-weekly",        "MCP_RECONCILE_WEEKLY_ENABLED",  true ],
  ["--reconcile-weekly-cron",   "MCP_RECONCILE_WEEKLY_CRON",     false],
  ["--reconcile-sync",          "MCP_RECONCILE_SYNC",            true ],
  ["--bg-sync-worker",          "MCP_BG_SYNC_WORKER",            true ],
  ["--reconcile-lazy",          "MCP_RECONCILE_LAZY",            true ],
  ["--reconcile-lazy-ttl",      "MCP_RECONCILE_LAZY_TTL",        false],
  ["--reconcile-lazy-catalog-ttl", "MCP_RECONCILE_LAZY_CATALOG_TTL", false],
  ["--reconcile-lazy-negative-ttl", "MCP_RECONCILE_LAZY_NEGATIVE_TTL", false],

  // Working sets
  ["--ws-persist",              "MCP_WS_PERSIST",                true ],
  ["--ws-ttl-minutes",          "MCP_WS_TTL_MINUTES",            false],
  ["--ws-persist-max-mb",       "MCP_WS_PERSIST_MAX_MB",         false],
  ["--ws-sweep-seconds",        "MCP_WS_SWEEP_SECONDS",          false],

  // Embeddings
  ["--embeddings-mode",         "MCP_EMBEDDINGS_MODE",           false],

  // Audit
  ["--audit-enabled",           "AUDIT_ENABLED",                 true ],
  ["--audit-dir",               "AUDIT_DB_DIR",                  false],
  ["--audit-retention",         "AUDIT_RETENTION_MONTHS",        false],
  ["--audit-flush-interval",    "AUDIT_FLUSH_INTERVAL_MS",       false],
  ["--audit-batch-size",        "AUDIT_BATCH_SIZE",              false],

  // Dev / diagnostic mode
  ["--dev-mode",                "MCP_ENABLE_DEV_MODE",           true ],

  // Read-only tool surface
  ["--readonly",                "MCP_READONLY",                  true ],
  ["--enable-script-get",       "MCP_ENABLE_SCRIPT_GET",         true ],

  // Tool exposure
  ["--disabled-tools",          "MCP_DISABLED_TOOLS",            false],
  ["--enable-server-logs",      "MCP_ENABLE_SERVER_LOGS",        true ],

  // Limits
  ["--max-page-size",           "MCP_MAX_PAGE_SIZE",             false],
  ["--max-attachment-mb",       "MCP_MAX_ATTACHMENT_MB",         false],
  ["--max-report-mb",           "MCP_MAX_REPORT_MB",             false],
  ["--server-log-scan-mb",      "MCP_SERVER_LOG_SCAN_MB",        false],
  ["--max-concurrent-tool-calls", "MCP_MAX_CONCURRENT_TOOL_CALLS", false],

  // Deployment helpers (one-shot, server exits after)
  ["--deploy-pod",              "MCP_POD_DEPLOY",                true ],
  ["--pod-status",              "MCP_POD_STATUS",                true ],
  ["--pod-stop",                "MCP_POD_STOP",                  true ],
  ["--pod-uninstall",           "MCP_POD_UNINSTALL",             true ],
  ["--pod-restart",             "MCP_POD_RESTART",               true ],
  ["--pod-logs",                "MCP_POD_LOGS",                  false],
  ["--pod-log-lines",           "MCP_POD_LOG_LINES",             false],
  ["--pod-identity",            "MCP_POD_IDENTITY",              false],
  ["--pod-maximo-url",          "MCP_POD_MAXIMO_URL",            false],
  ["--pod-base",                "MCP_POD_BASE",                  false],
  ["--pod-env",                 "MCP_POD_ENV",                   false],
  ["--pod-config",              "MCP_POD_CONFIG",                false],
  ["--pod-package",             "MCP_POD_PACKAGE",               false],
  ["--pod-upload",              "MCP_POD_UPLOAD",                true ],
  ["--pod-reinstall",           "MCP_POD_REINSTALL",             true ],
  ["--pod-update-metadata-script", "MCP_POD_UPDATE_METADATA_SCRIPT", true ],

  // HTTP transport: bind address and per-caller Maximo identity
  ["--host",                    "MCP_SERVER_HOST",               false],
  ["--caller-apikey",           "MCP_CALLER_APIKEY",             true ],

  // Maximo Co-Pilot Mode
  ["--copilot-mode",            "MCP_COPILOT_MODE",       true ],
  ["--copilot-auto-provision",  "MCP_COPILOT_AUTO_PROVISION",    true ],

  // Copilot utilities -- management modes (one-shot, server exits after)
  ["--setup-copilot",           "MCP_COPILOT_SETUP",             true ],
  ["--copilot-dry-run",         "MCP_COPILOT_SETUP_DRY_RUN",     true ],
  ["--copilot-status",          "MCP_COPILOT_STATUS",            true ],
  ["--uninstall-copilot",       "MCP_COPILOT_UNINSTALL",         true ],

  // Schema strictness
  ["--strict-tool-schema",      "MCP_STRICT_TOOL_SCHEMA",        true ],

  // OAuth2 -- management modes (one-shot, server exits after)
  ["--setup-oauth",             "MCP_SETUP_OAUTH",               true ],
  ["--oauth-client-id",         "OAUTH_CLIENT_ID",               false],
  ["--oauth-client-secret",     "OAUTH_CLIENT_SECRET",           false],
  ["--oauth-scopes",            "OAUTH_CLIENT_SCOPES",           false],
  ["--list-oauth-clients",      "MCP_LIST_OAUTH_CLIENTS",        true ],
  ["--delete-oauth-client",     "MCP_DELETE_OAUTH_CLIENT",       false],

  // OAuth2 -- runtime
  ["--oauth-token-ttl",         "MCP_OAUTH_TOKEN_TTL",           false],
  ["--oauth-creds-dir",         "MCP_OAUTH_CREDS_DIR",           false],
];

const FLAG_TO_ENV = new Map(PARAM_MAP.map(([flag, env]) => [flag, env]));
const BOOL_FLAGS  = new Set(PARAM_MAP.filter(([,, b]) => b).map(([flag]) => flag));

// --- Help text ----------------------------------------------------------------

function printHelp() {
  const v = readVersion();
  console.log(`maximo-mcp-server v${v}

Usage:
  maximo-mcp-server [options]

Built-in options:
  -h, --help       Show this help message
  -v, --version    Print version

Maximo connection:
  --maximo-url <url>                   MAXIMO_URL          (required)
  --maximo-api-key <key>               MAXIMO_API_KEY      (required)
  --maximo-metadata-api-key <key>      MAXIMO_METADATA_API_KEY  accepted, currently no effect
                                         (metadata always uses MAXIMO_API_KEY)

Transport:
  --transport <stdio|http>             MCP_TRANSPORT       default: stdio
  --port <number>                      MCP_SERVER_PORT     default: 8001

Storage / paths:
  --data-dir <path>                    MCP_DATA_BASE_DIR   persistent base dir (holds data/meta.db)
  --logs-dir <path>                    MCP_LOGS_DIR        log file directory
  --log-file <path>                    MCP_LOG_FILE_PATH   used only for its directory when --logs-dir
                                         is unset; the file is always mcp.log

Logging:
  --log-to-console                     MCP_LOG_TO_CONSOLE       (bool flag)
  --force-log-to-console               FORCE_LOG_TO_CONSOLE     (bool flag)
  --log-rotate-daily                   MCP_LOG_ROTATE_DAILY     (bool flag, default: true)
  --log-max-mb <number>                MCP_LOG_MAX_MB           default: 20
  --log-max-files <number>             MCP_LOG_MAX_FILES        default: 30
  --debug                              MCP_SERVER_DEBUG         (bool flag)

Metadata sync:
  --reconcile-on-startup               MCP_RECONCILE_ON_STARTUP   (bool flag, default: true)
  --force-reconcile                    MCP_RECONCILE_ON_RESTART   force full re-sync (bool flag)
  --reconcile-weekly                   MCP_RECONCILE_WEEKLY_ENABLED (bool flag)
  --reconcile-weekly-cron <expr>       MCP_RECONCILE_WEEKLY_CRON  default: "0 3 * * 0"
  --reconcile-sync                     MCP_RECONCILE_SYNC         block startup until sync done;
                                         writes stderr progress every 15 s (bool flag)
  --bg-sync-worker                     MCP_BG_SYNC_WORKER         spawn sync as a detached
                                         background process; server starts immediately while
                                         sync runs; file lock prevents duplicate workers (bool flag)
  --reconcile-lazy                     MCP_RECONCILE_LAZY         on-demand metadata: no startup sync;
                                         each object structure is fetched when a tool first
                                         needs it and cached in the DB (bool flag, default: off)
  --reconcile-lazy-ttl <seconds>       MCP_RECONCILE_LAZY_TTL     refetch cached metadata after this
                                         long (default: 86400). With --reconcile-lazy,
                                         --force-reconcile and the weekly cron invalidate the cache
  --reconcile-lazy-catalog-ttl <s>     MCP_RECONCILE_LAZY_CATALOG_TTL  refetch the object structure
                                         list after this long (default: 3600)
  --reconcile-lazy-negative-ttl <s>    MCP_RECONCILE_LAZY_NEGATIVE_TTL  remember a not-found or
                                         failed fetch this long before retrying (default: 300)

Working sets:
  --ws-persist                         MCP_WS_PERSIST       keep working sets (loaded records + staged
                                         changes) in <data-dir>/data/workingsets.db so they
                                         survive a restart (bool flag, default: off)
  --ws-ttl-minutes <minutes>           MCP_WS_TTL_MINUTES   idle minutes before a working set
                                         expires (default: 15)
  --ws-persist-max-mb <mb>             MCP_WS_PERSIST_MAX_MB  largest working set persisted
                                         (serialized MB, default: 64); bigger ones stay in
                                         memory only
  --ws-sweep-seconds <seconds>         MCP_WS_SWEEP_SECONDS  how often expired working sets are
                                         removed and the store file shrunk (default: 60,
                                         clamped to 5..3600)

Embeddings:
  --embeddings-mode <none|local>       MCP_EMBEDDINGS_MODE  default: none
    local needs @xenova/transformers installed separately (it is not bundled):
    npm install -g @xenova/transformers. Without it the server falls back to keyword search.

Audit:
  --audit-enabled                      AUDIT_ENABLED            (bool flag, default: false)
  --audit-dir <path>                   AUDIT_DB_DIR
  --audit-retention <months>           AUDIT_RETENTION_MONTHS   default: 12
  --audit-flush-interval <ms>          AUDIT_FLUSH_INTERVAL_MS  default: 500
  --audit-batch-size <number>          AUDIT_BATCH_SIZE         default: 100

Diagnostics:
  --dev-mode                           MCP_ENABLE_DEV_MODE
    Enables mcp_read_logs (this server's own log). mcp_server_status is always registered.

Read-only mode:
  --readonly                           MCP_READONLY
    Suppress write tools. Keeps maximo_get_metadata, os_query_builder
    (opAction=query only), ws_load, ws_next_page, ws_previous_page,
    ws_get_records, ws_remove, ws_get_allowed_actions, ws_list_attachments,
    ws_get_attachment, maximo_get_allowed_actions, maximo_get_url,
    maximo_get_workflow_assignments, maximo_lookup_values, maximo_aggregate,
    maximo_list_reports, maximo_run_report, maximo_integration_errors,
    plus mcp_server_status and mcp_read_logs, and maximo_read_server_log when
    --enable-server-logs is also set.
  --enable-script-get                  MCP_ENABLE_SCRIPT_GET
    With --readonly, also register maximo_invoke_automation_script in a GET-only form.
    Off by default: a script runs server-side code and can change data even on GET, so
    enable it only if the scripts this API user can reach are safe for a read-only server.
    No effect without --readonly.

Tool exposure:
  --disabled-tools <list>              MCP_DISABLED_TOOLS
    Comma-separated tools never to register, in any mode. A trailing * matches a
    prefix (ws_commit*, maximo_dbconfig_*). Entries that match no tool are logged
    at startup and listed by mcp_server_status.
  --enable-server-logs                 MCP_ENABLE_SERVER_LOGS
    Register maximo_read_server_log (tail of Maximo's own Liberty log via streamLog; the API
    user needs the STREAMLOG option of LOGGING). Off by default: the log holds other users'
    data. Never registered with --caller-apikey.
    Separately, the tools that run Maximo automation scripts (maximo_copilot_setup,
    maximo_dbconfig_*, maximo_admin_mode, maximo_sql_query, maximo_system_property,
    maximo_reload_cache) and maximo_appdesigner_edit are registered only with --copilot-mode.

Limits:
  --max-page-size <n>                  MCP_MAX_PAGE_SIZE       largest os_query_builder pageSize
                                         (default 1000; larger values are clamped with a warning)
  --max-attachment-mb <mb>             MCP_MAX_ATTACHMENT_MB   largest attachment up/downloaded (25)
  --max-report-mb <mb>                 MCP_MAX_REPORT_MB       largest BIRT report returned (10)
  --server-log-scan-mb <mb>            MCP_SERVER_LOG_SCAN_MB  most of messages.log scanned (64)
  --max-concurrent-tool-calls <n>      MCP_MAX_CONCURRENT_TOOL_CALLS  parallel tool calls before
                                         server_busy (default 0 = unlimited)

HTTP transport identity and binding:
  --host <address>                     MCP_SERVER_HOST
    Bind address for --transport http (default: all interfaces). Use 127.0.0.1 when only a
    co-located proxy may connect.
  --caller-apikey                      MCP_CALLER_APIKEY
    Run each HTTP request's Maximo calls with the caller's own key from the x-maximo-apikey
    header (their security groups apply). Requests without the header use MAXIMO_API_KEY.
    Working sets are private to the identity that created them. Metadata is always fetched
    with MAXIMO_API_KEY.

Maximo Developer Copilot Mode:
  --copilot-mode                       MCP_COPILOT_MODE
    Enables experimental Maximo Developer Copilot capabilities using Migration
    Manager Object Structures. Requires MIGRATIONMGR in mxe.oslc.validusewith.
    Designed to help coding agents such as Claude and Cursor develop,
    configure, and validate Maximo as a platform.
    Also exposes the automation-script tools listed under "Tool exposure".
  --copilot-auto-provision             MCP_COPILOT_AUTO_PROVISION
    Provision the copilot utilities on every startup instead of only verifying. Off by
    default so a restart never writes configuration to Maximo on its own.

Schema:
  --strict-tool-schema                 MCP_STRICT_TOOL_SCHEMA
    Use strict (no-nullable) JSON Schemas for MCP tools. Removes anyOf:[type,null] patterns
    that can confuse orchestrators. Recommended when connecting an LLM-based orchestrator.

Copilot utilities (one-shot, server exits after):
  --setup-copilot                      MCP_COPILOT_SETUP
    One-shot: install the copilot utility scripts and their signature options,
    print the grants an admin must still make, then exit. Requires --copilot-mode
    plus --maximo-url and --maximo-api-key (or the equivalent env vars).
    Add --copilot-dry-run to preview without writing anything.

  --copilot-status                     MCP_COPILOT_STATUS
    One-shot, READ-ONLY: report what is installed, what is out of date and which
    signature options are still ungranted, then exit.

  --uninstall-copilot                  MCP_COPILOT_UNINSTALL
    One-shot: remove the copilot utility scripts and the signature options this
    server created, then exit. Add --copilot-dry-run to preview.

OAuth2 (HTTP transport only -- always enforced):
  --setup-oauth                        MCP_SETUP_OAUTH
    One-shot: create an OAuth client in the DB, print credentials to stdout, then exit.
    Secret is always printed to stdout. If --oauth-creds-dir is set it is ALSO written to file.
    Requires --data-dir pointing to the existing data directory.
  --oauth-client-id <id>               OAUTH_CLIENT_ID        (optional, auto-generated if omitted)
  --oauth-client-secret <secret>       OAUTH_CLIENT_SECRET    (optional, auto-generated 32-byte hex if omitted)
  --oauth-scopes <scopes>              OAUTH_CLIENT_SCOPES    space or comma-separated, default: "read write delete"

  --list-oauth-clients                 MCP_LIST_OAUTH_CLIENTS
    One-shot: print all registered clients (ids + scopes, no secrets) then exit.

  --delete-oauth-client <id>           MCP_DELETE_OAUTH_CLIENT
    One-shot: remove the named client from the DB then exit.
    To reset a lost secret: --delete-oauth-client <id>, then --setup-oauth with the same id.

  --oauth-token-ttl <seconds>          MCP_OAUTH_TOKEN_TTL    access token lifetime, default: 3600
  --oauth-creds-dir <path>             MCP_OAUTH_CREDS_DIR    directory for OAuth credential files:
                                         oauth-clients.json     -- client list (id/scopes, no secrets), overwritten on every start
                                         oauth-credentials.json -- plain-text secret, written only at creation time

  OAuth notes:
  - Bearer token auth is mandatory on all /mcp routes when using HTTP transport.
  - On first HTTP startup with no clients in the DB, a default client is auto-generated
    and credentials are printed once to stdout. Save them -- the secret is hashed in the DB
    and cannot be recovered. Use --list-oauth-clients + --delete-oauth-client to reset.
  - Token endpoint: POST /oauth/token  (grant_type=client_credentials)
  - Health endpoint: GET /health       (no auth required)

Notes:
  - CLI flags take precedence over environment variables, which take precedence over .env.
    A repeated flag: the last one wins.
  - Boolean flags can be passed bare (--debug) or with a value (--debug true / --debug false).
  - All settings can also be provided as environment variables directly.

Examples:
  # Minimal stdio startup
  maximo-mcp-server --maximo-url https://maximo.example.com --maximo-api-key abc123

  # HTTP transport with persistent storage and dev mode
  maximo-mcp-server \\
    --maximo-url https://maximo.example.com \\
    --maximo-api-key abc123 \\
    --transport http --port 8001 \\
    --data-dir /opt/mcp/data \\
    --logs-dir /opt/mcp/logs \\
    --dev-mode

  # Force a full metadata re-sync
  maximo-mcp-server --maximo-url https://... --maximo-api-key abc123 --force-reconcile
`);
}

// --- Arg parser ---------------------------------------------------------------

// A CLI flag always overwrites the variable: CLI > environment > .env (dotenv never overrides).
// Before 2.1.0 an inherited env value won, so MCP_READONLY=false silently defeated --readonly.
function parseCliArgs(args) {
  const errors = [];
  let i = 0;

  while (i < args.length) {
    const arg = args[i];

    // --flag=value  (equals-sign form)
    const eqIdx = arg.indexOf("=");
    if (arg.startsWith("--") && eqIdx > 2) {
      const flag = arg.slice(0, eqIdx);
      const value = arg.slice(eqIdx + 1);
      const envVar = FLAG_TO_ENV.get(flag);
      if (envVar) process.env[envVar] = value;
      i++;
      continue;
    }

    const envVar = FLAG_TO_ENV.get(arg);
    if (envVar) {
      if (BOOL_FLAGS.has(arg)) {
        const next = args[i + 1];
        const isExplicit =
          next !== undefined &&
          !next.startsWith("--") &&
          ["true", "false", "1", "0", "yes", "no"].includes(next.toLowerCase());

        if (isExplicit) {
          process.env[envVar] = next;
          i += 2;
        } else {
          process.env[envVar] = "true";
          i++;
        }
      } else {
        const value = args[i + 1];
        if (value === undefined || value.startsWith("--")) {
          errors.push(`Missing value for ${arg}`);
          i++;
        } else {
          process.env[envVar] = value;
          i += 2;
        }
      }
      continue;
    }

    // Unknown flag -- skip silently so orchestrators that inject extra flags don't break
    i++;
  }

  return errors;
}

// --- Entry point --------------------------------------------------------------

const args = process.argv.slice(2);

if (args.includes("--version") || args.includes("-v")) {
  console.log(readVersion());
  process.exit(0);
}

if (args.includes("--help") || args.includes("-h")) {
  printHelp();
  process.exit(0);
}

// Parse CLI args before importing the server so env vars are in place
const parseErrors = parseCliArgs(args);
if (parseErrors.length > 0) {
  for (const e of parseErrors) console.error(`[maximo-mcp-server] Error: ${e}`);
  process.exit(1);
}

await import("./dist/server/index.js");
