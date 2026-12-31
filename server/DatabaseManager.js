const registrador = require('./registrador');
const { DuckDBInstance } = require('@duckdb/node-api');
const { crearInstancia } = require('./motor');
const path = require('path');
const fs = require('fs');

/**
 * Connection lanes — one physical DuckDB connection per lane, all on the same
 * DuckDBInstance (so they share the attached database and catalog):
 *
 *   - 'main': user-facing queries (/api/query, exports, chains). The default —
 *             callers that don't pass a lane keep today's behavior.
 *   - 'meta': autocomplete / schema probes (DESCRIBE, information_schema).
 *             Keeps the editor responsive while a long user query runs.
 *   - 'ai':   AI tool queries + amoxsql_ai persistence bookkeeping. Lets the
 *             30s AI timeout interrupt ONLY its own query, and stops AI work
 *             from queueing behind user queries.
 *
 * Per-connection semantics to keep in mind (DuckDB):
 *   - ATTACH/DETACH are instance-wide (shared by all lanes).
 *   - `USE`, `SET` (session scope), LOADed extensions, temp tables and
 *     prepared statements are PER CONNECTION. The codebase uses no temp
 *     tables or prepared statements (verified 2026-07); `USE` is replicated
 *     to every lane on connect/close; session `SET s3_*` and explicit `LOAD`s
 *     happen on 'main' only — other lanes rely on DuckDB's extension
 *     autoloading (on by default) if they ever touch extension functions.
 */
const { JsonDuckDBValueConverter } = require('@duckdb/node-api');
// `analyst` lee lo que se ve en Analyst y `copias` copia sus archivos: así una consulta larga
// de Studio, o un Excel grande a medio copiar, no paran su tabla.
const LANES = ['main', 'meta', 'ai', 'analyst', 'copias'];

/**
 * Sentencias que llevan un secreto dentro: crear o reemplazar un secreto de
 * DuckDB, o fijar a mano una clave de S3/GCS/Azure. No se registran nunca en
 * amox_query_history.
 */
const LLEVA_SECRETO = /\bCREATE\s+(OR\s+REPLACE\s+)?((PERSISTENT|TEMPORARY)\s+)?SECRET\b|\bSET\s+((GLOBAL|SESSION|LOCAL)\s+)?(s3_secret_access_key|s3_access_key_id|s3_session_token|azure_[a-z_]*(key|secret|token|connection_string)[a-z_]*)\b/i;

class DatabaseManager {
    constructor() {
        this.instance = null;
        this.connections = { main: null, meta: null, ai: null };
        this.attachedPath = null;
        this.isDuckLake = false;
        this.alias = 'user_db';
        this._laneFacades = {};

        // Extensions the user has explicitly LOADed. LOAD is per-connection and
        // is lost whenever the instance is recreated (reconnect / open / reset),
        // so we remember them here and re-LOAD after every _initSystem — otherwise
        // opening a database silently drops every activated extension.
        this.loadedExtensions = new Set();

        // Initialize immediately
        this._initSystem();
    }

    async _resetMainSchema() {
        // Drop any user tables in the main schema to simulate a clean slate
        // In :memory: mode this is simpler: just re-init
        await this.reinitializeSystem();
    }

    /**
     * Monta el motor. COALESCIDO por la misma razon que reinitializeSystem: dos
     * _initSystem a la vez crean dos DuckDBInstance, y el segundo pisa
     * this.connections dejando huerfanas unas conexiones que ya se repartieron a
     * peticiones en vuelo. Cuando el GC recoge la instancia abandonada mientras
     * alguien todavia consulta por una de sus conexiones, el binding nativo cae
     * con "bad_weak_ptr" y a partir de ahi el proceso no vuelve.
     */
    async _initSystem() {
        if (this._initInFlight) return this._initInFlight;
        this._initInFlight = this._doInitSystem()
            .finally(() => { this._initInFlight = null; });
        return this._initInFlight;
    }

    async _doInitSystem() {
        registrador.info("[DB Manager] _initSystem (Neo) called.");
        try {
            // New API: explicit create; every lane connects to the SAME instance
            this.instance = await crearInstancia(':memory:');
            for (const lane of LANES) {
                this.connections[lane] = await this.instance.connect();
                await this._aplicarSesion(this.connections[lane]);
            }
            this.attachedPath = null;
            this.isDuckLake = false;
            registrador.info("[DB Manager] System DB initialized (Neo Client, lanes: " + LANES.join(', ') + ").");

            // Lo que vive en memoria de la instancia (el catalogo de fuentes) se
            // pierde con ella: quien lo monta lo vuelve a montar. Sin esperar,
            // y despues de que termine el arranque.
            if (this._alIniciar) setImmediate(() => { try { this._alIniciar(); } catch { /* lo reporta quien lo registro */ } });

            // Las extensiones NO se recargan aqui: las arranca connect() cuando ya
            // ha terminado con la conexion. Ver warmExtensions().
        } catch (e) {
            registrador.error("[DB Manager] FATAL: Could not init system DB", e);
        }
    }

