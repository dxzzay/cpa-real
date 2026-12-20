require("dotenv").config();

const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const express = require("express");
const helmet = require("helmet");
const session = require("express-session");
const SQLiteStore = require("connect-sqlite3")(session);
const Database = require("better-sqlite3");
const bcrypt = require("bcryptjs");
const rateLimit = require("express-rate-limit");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";
const dataDir = path.join(__dirname, "data");
fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });

const sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret || sessionSecret.length < 32) {
  throw new Error("Configure SESSION_SECRET com pelo menos 32 caracteres no arquivo .env.");
}
if (!process.env.ADMIN_PASSWORD) {
  throw new Error("Configure ADMIN_PASSWORD no arquivo .env.");
}
if (isProduction && process.env.ADMIN_PASSWORD === "123456789") {
  throw new Error("Altere ADMIN_PASSWORD antes de executar em produção.");
}

const db = new Database(path.join(dataDir, "real-cpa.sqlite"));
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE COLLATE NOCASE,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'admin',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`);

const adminUsername = process.env.ADMIN_USERNAME || "admin";
const adminPassword = process.env.ADMIN_PASSWORD;
const existingAdmin = db.prepare("SELECT id FROM users WHERE username = ?").get(adminUsername);
if (!existingAdmin) {
  const hash = bcrypt.hashSync(adminPassword, 12);
  db.prepare("INSERT INTO users (username, password_hash, role) VALUES (?, ?, 'admin')")
    .run(adminUsername, hash);
}

if (process.platform !== "win32") {
  try { fs.chmodSync(path.join(dataDir, "real-cpa.sqlite"), 0o600); } catch {}
}

if (isProduction) app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'"],
      imgSrc: ["'self'", "data:"],
      connectSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      frameAncestors: ["'none'"],
      formAction: ["'self'"]
    }
  },
  referrerPolicy: { policy: "no-referrer" }
}));
app.use(express.json({ limit: "10kb" }));
app.use(express.urlencoded({ extended: false, limit: "10kb" }));

app.use(session({
  name: "realcpa.sid",
  store: new SQLiteStore({
    db: "sessions.sqlite",
    dir: dataDir,
    table: "sessions",
  }),
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    httpOnly: true,
    secure: isProduction,
    sameSite: "strict",
    maxAge: 1000 * 60 * 60 * 8
  }
}));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 8,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Muitas tentativas. Aguarde 15 minutos e tente novamente." }
});

app.get("/healthz", (_req, res) => res.status(200).json({ ok: true }));
app.get("/", (_req, res) => res.redirect("/login.html"));

// The panel is protected. Unauthenticated visitors are sent back to the login page.
app.get("/painel.html", (req, res, next) => {
  if (!req.session.user) return res.redirect("/login.html");
  return res.sendFile(path.join(__dirname, "public", "painel.html"), (err) => {
    if (err) next(err);
  });
});

app.use(express.static(path.join(__dirname, "public"), {
  index: false,
  dotfiles: "deny",
  fallthrough: true
}));

app.post("/api/login", loginLimiter, async (req, res) => {
  const username = typeof req.body.username === "string" ? req.body.username.trim() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";
  if (!username || !password || username.length > 80 || password.length > 200) {
    return res.status(400).json({ error: "Informe usuário e senha válidos." });
  }

  const user = db.prepare("SELECT id, username, password_hash, role FROM users WHERE username = ?")
    .get(username);
  // Hash fictício reduz diferenças de tempo entre usuário existente e inexistente.
  const fallbackHash = "$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy";
  const valid = await bcrypt.compare(password, user ? user.password_hash : fallbackHash).catch(() => false);
  if (!user || !valid) {
    return res.status(401).json({ error: "Usuário ou senha incorretos." });
  }

  req.session.regenerate((err) => {
    if (err) return res.status(500).json({ error: "Não foi possível iniciar a sessão." });
    req.session.user = { id: user.id, username: user.username, role: user.role };
    req.session.save((saveErr) => {
      if (saveErr) return res.status(500).json({ error: "Não foi possível iniciar a sessão." });
      return res.json({ ok: true, redirect: "/painel.html" });
    });
  });
});

function requireAuth(req, res, next) {
  if (!req.session.user) return res.status(401).json({ error: "Não autenticado." });
  next();
}

app.get("/api/me", requireAuth, (req, res) => {
  res.json({ username: req.session.user.username, role: req.session.user.role });
});

app.post("/api/logout", requireAuth, (req, res) => {
  req.session.destroy((err) => {
    res.clearCookie("realcpa.sid", { httpOnly: true, sameSite: "strict", secure: isProduction });
    if (err) return res.status(500).json({ error: "Não foi possível sair." });
    res.json({ ok: true });
  });
});

app.use((err, _req, res, _next) => {
  // Não expõe detalhes internos ou consultas do banco ao navegador.
  console.error("Erro interno:", err.message);
  res.status(500).json({ error: "Erro interno do servidor." });
});

app.listen(PORT, () => {
  console.log(`REAL CPA disponível em http://localhost:${PORT}/login.html`);
});