    /**
     * 5.13 (Dec-41): lo que cada conexión necesita tener. Una macro TEMPORAL (las
     * medidas del workspace) es de la conexión que la crea, y AmoxSQL usa varias
     * (los carriles): se crea en todas las que hay y en cada una que se abra
     * después, también tras reiniciar el motor. Por clave: `ponerSesion('medidas', …)`
     * sustituye lo anterior de esa clave.
     */
    async ponerSesion(clave, sentencias) {
        if (!this._sesion) this._sesion = new Map();
        this._sesion.set(clave, Array.isArray(sentencias) ? sentencias : []);
        for (const lane of LANES) {
            const c = this.connections[lane];
            if (c) await this._aplicarSesion(c, [clave]);
        }
    }

    async _aplicarSesion(conn, claves = null) {
        if (!this._sesion || !conn) return;
        for (const [k, sentencias] of this._sesion) {
            if (claves && !claves.includes(k)) continue;
            for (const s of sentencias) {
                try { await conn.run(s); } catch (e) { registrador.aviso(`[DB Manager] sesión (${k}):`, String(e.message || e).split('\n')[0]); }
            }
        }
    }

    /** Se llama cada vez que el motor se monta de nuevo (una instancia nueva). */
    alIniciar(fn) {
        this._alIniciar = typeof fn === 'function' ? fn : null;
    }

    // ─── Extension activation memory ───────────────────────────────────────
    // The endpoints run INSTALL/LOAD; they call rememberExtension so the manager
    // can re-LOAD on the next instance. Startup seeds this set from config so
    // activations survive an app restart, not just a reconnect.
    rememberExtension(name) {
        const safe = String(name || '').trim();
        if (safe) this.loadedExtensions.add(safe);
    }

    forgetExtension(name) {
        this.loadedExtensions.delete(String(name || '').trim());
    }

    getLoadedExtensions() {
        return [...this.loadedExtensions];
    }

    /**
     * LOAD every remembered extension on the 'main' lane. Best-effort per
     * extension: one failure (e.g. binary removed from disk) must not abort the
     * rest or break the connection. Called at the end of _initSystem (where
     * connections.main is freshly set) and by the server on startup.
     */
    async restoreExtensions() {
        if (!this.loadedExtensions || this.loadedExtensions.size === 0) return;
        // Se llama al final de _initSystem: si aun asi no hay carril, el arranque
        // fallo. No se puede pedir uno por _ensureLane sin arriesgar una espera
        // circular con el reinicio que nos esta llamando.
        const conn = this.connections.main;
        if (!conn) return;
        for (const name of this.loadedExtensions) {
            try {
                await conn.run(`LOAD ${name}`);
            } catch (e) {
                registrador.aviso(`[DB Manager] Could not restore extension '${name}':`, e?.message || e);
            }
        }
    }

    /**
     * Ejecuta SQL sobre el carril tal como esta, SIN pasar por _ensureLane.
     *
     * Es lo que necesita el camino de cierre: _ensureLane espera a que termine el
     * reinicio en vuelo, y close() se ejecuta DENTRO de ese mismo reinicio — al
     * pasar por ahi se quedaria esperandose a si mismo. Si el carril ya no existe
     * no hay nada que cerrar, asi que devuelve vacio en vez de montar un motor.
     */
    async _rawQuery(sql, lane = 'main') {
        const conn = this.connections[LANES.includes(lane) ? lane : 'main'];
        if (!conn) return [];
        const reader = await conn.run(sql);
        return reader.getRowObjectsJson();
    }

    /**
     * Arranca la recarga de extensiones SIN esperarla, y devuelve la promesa.
     *
     * Cargarlas cuesta ~390 ms de los ~620 de un reinicio, y no hace falta
     * esperarlas para que la sesion sea usable: DuckDB trae
     * autoload_known_extensions activo, asi que una consulta que necesite una
     * extension conocida la carga sola si aun no llego. Adelantarlas es una
     * optimizacion, no un requisito.
     *
     * OJO CON DONDE SE LLAMA. Los LOAD van por la conexion 'main', y DuckDB
     * serializa las sentencias de una conexion: cualquier SQL que venga despues
     * se encola detras de los cuatro LOAD y tarda lo mismo que si se esperaran,
     * aunque en JavaScript no se este esperando nada. Medido dos veces: lanzandolo
     * en _initSystem el ATTACH se encolaba (653 ms), y lanzandolo al final de
     * connect() se encolaba la creacion de esquemas del endpoint (353 ms).
     *
     * Por eso lo llama el ENDPOINT, DESPUES de responder: ahi si es verdad que no
     * queda nada del arranque de sesion por delante.
     */
    warmExtensions() {
        this.extensionsReady = this.restoreExtensions()
            .catch(e => registrador.aviso('[DB Manager] Extension restore warning:', e?.message || e));
        return this.extensionsReady;
    }

    /** Resolve a lane name to its connection; unknown lanes fall back to 'main'. */
    _conn(lane) {
        return this.connections[LANES.includes(lane) ? lane : 'main'];
    }

    /** Ensure the instance and the requested lane's connection exist. */
    async _ensureLane(lane) {
        // Si hay un reinicio en vuelo, esperarlo en lugar de montar un motor en
        // paralelo. Sin esto, una peticion que entra durante el reinicio ve las
        // conexiones ya anuladas, arranca su propio _initSystem, y el reinicio
        // desecha despues justo la instancia cuyas conexiones acaba de repartir.
        // Reproducido: un solo /api/project/open llegaba a inicializar el motor
        // DOS veces.
        if (this._reinitInFlight) {
            try { await this._reinitInFlight; } catch { /* el reinicio ya reporta */ }
        }
        if (!this.instance || !this.connections.main) {
            await this._initSystem();
        }
        const key = LANES.includes(lane) ? lane : 'main';
        if (!this.connections[key] && this.instance) {
            // Lane lost (e.g. failed init) — reconnect it and restore context
            this.connections[key] = await this.instance.connect();
            await this._aplicarSesion(this.connections[key]);
            if (this.attachedPath) {
                try { await this.connections[key].run(`USE ${this.alias}`); } catch { /* best-effort */ }
            }
        }
        return this._conn(key);
    }

    /**
     * Returns a lightweight facade bound to a lane. It inherits everything
     * from the manager but routes query/systemQuery/queryWithMetadata (and
     * interruptQuery) to the given lane. Lets helpers that receive a
     * "dbManager" (persistence, joinSanityCheck, profiling) run on a lane
     * without changing their signatures.
     */
    lane(laneName) {
        const key = LANES.includes(laneName) ? laneName : 'main';
        if (this._laneFacades[key]) return this._laneFacades[key];
        const mgr = this;
        const facade = Object.create(this);
        facade.query = (sql, options = {}) => mgr.query(sql, { ...options, lane: options.lane || key });
        facade.systemQuery = (sql, options = {}) => mgr.systemQuery(sql, { ...options, lane: options.lane || key });
        facade.queryWithMetadata = (sql, options = {}) => mgr.queryWithMetadata(sql, { ...options, lane: options.lane || key });
        facade.interruptQuery = (l) => mgr.interruptQuery(l || key);
        this._laneFacades[key] = facade;
        return facade;
    }

    // Checkpointing in Neo might differ, but `CHECKPOINT` SQL command works universally
    async checkpoint() {
        await this.query('CHECKPOINT');
    }

    /**
     * Reinicio en caliente del motor.
     *
     * COALESCE OBLIGATORIO: sin esto, dos llamadas concurrentes desmontan a la vez
     * los mismos objetos nativos de DuckDB y el binding revienta con
     * "Invalid Error: bad_weak_ptr" — una referencia debil de C++ a algo ya
     * destruido. A partir de ahi la conexion queda inservible (los schemas de
     * sistema amoxsql_ai y amoxsql_chains desaparecen) y el proceso acaba
     * muriendo, con lo que la app deja de poder abrir proyectos.
     *
     * Pasa facil: /api/project/open llama aqui, y en la bienvenida se puede
     * disparar dos veces seguidas (clic en un proyecto reciente, que ya abre, y
     * despues el boton Open Project). Dos resets encadenados dejan el mismo
     * estado final que uno, asi que coalescer es correcto ademas de seguro.
     */
    async reinitializeSystem() {
        if (this._reinitInFlight) {
            registrador.info("[DB Manager] HARD RESET ya en curso — se reutiliza el que hay.");
            return this._reinitInFlight;
        }
        this._reinitInFlight = this._doReinitializeSystem()
            .finally(() => { this._reinitInFlight = null; });
        return this._reinitInFlight;
    }

    async _doReinitializeSystem() {
        registrador.info("[DB Manager] HARD RESET REQUESTED.");

        // Las extensiones pueden estarse cargando por detras sobre la conexion
        // 'main' (ver warmExtensions). Desmontarla con esos LOAD EN VUELO mata el
        // proceso entero: es la misma clase de fallo que el bad_weak_ptr de dos
        // reinicios concurrentes, un objeto nativo destruido mientras alguien lo
        // sigue usando. Comprobado: sin esta espera, un reinicio justo despues de
        // un connect tumbaba el servidor.
        //
        // Esperar aqui no devuelve el coste al arranque: solo lo paga quien
        // reinicia inmediatamente despues de conectar, que es justo el caso en el
        // que hay algo que soltar.
        if (this.extensionsReady) {
            try { await this.extensionsReady; } catch { /* warmExtensions ya reporto */ }
            this.extensionsReady = null;
        }

        // PASO NUEVO: Intentar cerrar lo que estaba abierto antes de reiniciar
        if (this.connections.main) {
            try {
                registrador.info("[DB Manager] Cleaning up previous connection...");
                await this.close(); // Reutilizamos tu método close para hacer DETACH
            } catch (e) {
                registrador.aviso("[DB Manager] Warning during cleanup:", e);
            }
        }

        // Disconnect every lane explicitly so the old instance releases its
        // resources (the instance itself is abandoned to GC, as before —
        // closeSync() could block on in-flight queries).
        for (const lane of LANES) {
            try { this.connections[lane]?.disconnectSync?.(); } catch { /* best-effort */ }
            this.connections[lane] = null;
        }
        this._laneFacades = {};

        // Damos un pequeño respiro al sistema de archivos (IO) de Windows
        // Windows a veces tarda unos milisegundos en liberar el candado del archivo
        await new Promise(resolve => setTimeout(resolve, 200));

        this.instance = null;

        await this._initSystem();
        registrador.info("[DB Manager] Engine re-initialized.");
    }

    /**
     * ¿Queda algo de la sesion anterior? Una base adjunta, o tablas creadas en
     * la sesion en memoria.
     *
     * Es la condicion para reiniciar el motor al empezar una sesion nueva. La
     * condicion anterior era solo "¿hay un archivo adjunto?", y por eso las
     * tablas creadas en una sesion en memoria SOBREVIVIAN a la siguiente sesion
     * de archivo: seguian en memory.main, invisibles tras el USE del catalogo
     * nuevo pero consultables. Comprobado con traza aislada.
     *
     * La definicion de "tabla del usuario" de aqui es a proposito mas GRUESA que
     * la de userTablesWhereClause() del servidor: aquella decide que enseñar, y
     * esta solo si el motor esta virgen. Ante la duda conviene reiniciar de mas.
     */
    async hasSessionState() {
        if (this.attachedPath) return true;
        try {
            const rows = await this._rawQuery(
                `SELECT count(*) AS n FROM information_schema.tables
                 WHERE table_schema NOT IN ('information_schema', 'pg_catalog')
                   AND table_catalog NOT IN ('fuentes', 'amox_analyst')
                   AND table_catalog NOT LIKE 'amox\\_lago\\_%' ESCAPE '\\'
                   AND table_schema NOT LIKE 'amoxsql%'
                   AND table_schema NOT LIKE 'fts\\_%' ESCAPE '\\'`,
                'meta'
            );
            return Number(rows?.[0]?.n || 0) > 0;
        } catch {
            return true;   // ante la duda, reiniciar: es lento pero correcto
        }
    }

    /**
     * Montar una instancia nueva y volver a abrir la misma base (6.0.1): lo que
     * sólo se puede decidir al crear la instancia —permitir extensiones sin
     * firma— necesita un motor nuevo. Se pierde lo temporal de la sesión (vistas
     * de los cuadernos, macros TEMP vuelven por `ponerSesion`); la base, el modo
     * de lectura y las extensiones recordadas vuelven.
     */
    async reiniciarConLaMismaBase() {
        const ruta = this.attachedPath;
        const readOnly = !!this._readOnly;
        await this.reinitializeSystem();
        if (ruta) await this.connect(ruta, '', { readOnly });
        await this.warmExtensions();
    }

    async connect(dbPath, rootDir, options = {}) {
        registrador.info(`[DB Manager] Request to attach: ${dbPath}`);
        // Una sesion nueva olvida lo que estuviera prestado (dbt): no se recupera.
        this.prestada = null;
        this.alias = 'user_db';

        // 0. Resolve Path
        let fullPath = ':memory:';
        if (dbPath && dbPath !== ':memory:') {
            fullPath = path.isAbsolute(dbPath) ? dbPath : path.join(rootDir, dbPath);
            fullPath = fullPath.replace(/\\/g, '/');
        }
        // Una sesion nueva empieza limpia. Aqui es donde toca garantizarlo: en el
        // modelo actual la sesion arranca al elegir la base, no al elegir la
        // carpeta. Antes ademas lo hacia /api/project/open en cada apertura,
        // reiniciando el motor tambien cuando no habia nada que soltar.
        if (await this.hasSessionState()) {
            await this.reinitializeSystem();
        }
        // Con :memory: no hay nada que adjuntar: el motor recien reiniciado YA es
        // la sesion en memoria. Antes se caia al ATTACH de abajo cuando se venia
        // de un archivo, y dejaba un user_db adjunto sin archivo — un estado que
        // no se parecia al de una sesion en memoria recien abierta.
        if (fullPath === ':memory:') return;

        registrador.info(`[DB Manager] Request to attach: ${fullPath}`);

        // 3. Attach new
        try {
            if (!this.connections.main) await this._initSystem();

            // DuckLake lakehouse (.ducklake) vs. plain DuckDB file — a .ducklake
            // is only a metadata *catalog*; it must be attached through the
            // ducklake extension with the `ducklake:` prefix, or DuckDB opens it
            // as an ordinary database and exposes the raw metadata tables instead
            // of the logical lakehouse tables.
            const isDuckLake = /\.ducklake(\.sqlite)?$/i.test(fullPath);

            if (isDuckLake) {
                // Best-effort install; on a machine with network this is a no-op
                // after the first time, and the extension also autoloads on first
                // use in an ATTACH clause. Offline-first-run will surface a clear
                // error from the ATTACH below.
                try {
                    await this.query(`INSTALL ducklake`);
                    await this.query(`LOAD ducklake`);
                    this.rememberExtension('ducklake');
                    if (/\.ducklake\.sqlite$/i.test(fullPath)) {
                        await this.query(`INSTALL sqlite`);
                        await this.query(`LOAD sqlite`);
                        this.rememberExtension('sqlite');
                    }
                } catch (extErr) {
                    registrador.aviso('[DB Manager] ducklake extension install/load warning:', extErr?.message || extErr);
                }
            }

            const attachSql = this._buildAttachSql(fullPath, isDuckLake, options);
            registrador.info(`[DB Manager] Attaching: ${attachSql}`);

            // Execute SQL ATTACH — instance-wide, visible to every lane
            try {
                await this.query(attachSql);
            } catch (e) {
                // Un lago que viajó con su carpeta (otro proyecto, otra máquina, una
                // carpeta sincronizada con otra letra): el catálogo guarda la ruta de
                // los datos de donde se creó. Si `<lago>.files` está al lado, son esos
                // datos: se abre con ellos. OVERRIDE_DATA_PATH no escribe en el catálogo.
                if (!isDuckLake || !/does not match existing data path/i.test(e?.message || '') || !fs.existsSync(`${fullPath}.files`)) throw e;
                registrador.aviso('[DB Manager] The lake moved: opening it with the data folder next to it.');
                await this.query(attachSql.replace(/\)$/, ', OVERRIDE_DATA_PATH true)'));
            }
            if (!isDuckLake) await this._ajustarAlias(fullPath, options);

            this.attachedPath = fullPath;
            this._readOnly = !!options.readOnly;
            this.isDuckLake = isDuckLake;

            // `USE` is per-connection: replicate it on every lane so unqualified
            // names (and objects created by the AI, e.g. attach_file views)
            // resolve to the same catalog everywhere.
            for (const lane of LANES) {
                await this._ensureLane(lane);
                await this.connections[lane].run(`USE ${this.alias}`);
            }

            registrador.info("[DB Manager] Attach successful.");

            // --- QUERY HISTORY INITIALIZATION (RW ONLY) ---
            // Skipped for DuckLake: writing the amoxsql_ai bookkeeping schema
            // into a lakehouse would pollute the user's versioned data lake with
            // our own tables (and generate snapshots/Parquet for bookkeeping).
            if (!options.readOnly && !isDuckLake) {
                await this._initHistory();
            }

        } catch (e) {
            registrador.error("[DB Manager] Attach failed:", e);
            await this.reinitializeSystem();
            // Una base escrita por un motor más nuevo que el de AmoxSQL (en la 5.x,
            // las de DuckDB 2; en la 6.0, las de un DuckDB que aún no existe).
            if (/database file with version number \d+, but we can only read versions between/i.test(e?.message || '')) {
                throw new Error(`${path.basename(fullPath)} was created by a newer version of the engine than AmoxSQL's, and this AmoxSQL cannot open it. Update AmoxSQL, or have the tool that created it save it in a compatible format (storage_compatibility_version).`);
            }
            throw e;
        }
    }

    /**
     * Build the ATTACH statement for a database file. Plain DuckDB files attach
     * directly; DuckLake catalogs (.ducklake) attach through the ducklake
     * extension with the `ducklake:` prefix and a sibling DATA_PATH directory
     * (`<file>.files/`, DuckLake's default) where the Parquet data lives.
     */
    _buildAttachSql(fullPath, isDuckLake, options = {}) {
        if (isDuckLake) {
            const opts = [`DATA_PATH '${fullPath}.files'`];
            if (options.readOnly) opts.push('READ_ONLY');
            // 5.12 (I8): catálogo SQLite (`x.ducklake.sqlite`): dbt y AmoxSQL a la vez.
            const sqlite = /\.ducklake\.sqlite$/i.test(fullPath) ? 'sqlite:' : '';
            return `ATTACH 'ducklake:${sqlite}${fullPath}' AS ${this.alias} (${opts.join(', ')})`;
        }
        const attachMode = options.readOnly ? '(READ_ONLY)' : '';
        return `ATTACH '${fullPath}' AS ${this.alias} ${attachMode}`.trim();
    }

    /**
     * 5.12: el motor nombra el catálogo de un archivo por su nombre (`tienda.duckdb`
     * → `tienda`), y así guardan sus vistas quienes lo abren directo (dbt, el propio
     * motor): `… FROM "tienda"."main"."stg_orders"`. Adjunta como `user_db`, esas
     * vistas no encuentran su catálogo. Si la base tiene vistas así, se adjunta con
     * su nombre. Si no, sigue siendo `user_db`.
     */
    async _ajustarAlias(fullPath, options = {}) {
        const nombre = path.basename(fullPath).replace(/\.[^.]+$/, '');
        if (!/^[A-Za-z_]\w*$/.test(nombre) || this.alias === nombre) return;
        if (['memory', 'system', 'temp', 'main', 'fuentes', 'amox_analyst', 'user_db'].includes(nombre.toLowerCase())) return;
        const escapado = nombre.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        let hay = 0;
        try {
            const r = await this._rawQuery(`SELECT count(*)::INTEGER AS n FROM duckdb_views() WHERE database_name = '${this.alias}' AND NOT internal
                AND regexp_matches(sql, '(^|[^\\w"])("${escapado}"|${escapado})\\.', 'i')`);
            hay = Number(r?.[0]?.n || 0);
        } catch { return; }
        if (!hay) return;
        const yaHay = await this._rawQuery(`SELECT 1 FROM duckdb_databases() WHERE lower(database_name) = lower('${nombre}')`).catch(() => [{}]);
        if (yaHay?.length) return;
        const reservada = await this._rawQuery(`SELECT 1 FROM duckdb_keywords() WHERE keyword_category = 'reserved' AND lower(keyword_name) = lower('${nombre}')`).catch(() => [{}]);
        if (reservada?.length) return;
        await this._rawQuery(`DETACH ${this.alias}`);
        this.alias = nombre;
        await this._rawQuery(this._buildAttachSql(fullPath, false, options));
        registrador.info(`[DB Manager] ${hay} view(s) name the catalog «${nombre}»: attached as ${this.alias}.`);
    }

    async _initHistory() {
        try {
            // Ensure amoxsql_ai schema exists (may not exist yet if AI persistence hasn't run)
            await this.query(`CREATE SCHEMA IF NOT EXISTS amoxsql_ai`);

            // Create history table in the internal schema (not in main)
            await this.query(`CREATE TABLE IF NOT EXISTS amoxsql_ai.query_history (query TEXT, executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)`);

            // ─── Migration: move data from old main.amox_query_history if it exists ───
            try {
                const oldExists = await this.query(
                    "SELECT count(*) as cnt FROM information_schema.tables WHERE table_schema='main' AND table_name='amox_query_history'"
                );
                if (oldExists[0]?.cnt > 0) {
                    registrador.info('[DB Manager] Migrating amox_query_history → amoxsql_ai.query_history...');
                    await this.query(`INSERT INTO amoxsql_ai.query_history SELECT * FROM main.amox_query_history`);
                    await this.query(`DROP TABLE main.amox_query_history`);
                    registrador.info('[DB Manager] Migration complete.');
                }
            } catch (migErr) {
                registrador.aviso('[DB Manager] History migration skipped:', migErr.message);
            }

            // Prune old records (> 30 days)
            await this.query(`DELETE FROM amoxsql_ai.query_history WHERE executed_at < CURRENT_DATE - INTERVAL '30 days'`);
            await this._tacharSecretosDelHistorial();
            registrador.info("[DB Manager] Query History initialized and pruned.");
        } catch (e) {
            registrador.aviso("[DB Manager] Failed to init history table:", e.message);
        }
    }

    /**
     * Hasta la 5.8, Data Flow fijaba las claves de S3/GCS con query(), que las
     * registraba: el historial de un proyecto que hubiera leído de la nube
     * guarda la clave secreta en claro. _logQuery ya no deja entrar ninguna
     * (LLEVA_SECRETO); esto limpia las que entraron antes.
     *
     * Tacha el VALOR —queda `s3_secret_access_key='***'`— y conserva la entrada:
     * el historial sigue diciendo qué se hizo y cuándo. Es idempotente: sólo
     * toca valores que no empiezan por `*`, así que lo ya tachado no se reescribe
     * en cada conexión.
     */
    async _tacharSecretosDelHistorial() {
        // Los patrones llevan comillas simples dentro, y van DENTRO de un literal
        // SQL: sin duplicarlas, el SQL sale roto (y antes salía).
        const lit = (s) => s.replace(/'/g, "''");
        const enSet = lit(`((s3_secret_access_key|s3_access_key_id|s3_session_token|azure_[a-z_]*(key|secret|token|connection_string)[a-z_]*)\\s*=\\s*)'[^'*][^']*'`);
        const enCreate = lit(`((KEY_ID|SECRET|SESSION_TOKEN|ACCOUNT_KEY|CONNECTION_STRING|CLIENT_SECRET|PASSWORD|TOKEN)\\s+)'[^'*][^']*'`);
        try {
            const [{ n }] = await this.systemQuery(
                `SELECT count(*)::INTEGER AS n FROM amoxsql_ai.query_history
                 WHERE regexp_matches(query, '${enSet}', 'i') OR regexp_matches(query, '${enCreate}', 'i')`
            );
            if (!n) return 0;
            await this.systemQuery(
                `UPDATE amoxsql_ai.query_history
                 SET query = regexp_replace(regexp_replace(query, '${enSet}', '\\1''***''', 'gi'), '${enCreate}', '\\1''***''', 'gi')
                 WHERE regexp_matches(query, '${enSet}', 'i') OR regexp_matches(query, '${enCreate}', 'i')`
            );
            registrador.info(`[DB Manager] Historial: ${n} entrada(s) con un secreto en claro, tachadas.`);
            return n;
        } catch (e) {
            registrador.aviso('[DB Manager] No se pudo revisar el historial en busca de secretos:', e.message);
            return 0;
        }
    }

    async _logQuery(sql) {
        if (!this.attachedPath) return;

        // Filter tagged system queries (comment-based tagging)
        if (sql.trimStart().startsWith('-- AMOX_SYSTEM')) return;

        // Nada que lleve un secreto va al historial, venga de donde venga —
        // también si lo escribe el usuario en el editor. Hasta la 5.8 las
        // lecturas de la nube de Data Flow dejaban aquí la clave en claro.
        if (LLEVA_SECRETO.test(sql)) return;

        // Filter out system queries and self-logging
        const trimmed = sql.trim().toUpperCase();
        if (trimmed.includes('AMOXSQL_AI.QUERY_HISTORY')) return;
        if (trimmed.startsWith('SELECT * FROM "AMOX_QUERY_HISTORY"')) return;
        if (trimmed.startsWith('INSERT INTO AMOX_QUERY_HISTORY')) return;
        if (trimmed.startsWith('PRAGMA')) return;
        if (trimmed.startsWith('EXPLAIN')) return;
        if (trimmed.startsWith('SUMMARIZE')) return;
        if (trimmed.startsWith('DESCRIBE')) return;
        if (trimmed.startsWith('SHOW')) return;
        if (trimmed.startsWith('USE ')) return;
        if (trimmed.startsWith('SELECT VERSION()')) return;
        if (trimmed.startsWith('CREATE TABLE IF NOT EXISTS AMOX_')) return;
        if (trimmed.startsWith('DELETE FROM AMOX_QUERY_HISTORY')) return;

        // Exclude system schema queries
        if (trimmed.includes('FROM INFORMATION_SCHEMA')) return;
        if (trimmed.includes('FROM "INFORMATION_SCHEMA"')) return;
        // Exclude internal schemas
        if (trimmed.includes('AMOXSQL_AI')) return;
        if (trimmed.includes('AMOXSQL_CHAINS')) return;
        if (trimmed.includes('AMOX_QUERY_HISTORY')) return;

        // Batched: one multi-VALUES INSERT every ~3s / 20 entries instead of a
        // bookkeeping INSERT per user query. Rides the 'ai' lane either way.
        if (!this._historyBuffer) this._historyBuffer = [];
        this._historyBuffer.push(sql);
        if (this._historyBuffer.length >= 20) {
            this.flushQueryHistory();
        } else if (!this._historyFlushTimer) {
            this._historyFlushTimer = setTimeout(() => this.flushQueryHistory(), 3000);
            if (this._historyFlushTimer.unref) this._historyFlushTimer.unref();
        }
    }

    /**
     * Flush the pending query-history batch. Called on timer/size, before the
     * history endpoint reads, and on close() so nothing recent is lost.
     */
    async flushQueryHistory() {
        if (this._historyFlushTimer) {
            clearTimeout(this._historyFlushTimer);
            this._historyFlushTimer = null;
        }
        if (!this._historyBuffer || this._historyBuffer.length === 0) return;
        const batch = this._historyBuffer.splice(0);
        const values = batch.map(q => `('${q.replace(/'/g, "''")}')`).join(',');
        try {
            await this._rawQuery(`INSERT INTO amoxsql_ai.query_history (query) VALUES ${values}`, 'ai');
        } catch (e) {
            // History is best-effort bookkeeping — never surface to the caller
        }
    }

    /**
     * Execute a system/internal query that should NOT be logged to history.
     * Prefixes the SQL with a comment tag so _logQuery can identify and skip it.
     * @param {string} sql
     * @param {{lane?: 'main'|'meta'|'ai'}} [options]
     */
    async systemQuery(sql, options = {}) {
        return this.query(`-- AMOX_SYSTEM\n${sql}`, options);
    }

    // ─── Running-query tracking (per lane) ─────────────────────────────────
    // DuckDB's interrupt() cancels whatever runs on the connection — and if
    // nothing runs, the flag can cancel the NEXT statement. Callers that may
    // interrupt (cancel endpoint, client-disconnect) must first check that the
    // query they intend to kill is actually the one running on the lane.
    _setRunning(lane, trackId) {
        if (!this._running) this._running = {};
        this._running[lane] = trackId;
    }
    _clearRunning(lane, trackId) {
        if (this._running && this._running[lane] === trackId) this._running[lane] = null;
    }
    isRunning(lane, trackId) {
        return !!(this._running && this._running[lane] === trackId);
    }

    /**
     * Las consultas que se pueden cancelar van de una en una por carril. Una
     * conexión ya las serializa por dentro, pero sin esto `_running` decía que
     * corría la última en llegar, aunque siguiera esperando detrás de otra: Stop
     * no encontraba a la que corría de verdad. La que se canceló mientras esperaba
     * ni llega a empezar.
     */
    async _porTurno(lane, options, trabajo) {
        if (!options.trackId) return trabajo();
        if (!this._turnos) this._turnos = {};
        const anterior = this._turnos[lane] || Promise.resolve();
        let soltar;
        this._turnos[lane] = new Promise(r => { soltar = r; });
        await anterior;
        try {
            if (options.cancelada?.()) throw new Error('INTERRUPT Error: Interrupted!');
            this._setRunning(lane, options.trackId);
            return await trabajo();
        } finally {
            this._clearRunning(lane, options.trackId);
            soltar();
        }
    }

    /**
     * Run SQL and return rows as JSON-safe objects.
     * @param {string} sql
     * @param {{lane?: 'main'|'meta'|'ai', trackId?: string}} [options] - lane defaults to 'main'
     */
    async query(sql, options = {}) {
        const lane = options.lane || 'main';
        const connection = await this._ensureLane(lane);

        // 6.0 (M1, F3): al historial va sólo lo que pide quien llama (lo que el usuario
        // ejecutó, con su texto), no todo lo que pasa por el motor.
        if (options.historial) this._logQuery(options.historial);

        try {
            // Neo API: run() returns a result with reader-style methods.
            const reader = await this._porTurno(lane, options, () => connection.run(sql));

            // getRowObjectsJson() handles BigInts safely (as strings) and maps headers.
            const rows = await reader.getRowObjectsJson();
            return rows;

        } catch (err) {
            throw new Error(err?.message || String(err));
        }
    }

    /**
     * Run SQL and return { rows, types }.
     * @param {string} sql
     * @param {{lane?: 'main'|'meta'|'ai'}} [options] - lane defaults to 'main'
     */
    async queryWithMetadata(sql, options = {}) {
        const lane = options.lane || 'main';
        const connection = await this._ensureLane(lane);

        // 6.0 (M1, F3): ver query().
        if (options.historial) this._logQuery(options.historial);

        try {
            const reader = await this._porTurno(lane, options, () => connection.run(sql));

            const types = {};
            if (reader.columnNames && reader.columnTypes) {
                const names = reader.columnNames();
                const typeObjs = reader.columnTypes();
                for (let i = 0; i < names.length; i++) {
                    types[names[i]] = typeObjs[i].toString();
                }
            }

            const { rows, cortadoPor } = await this._leerPorLotes(reader, options);
            return { rows, types, cortadoPor };

        } catch (err) {
            throw new Error(err?.message || String(err));
        }
    }

    /**
     * Convierte el resultado a JSON por lotes, cediendo el hilo entre uno y otro.
     * De una vez, con un resultado grande, el servidor no atendía a nadie durante
     * decenas de segundos: Stop ni siquiera podía llegar.
     */
    async _leerPorLotes(result, { maxFilas = Infinity, maxBytes = Infinity, cancelada = null } = {}) {
        const nombres = result.deduplicatedColumnNames();
        const rows = [];
        let bytes = 0;
        for (;;) {
            if (cancelada?.()) throw new Error('INTERRUPT Error: Interrupted!');
            const chunk = await result.fetchChunk();
            if (!chunk || chunk.rowCount === 0) return { rows, cortadoPor: null };
            const lote = chunk.convertRows(JsonDuckDBValueConverter).map((fila) => {
                const o = {};
                for (let i = 0; i < nombres.length; i++) o[nombres[i]] = fila[i];
                return o;
            });
            for (const f of lote) {
                rows.push(f);
                if (rows.length >= maxFilas) return { rows, cortadoPor: 'filas' };
            }
            if (maxBytes !== Infinity) {
                bytes += JSON.stringify(lote).length;
                if (bytes >= maxBytes) return { rows, cortadoPor: 'tamano' };
            }
            await new Promise(setImmediate);
        }
    }

    async close() {
        if (!this.connections.main) return;

        // Persist any batched history entries before the DB goes away
        await this.flushQueryHistory().catch(() => {});

        try {
            registrador.info("[DB Manager] Switching to system context before detaching...");
            // PASO CRÍTICO: "Bajarse de la escalera".
            // Cambiamos a la memoria interna antes de intentar soltar la base de datos externa.
            // `USE` es por conexión: hay que bajarse en TODOS los carriles, o el
            // DETACH fallará porque otro carril sigue "usando" user_db.
            for (const lane of LANES) {
                const conn = this.connections[lane];
                if (!conn) continue;
                try {
                    await conn.run("USE memory");
                } catch (e) {
                    // Si 'memory' falla, intentamos 'main' (depende de la versión de DuckDB)
                    try { await conn.run("USE main"); } catch (e2) { }
                }
            }

            // Ahora que ya no estamos 'usando' user_db, podemos listarlas y desconectarlas
            const dbs = await this._rawQuery("PRAGMA database_list");

            for (const db of dbs) {
                // DuckDB Neo API puede devolver filas como objetos o arrays, aseguramos lectura:
                const name = db.name || db.name;
                const file = db.file || db.file;

                // No tocar la memoria ni el sistema
                if (name === 'memory' || name === 'system') continue;
                // Si no tiene archivo o es :memory:, ignorar
                if (!file || file === ':memory:') continue;

                registrador.info(`[DB Manager] Detaching database: ${name}`);
                try {
                    await this._rawQuery(`DETACH ${name}`);
                    registrador.info(`[DB Manager] ${name} detached successfully.`);
                } catch (e) {
                    registrador.error(`[DB Manager] Failed to detach ${name}:`, e.message);
                }
            }
        } catch (e) {
            registrador.error("[DB Manager] Error during close execution:", e);
        }

        this.attachedPath = null;
        this.isDuckLake = false;
    }

    getCurrentPath() {
        return this.attachedPath || ':memory:';
    }

    /**
     * Soltar la base para que otro proceso la escriba (dbt, fase 2b de la 5.10)
     * sin tirar el motor: sólo DETACH. Las extensiones, el catálogo `fuentes` y
     * las vistas temporales siguen vivos; lo que lea la base falla hasta que se
     * recupere. Devuelve lo prestado, o null si no había base.
     */
    async prestar(quien) {
        if (!this.attachedPath || this.prestada) return this.prestada || null;
        const prestada = {
            quien, desde: new Date().toISOString(),
            ruta: this.attachedPath, isDuckLake: this.isDuckLake, readOnly: !!this._readOnly,
        };
        await this.close();
        this.prestada = prestada;
        registrador.info(`[DB Manager] Base prestada a ${quien}: ${prestada.ruta}`);
        return prestada;
    }

    /**
     * Volver a adjuntar lo prestado. NO pasa por connect(): connect empieza una
     * sesión limpia y reiniciaría el motor (adiós vistas temporales). Aquí se
     * repite sólo el ATTACH y el USE de cada carril.
     */
    async recuperar() {
        const p = this.prestada;
        if (!p) return;
        try {
            await this._ensureLane('main');
            await this.connections.main.run(this._buildAttachSql(p.ruta, p.isDuckLake, { readOnly: p.readOnly }));
            // dbt pudo dejar vistas nuevas que nombran el catálogo por el archivo.
            if (!p.isDuckLake) await this._ajustarAlias(p.ruta, { readOnly: p.readOnly });
            this.attachedPath = p.ruta;
            this.isDuckLake = p.isDuckLake;
            for (const lane of LANES) {
                await this._ensureLane(lane);
                await this.connections[lane].run(`USE ${this.alias}`);
            }
            registrador.info(`[DB Manager] Base recuperada: ${p.ruta}`);
        } finally {
            this.prestada = null;
        }
    }

    /**
     * Interrupt whatever query is running on the given lane ONLY.
     * User cancellation (/api/query/cancel, client disconnect) targets 'main';
     * the AI tool timeout targets 'ai' — neither kills the other's work.
     */
    interruptQuery(lane = 'main') {
        const connection = this._conn(lane);
        if (connection && typeof connection.interrupt === 'function') {
            connection.interrupt();
        }
    }
}

module.exports = new DatabaseManager();
