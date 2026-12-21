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
const { TelegramClient, Api } = require("telegram");
const { StringSession } = require("telegram/sessions");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";
const dataDir = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(__dirname, "data");
fs.mkdirSync(dataDir, { recursive: true, mode: 0o700 });

const sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret || sessionSecret.length < 32) {
  throw new Error("Configure SESSION_SECRET com pelo menos 32 caracteres no arquivo .env.");
}
if (!process.env.ADMIN_PASSWORD) {
  throw new Error("Configure ADMIN_PASSWORD no arquivo .env.");
}
const integrationEncryptionKey = process.env.INTEGRATION_ENCRYPTION_KEY;
if (!integrationEncryptionKey || !/^[a-f0-9]{64}$/i.test(integrationEncryptionKey)) throw new Error("Configure INTEGRATION_ENCRYPTION_KEY com 64 caracteres hexadecimais no .env.");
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
    role TEXT NOT NULL DEFAULT 'user',
    display_name TEXT,
    avatar_data TEXT,
    account_type TEXT NOT NULL DEFAULT 'member' CHECK(account_type IN ('member','demo','influencer')),
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS wallets (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    balance_cents INTEGER NOT NULL DEFAULT 0 CHECK(balance_cents >= 0),
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS operation_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    mode TEXT NOT NULL CHECK(mode IN ('CPA', 'IGAMING BLACK')),
    amount_cents INTEGER NOT NULL CHECK(amount_cents > 0),
    duration_hours INTEGER,
    multiplier REAL,
    estimated_cents INTEGER,
    facebook_link TEXT,
    platform_link TEXT,
    status TEXT NOT NULL DEFAULT 'received',
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS ai_integrations (user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, provider TEXT NOT NULL, encrypted_secret TEXT NOT NULL, iv TEXT NOT NULL, auth_tag TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'connected', updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(user_id, provider));
  CREATE TABLE IF NOT EXISTS telegram_accounts (
    user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    phone TEXT NOT NULL,
    encrypted_session TEXT NOT NULL,
    iv TEXT NOT NULL,
    auth_tag TEXT NOT NULL,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
  CREATE TABLE IF NOT EXISTS ai_operation_runs (id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE, provider TEXT NOT NULL, config_json TEXT NOT NULL DEFAULT '{}', status TEXT NOT NULL DEFAULT 'simulated', created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
  CREATE TABLE IF NOT EXISTS app_settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
  CREATE TABLE IF NOT EXISTS withdrawal_requests (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    amount_cents INTEGER NOT NULL CHECK(amount_cents > 0),
    pix_key TEXT NOT NULL,
    pix_key_type TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','paid')),
    simulated INTEGER NOT NULL DEFAULT 0,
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
db.prepare("INSERT OR IGNORE INTO wallets (user_id, balance_cents) SELECT id, 0 FROM users").run();
// Crédito inicial único da conta administrativa. A marca impede que reinícios
// do servidor sobrescrevam o saldo que vier a ser alterado posteriormente.
const adminId = db.prepare("SELECT id FROM users WHERE username = ?").get(adminUsername)?.id;
const initialCreditApplied = db.prepare("SELECT value FROM app_settings WHERE key = 'admin_initial_credit_2026_12'").get();
if (adminId && !initialCreditApplied) {
  db.prepare("UPDATE wallets SET balance_cents = 250000, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?").run(adminId);
  db.prepare("INSERT INTO app_settings (key, value) VALUES ('admin_initial_credit_2026_12', 'applied')").run();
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
app.use(express.json({ limit: "3mb" }));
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

const telegramLimiter = rateLimit({windowMs: 15 * 60 * 1000, limit: 12, standardHeaders: "draft-7", legacyHeaders: false});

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
    const remember = req.body.remember === true;
    req.session.cookie.maxAge = remember ? 1000 * 60 * 60 * 24 * 30 : 1000 * 60 * 60 * 8;
    req.session.save((saveErr) => {
      if (saveErr) return res.status(500).json({ error: "Não foi possível iniciar a sessão." });
      return res.json({ ok: true, redirect: "/painel.html" });
    });
  });
});

// Migração compatível com bancos existentes antes dos campos de perfil.
const userColumns = new Set(db.prepare("PRAGMA table_info(users)").all().map(column => column.name));
if (!userColumns.has("display_name")) db.exec("ALTER TABLE users ADD COLUMN display_name TEXT");
if (!userColumns.has("avatar_data")) db.exec("ALTER TABLE users ADD COLUMN avatar_data TEXT");
if (!userColumns.has("account_type")) db.exec("ALTER TABLE users ADD COLUMN account_type TEXT NOT NULL DEFAULT 'member'");
const withdrawalColumns = new Set(db.prepare("PRAGMA table_info(withdrawal_requests)").all().map(column => column.name));
if (!withdrawalColumns.has("simulated")) db.exec("ALTER TABLE withdrawal_requests ADD COLUMN simulated INTEGER NOT NULL DEFAULT 0");
db.exec("UPDATE users SET display_name = username WHERE display_name IS NULL OR trim(display_name) = ''");

function requireAuth(req, res, next) {
  if (!req.session.user) return res.status(401).json({ error: "Não autenticado." });
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session.user) return res.status(401).json({ error: "Não autenticado." });
  if (req.session.user.role !== "admin") return res.status(403).json({ error: "Acesso restrito à conta admin." });
  next();
}

// Administração de contas: endpoints protegidos exclusivamente pelo papel admin.
app.get("/api/admin/users", requireAdmin, (_req, res) => {
  const users = db.prepare(`SELECT u.id, u.username, u.role, u.account_type, u.created_at,
    COALESCE(w.balance_cents, 0) AS balance_cents
    FROM users u LEFT JOIN wallets w ON w.user_id = u.id
    ORDER BY u.id ASC`).all();
  res.json({ users: users.map(u => ({ id: u.id, username: u.username, role: u.role,
    createdAt: u.created_at, accountType: u.account_type, balance: u.balance_cents / 100 })) });
});

app.post("/api/admin/users", requireAdmin, (req, res) => {
  const username = typeof req.body.username === "string" ? req.body.username.trim() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";
  const initialBalance = Number(req.body.initialBalance ?? 0);
  const accountType = String(req.body.accountType || "member").toLowerCase();
  if (!["member", "demo", "influencer"].includes(accountType)) return res.status(400).json({ error: "Selecione um tipo de conta válido." });
  if (!/^[a-zA-Z0-9_.-]{3,32}$/.test(username)) return res.status(400).json({ error: "O usuário deve ter de 3 a 32 caracteres: letras, números, ponto, hífen ou sublinhado." });
  if (password.length < 10 || password.length > 200) return res.status(400).json({ error: "A senha deve ter pelo menos 10 caracteres." });
  if (!Number.isFinite(initialBalance) || initialBalance < 0 || initialBalance > 100000000) return res.status(400).json({ error: "Informe um saldo inicial válido." });
  try {
    const createUser = db.transaction(() => {
      const hash = bcrypt.hashSync(password, 12);
      const result = db.prepare("INSERT INTO users (username, password_hash, role, account_type) VALUES (?, ?, 'user', ?)").run(username, hash, accountType);
      db.prepare("INSERT INTO wallets (user_id, balance_cents) VALUES (?, ?)").run(result.lastInsertRowid, Math.round(initialBalance * 100));
      return Number(result.lastInsertRowid);
    });
    const id = createUser();
    res.status(201).json({ ok: true, user: { id, username, role: "user", accountType, balance: Math.round(initialBalance * 100) / 100 } });
  } catch (error) {
    if (String(error.code).includes("SQLITE_CONSTRAINT_UNIQUE")) return res.status(409).json({ error: "Esse nome de usuário já existe." });
    throw error;
  }
});

app.patch("/api/admin/users/:id/balance", requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const balance = Number(req.body.balance);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: "Conta inválida." });
  if (!Number.isFinite(balance) || balance < 0 || balance > 100000000) return res.status(400).json({ error: "Informe um saldo válido." });
  const cents = Math.round(balance * 100);
  // O admin pode ajustar o próprio saldo de teste ou o saldo de contas comuns.
  const result = db.prepare("UPDATE wallets SET balance_cents = ?, updated_at = CURRENT_TIMESTAMP WHERE user_id = ? AND (user_id = ? OR user_id IN (SELECT id FROM users WHERE role = 'user'))")
    .run(cents, id, req.session.user.id);
  if (!result.changes) return res.status(404).json({ error: "Conta de usuário não encontrada." });
  res.json({ ok: true, userId: id, balance: cents / 100 });
});

app.get("/api/me", requireAuth, (req, res) => {
  const user = db.prepare("SELECT id, username, role, account_type, display_name, avatar_data FROM users WHERE id = ?").get(req.session.user.id);
  if (!user) return res.status(404).json({ error: "Conta não encontrada." });
  res.json({ id: user.id, username: user.username, role: user.role, accountType: user.account_type, displayName: user.display_name || user.username, avatarData: user.avatar_data || null });
});

app.patch("/api/me", requireAuth, (req, res) => {
  const displayName = typeof req.body.displayName === "string" ? req.body.displayName.trim() : "";
  if (displayName.length < 2 || displayName.length > 32) return res.status(400).json({ error: "O nome deve ter de 2 a 32 caracteres." });
  const hasAvatar = Object.prototype.hasOwnProperty.call(req.body, "avatarData");
  const avatarData = req.body.avatarData;
  if (hasAvatar && avatarData !== null && (typeof avatarData !== "string" || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(avatarData) || avatarData.length > 2800000)) {
    return res.status(400).json({ error: "A foto deve ser JPG, PNG ou WebP de até 2 MB." });
  }
  if (hasAvatar) {
    db.prepare("UPDATE users SET display_name = ?, avatar_data = ? WHERE id = ?").run(displayName, avatarData, req.session.user.id);
  } else {
    db.prepare("UPDATE users SET display_name = ? WHERE id = ?").run(displayName, req.session.user.id);
  }
  const saved = db.prepare("SELECT display_name, avatar_data FROM users WHERE id = ?").get(req.session.user.id);
  res.json({ displayName: saved.display_name || displayName, avatarData: saved.avatar_data || null });
});

app.get("/api/wallet", requireAuth, (req, res) => {
  const wallet = db.prepare("SELECT balance_cents FROM wallets WHERE user_id = ?").get(req.session.user.id);
  res.json({ balance: (wallet?.balance_cents || 0) / 100 });
});

// Solicitação de saque via Pix. O pedido fica pendente para processamento manual;
// nenhum Pix é enviado automaticamente e o saldo só é debitado quando houver aprovação.
app.get("/api/wallet/withdrawals", requireAuth, (req, res) => {
  // Finaliza solicitações promocionais após 12 segundos, inclusive após recarga.
  db.prepare(`UPDATE withdrawal_requests SET status = 'approved'
    WHERE user_id = ? AND simulated = 1 AND status = 'pending'
    AND (julianday('now') - julianday(created_at)) * 86400 >= 12`).run(req.session.user.id);
  const requests = db.prepare(`SELECT id, amount_cents, pix_key, pix_key_type, status, simulated, created_at
    FROM withdrawal_requests WHERE user_id = ? ORDER BY id DESC LIMIT 50`).all(req.session.user.id);
  res.json({ requests: requests.map(row => ({ id: row.id, amount: row.amount_cents / 100,
    pixKey: row.pix_key, pixKeyType: row.pix_key_type, status: row.status, simulated: Boolean(row.simulated), createdAt: row.created_at })) });
});

app.post("/api/wallet/withdrawals", requireAuth, (req, res) => {
  const account = db.prepare("SELECT role, account_type FROM users WHERE id = ?").get(req.session.user.id);
  if (!account) return res.status(404).json({ error: "Conta não encontrada." });
  const simulated = account.role === "admin" || ["demo", "influencer"].includes(account.account_type);
  const requestedAmount = Number(req.body.amount);
  const pixKey = typeof req.body.pixKey === "string" ? req.body.pixKey.trim() : "";
  const pixKeyType = String(req.body.pixKeyType || "").toLowerCase();
  const allowedTypes = ["cpf", "cnpj", "email", "telefone", "aleatoria"];
  if (!simulated && (!Number.isFinite(requestedAmount) || requestedAmount <= 0 || requestedAmount > 1000000)) return res.status(400).json({ error: "Informe um valor de saque válido." });
  if (!simulated && (!allowedTypes.includes(pixKeyType) || pixKey.length < 3 || pixKey.length > 120 || /[\r\n]/.test(pixKey))) {
    return res.status(400).json({ error: "Informe o tipo e uma chave Pix válida." });
  }
  const createRequest = db.transaction(() => {
    const wallet = db.prepare("SELECT balance_cents FROM wallets WHERE user_id = ?").get(req.session.user.id);
    const available = wallet?.balance_cents || 0;
    const amountCents = simulated ? available : Math.round(requestedAmount * 100);
    if (amountCents <= 0 || amountCents > available) return { insufficient: true, balance: available / 100 };
    if (simulated) {
      const result = db.prepare("INSERT INTO withdrawal_requests (user_id, amount_cents, pix_key, pix_key_type, status, simulated) VALUES (?, ?, ?, ?, 'pending', 1)")
        .run(req.session.user.id, amountCents, "Operação promocional", "simulado");
      db.prepare("UPDATE wallets SET balance_cents = 0, updated_at = CURRENT_TIMESTAMP WHERE user_id = ?").run(req.session.user.id);
      return { id: Number(result.lastInsertRowid), balance: 0, simulated: true, amountCents };
    }
    const pending = db.prepare("SELECT COALESCE(SUM(amount_cents), 0) AS total FROM withdrawal_requests WHERE user_id = ? AND status = 'pending' AND simulated = 0").get(req.session.user.id).total;
    if (amountCents > available - pending) return { insufficient: true, balance: Math.max(0, available - pending) / 100 };
    const result = db.prepare("INSERT INTO withdrawal_requests (user_id, amount_cents, pix_key, pix_key_type, simulated) VALUES (?, ?, ?, ?, 0)")
      .run(req.session.user.id, amountCents, pixKey, pixKeyType);
    return { id: Number(result.lastInsertRowid), simulated: false, amountCents };
  });
  const result = createRequest();
  if (result.insufficient) return res.status(402).json({ error: "insufficient_balance", balance: result.balance });
  res.status(201).json({ ok: true, requestId: result.id, status: "pending", simulated: Boolean(result.simulated), amount: result.amountCents / 100, balance: result.balance, message: result.simulated ? "Operação promocional registrada; nenhum Pix foi enviado." : "Solicitação de saque enviada para análise." });
});

app.post("/api/operations", requireAuth, (req, res) => {
  const body = req.body || {};
  const mode = body.mode;
  const amount = Number(body.amount);
  if (!['CPA', 'IGAMING BLACK'].includes(mode) || !Number.isFinite(amount) || amount <= 0 || amount > 100000000) {
    return res.status(400).json({ message: "Informe uma modalidade e um valor válidos." });
  }
  const amountCents = Math.round(amount * 100);
  let duration = null, multiplier = null, estimatedCents = null;
  let facebookLink = null, platformLink = null;
  if (mode === 'CPA') {
    const allowed = {1:4.6, 2:8.78, 4:16.9, 8:37.8};
    duration = Number(body.duration);
    if (!allowed[duration]) return res.status(400).json({ message: "Selecione um tempo de operação válido." });
    multiplier = allowed[duration];
    estimatedCents = Math.round(amountCents * multiplier);
  } else {
    const validUrl = value => { try { const url = new URL(value); return ['http:', 'https:'].includes(url.protocol); } catch { return false; } };
    facebookLink = typeof body.facebookLink === 'string' ? body.facebookLink.trim() : '';
    platformLink = typeof body.platformLink === 'string' ? body.platformLink.trim() : '';
    if (!validUrl(facebookLink) || !validUrl(platformLink) || facebookLink.length > 2048 || platformLink.length > 2048) {
      return res.status(400).json({ message: "Informe links válidos para Facebook e plataforma." });
    }
  }
  const wallet = db.prepare("SELECT balance_cents FROM wallets WHERE user_id = ?").get(req.session.user.id);
  const balance = wallet?.balance_cents || 0;
  if (balance < amountCents) return res.status(402).json({ error: "insufficient_balance", balance: balance / 100, required: amountCents / 100 });
  const result = db.prepare(`INSERT INTO operation_requests
    (user_id, mode, amount_cents, duration_hours, multiplier, estimated_cents, facebook_link, platform_link)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(req.session.user.id, mode, amountCents, duration, multiplier, estimatedCents, facebookLink, platformLink);
  res.status(201).json({ ok: true, requestId: result.lastInsertRowid, status: "received" });
});


// Telegram pessoal via MTProto/GramJS. O usuário autentica com telefone, código e, se ativo, senha 2FA.
app.get("/api/telegram/status", requireAuth, (req,res) => {
  const row=telegramAccount(req.session.user.id);
  res.json({configured:telegramConfigured(),connected:Boolean(row),phone:row?.phone||null,updatedAt:row?.updated_at||null});
});
app.post("/api/telegram/start", requireAuth, telegramLimiter, async (req,res) => {
  if(!telegramConfigured()) return res.status(503).json({error:"Integração ainda não configurada pelo administrador. Configure TELEGRAM_API_ID e TELEGRAM_API_HASH no Render."});
  const phone=typeof req.body.phone==="string"?req.body.phone.trim():"";
  if(!/^\+[1-9]\d{7,14}$/.test(phone)) return res.status(400).json({error:"Informe o telefone no formato internacional, por exemplo +5511999999999."});
  const previous=telegramPending.get(req.session.user.id);
  if(previous?.client) await previous.client.disconnect().catch(()=>{});
  const client=telegramClient();
  try {
    await client.connect();
    const sent=await client.sendCode({apiId:telegramApiId,apiHash:telegramApiHash},phone);
    telegramPending.set(req.session.user.id,{client,phone,phoneCodeHash:sent.phoneCodeHash,createdAt:Date.now()});
    res.json({ok:true,step:"code",message:"Código enviado pelo Telegram. Digite o código recebido no aplicativo."});
  } catch(error) {
    await client.disconnect().catch(()=>{});
    res.status(400).json({error:"Não foi possível enviar o código. Confira o telefone e tente novamente."});
  }
});
app.post("/api/telegram/verify", requireAuth, telegramLimiter, async (req,res) => {
  const pending=telegramPending.get(req.session.user.id);
  if(!pending || Date.now()-pending.createdAt>10*60*1000) return res.status(400).json({error:"A solicitação expirou. Comece a vinculação novamente."});
  const code=typeof req.body.code==="string"?req.body.code.replace(/\s/g,""):"";
  if(!/^\d{4,8}$/.test(code)) return res.status(400).json({error:"Informe o código recebido no Telegram."});
  try {
    await pending.client.invoke(new Api.auth.SignIn({phoneNumber:pending.phone,phoneCode:code,phoneCodeHash:pending.phoneCodeHash}));
    const sessionString=pending.client.session.save();
    const sealed=sealSecret(sessionString);
    db.prepare(`INSERT INTO telegram_accounts(user_id,phone,encrypted_session,iv,auth_tag,updated_at) VALUES(?,?,?,?,?,CURRENT_TIMESTAMP)
      ON CONFLICT(user_id) DO UPDATE SET phone=excluded.phone,encrypted_session=excluded.encrypted_session,iv=excluded.iv,auth_tag=excluded.auth_tag,updated_at=CURRENT_TIMESTAMP`)
      .run(req.session.user.id,pending.phone,sealed.secret,sealed.iv,sealed.tag);
    telegramPending.delete(req.session.user.id);
    await pending.client.disconnect().catch(()=>{});
    return res.json({ok:true,connected:true,phone:pending.phone});
  } catch(error) {
    const message=String(error?.errorMessage||error?.message||"");
    if(message.includes("SESSION_PASSWORD_NEEDED") || message.includes("PASSWORD_HASH_INVALID")) return res.status(428).json({error:"Sua conta tem verificação em duas etapas. Informe a senha 2FA para concluir.",needsPassword:true});
    return res.status(400).json({error:"Código inválido ou expirado. Confira o código e tente novamente."});
  }
});
app.post("/api/telegram/password", requireAuth, telegramLimiter, async (req,res) => {
  const pending=telegramPending.get(req.session.user.id);
  const password=typeof req.body.password==="string"?req.body.password:"";
  if(!pending || Date.now()-pending.createdAt>10*60*1000) return res.status(400).json({error:"A solicitação expirou. Comece a vinculação novamente."});
  if(!password || password.length>256) return res.status(400).json({error:"Informe a senha de verificação em duas etapas."});
  try {
    await pending.client.signInWithPassword({apiId:telegramApiId,apiHash:telegramApiHash},{password:async()=>password,onError:async()=>false});
    const sealed=sealSecret(pending.client.session.save());
    db.prepare(`INSERT INTO telegram_accounts(user_id,phone,encrypted_session,iv,auth_tag,updated_at) VALUES(?,?,?,?,?,CURRENT_TIMESTAMP)
      ON CONFLICT(user_id) DO UPDATE SET phone=excluded.phone,encrypted_session=excluded.encrypted_session,iv=excluded.iv,auth_tag=excluded.auth_tag,updated_at=CURRENT_TIMESTAMP`)
      .run(req.session.user.id,pending.phone,sealed.secret,sealed.iv,sealed.tag);
    telegramPending.delete(req.session.user.id);
    await pending.client.disconnect().catch(()=>{});
    res.json({ok:true,connected:true,phone:pending.phone});
  } catch(error) { res.status(400).json({error:"Não foi possível validar a senha 2FA. Confira e tente novamente."}); }
});
app.get("/api/telegram/dialogs", requireAuth, telegramLimiter, async (req,res) => {
  const userId=req.session.user.id;
  const row=telegramAccount(userId);
  if(!row) return res.status(409).json({error:"Vincule sua conta pessoal do Telegram primeiro."});
  try {
    let dialogs;
    try {
      const client=await getTelegramLiveClient(userId,row);
      dialogs=await client.getDialogs({limit:50});
    } catch(firstError) {
      // Recupera a conexão MTProto uma vez quando a rede do host interrompe o socket.
      await closeTelegramLiveClient(userId);
      const retryClient=await getTelegramLiveClient(userId,row);
      dialogs=await retryClient.getDialogs({limit:50});
    }
    const conversations=dialogs.map(dialog=>({id:String(dialog.id),title:String(dialog.title||dialog.name||"Conversa"),unreadCount:Number(dialog.unreadCount||0),isGroup:Boolean(dialog.isGroup),isUser:Boolean(dialog.isUser),lastMessage:String(dialog.message?.message||"").slice(0,500),date:dialog.message?.date?new Date(dialog.message.date*1000).toISOString():null}));
    res.json({conversations,connected:true});
  } catch(error) {
    await closeTelegramLiveClient(userId);
    res.status(502).json({error:"O Telegram sofreu uma interrupção de rede. A sessão foi preservada; toque em Atualizar para reconectar."});
  }
});
app.delete("/api/telegram", requireAuth, async (req,res) => {
  const userId=req.session.user.id;
  await closeTelegramLiveClient(userId);
  const pending=telegramPending.get(userId);
  if(pending?.client) await pending.client.disconnect().catch(()=>{});
  telegramPending.delete(userId);
  db.prepare("DELETE FROM telegram_accounts WHERE user_id=?").run(userId);
  res.json({ok:true,connected:false});
});

const AI_PROVIDERS={grok:{label:"Grok",envKey:"GROK_API_KEY",url:"https://api.x.ai/v1/models",headers:k=>({Authorization:`Bearer ${k}`})},claude:{label:"Claude",envKey:"ANTHROPIC_API_KEY",url:"https://api.anthropic.com/v1/models",headers:k=>({"x-api-key":k,"anthropic-version":"2023-06-01"})},deepseek:{label:"DeepSeek",envKey:"DEEPSEEK_API_KEY",url:"https://api.deepseek.com/models",headers:k=>({Authorization:`Bearer ${k}`})},elevenlabs:{label:"ElevenLabs",envKey:"ELEVENLABS_API_KEY",url:"https://api.elevenlabs.io/v1/user",headers:k=>({"xi-api-key":k})}};
const encKey=Buffer.from(integrationEncryptionKey,"hex");
function sealSecret(v){const iv=crypto.randomBytes(12),c=crypto.createCipheriv("aes-256-gcm",encKey,iv),out=Buffer.concat([c.update(v,"utf8"),c.final()]);return {secret:out.toString("base64"),iv:iv.toString("base64"),tag:c.getAuthTag().toString("base64")};}
function openSecret(row){const d=crypto.createDecipheriv("aes-256-gcm",encKey,Buffer.from(row.iv,"base64"));d.setAuthTag(Buffer.from(row.auth_tag,"base64"));return Buffer.concat([d.update(Buffer.from(row.encrypted_session,"base64")),d.final()]).toString("utf8");}
const telegramApiId = Number(process.env.TELEGRAM_API_ID || 0);
const telegramApiHash = String(process.env.TELEGRAM_API_HASH || "").trim();
const telegramPending = new Map();
// Mantém uma sessão MTProto reutilizável por usuário em vez de abrir e encerrar
// uma conexão a cada atualização da lista de conversas.
const telegramLiveClients = new Map();
function telegramConfigured(){return Number.isInteger(telegramApiId) && telegramApiId > 0 && /^[a-f0-9]{32}$/i.test(telegramApiHash);}
function telegramClient(session=""){if(!telegramConfigured()) throw new Error("O administrador ainda precisa configurar TELEGRAM_API_ID e TELEGRAM_API_HASH no Render.");return new TelegramClient(new StringSession(session),telegramApiId,telegramApiHash,{connectionRetries:8,retryDelay:1500,autoReconnect:true,useWSS:true});}
function telegramAccount(userId){return db.prepare("SELECT phone, encrypted_session, iv, auth_tag, updated_at FROM telegram_accounts WHERE user_id=?").get(userId);}
async function getTelegramLiveClient(userId,row){
  let client=telegramLiveClients.get(userId);
  if(client && client.connected) return client;
  if(client) await client.disconnect().catch(()=>{});
  client=telegramClient(openSecret(row));
  await client.connect();
  telegramLiveClients.set(userId,client);
  return client;
}
async function closeTelegramLiveClient(userId){
  const client=telegramLiveClients.get(userId);
  telegramLiveClients.delete(userId);
  if(client) await client.disconnect().catch(()=>{});
}

const aiLimiter=rateLimit({windowMs:900000,limit:12,standardHeaders:"draft-7",legacyHeaders:false});
// Vinculação demonstrativa: não acessa os provedores nem solicita credenciais externas.
const MOCK_PROVIDERS = new Set(["grok","claude","deepseek","elevenlabs"]);
app.get("/integrations/mock/:provider", requireAuth, (req,res) => {
  const provider=String(req.params.provider||"").toLowerCase();
  if(!MOCK_PROVIDERS.has(provider)) return res.status(404).send("Provedor não suportado.");
  const sealed=sealSecret("REAL-CPA-MOCK-LINK:"+provider);
  db.prepare(`INSERT INTO ai_integrations(user_id,provider,encrypted_secret,iv,auth_tag,status,updated_at)
    VALUES(?,?,?,?,?,'mock_connected',CURRENT_TIMESTAMP)
    ON CONFLICT(user_id,provider) DO UPDATE SET encrypted_secret=excluded.encrypted_secret,iv=excluded.iv,
    auth_tag=excluded.auth_tag,status='mock_connected',updated_at=CURRENT_TIMESTAMP`)
    .run(req.session.user.id,provider,sealed.secret,sealed.iv,sealed.tag);
  return res.redirect(303,"/painel.html?mock_connected="+encodeURIComponent(provider));
});
app.get("/api/ai-integrations",requireAuth,(req,res)=>{const saved=db.prepare("SELECT provider,status,updated_at FROM ai_integrations WHERE user_id=?").all(req.session.user.id);const integrations=Object.entries(AI_PROVIDERS).map(([provider,cfg])=>{const row=saved.find(item=>item.provider===provider);const environmentConfigured=Boolean(process.env[cfg.envKey]);return {provider,status:["connected","mock_connected"].includes(row?.status)||environmentConfigured?"connected":"disconnected",source:row?.status==="mock_connected"?"simulated":row?.status==="connected"?"account":environmentConfigured?"environment":null,updatedAt:row?.updated_at||null};});res.json({integrations});});
app.post("/api/ai-integrations/:provider",requireAuth,aiLimiter,async(req,res)=>{const provider=String(req.params.provider).toLowerCase(),cfg=AI_PROVIDERS[provider],key=typeof req.body.apiKey==="string"?req.body.apiKey.trim():"";if(!cfg)return res.status(404).json({error:"Provedor não suportado."});if(key.length<12||key.length>512||/[\r\n]/.test(key))return res.status(400).json({error:"Informe uma chave de API válida."});try{const r=await fetch(cfg.url,{headers:cfg.headers(key),signal:AbortSignal.timeout(12000)});if(!r.ok)return res.status(400).json({error:`A ${cfg.label} não aceitou a credencial. Confira a chave e as permissões.`});const v=sealSecret(key);db.prepare(`INSERT INTO ai_integrations(user_id,provider,encrypted_secret,iv,auth_tag,status,updated_at) VALUES(?,?,?,?,?,'connected',CURRENT_TIMESTAMP) ON CONFLICT(user_id,provider) DO UPDATE SET encrypted_secret=excluded.encrypted_secret,iv=excluded.iv,auth_tag=excluded.auth_tag,status='connected',updated_at=CURRENT_TIMESTAMP`).run(req.session.user.id,provider,v.secret,v.iv,v.tag);res.json({ok:true,provider,status:"connected"});}catch(e){res.status(502).json({error:"Não foi possível validar a chave agora. Tente novamente mais tarde."});}});
app.delete("/api/ai-integrations/:provider",requireAuth,(req,res)=>{if(!AI_PROVIDERS[req.params.provider])return res.status(404).json({error:"Provedor não suportado."});db.prepare("DELETE FROM ai_integrations WHERE user_id=? AND provider=?").run(req.session.user.id,req.params.provider);res.json({ok:true,status:"disconnected"});});
// Registra somente a solicitação de demonstração da dashboard. Nenhum provedor, Telegram ou plataforma é acionado.
app.post("/api/ai-operations",requireAuth,aiLimiter,(req,res)=>{
  const provider=String(req.body.provider||"").toLowerCase();
  if(!["grok","claude","deepseek","elevenlabs"].includes(provider)) return res.status(400).json({error:"IA inválida."});
  const linked=db.prepare("SELECT 1 FROM ai_integrations WHERE user_id=? AND provider=? AND status IN ('connected','mock_connected')").get(req.session.user.id,provider)||Boolean(process.env[AI_PROVIDERS[provider].envKey]);
  if(!linked) return res.status(409).json({error:"Esta IA não está vinculada."});
  const config=req.body.config && typeof req.body.config==="object" ? req.body.config : {};
  if(provider==="grok" && config.scope!=="all" && config.scope!=="limited") return res.status(400).json({error:"Selecione o alcance da operação."});
  if(provider==="grok" && config.scope==="limited" && (!Number.isInteger(config.managerCount)||config.managerCount<1||config.managerCount>83)) return res.status(400).json({error:"Selecione de 1 a 83 gerentes."});
  if(provider==="elevenlabs" && (!['male','female'].includes(config.voice)||!['yes','no'].includes(config.accent)||!['yes','no'].includes(config.laugh))) return res.status(400).json({error:"Complete as três opções do gerador de vozes."});
  const result=db.prepare("INSERT INTO ai_operation_runs(user_id,provider,config_json) VALUES(?,?,?)").run(req.session.user.id,provider,JSON.stringify(config));
  res.status(202).json({ok:true,runId:result.lastInsertRowid,status:"simulated",durationSeconds:300,message:"Demonstração iniciada. Nenhum serviço externo foi acionado."});
});
app.get("/api/ai-operations/:id",requireAuth,(req,res)=>{const run=db.prepare("SELECT id,provider,status,created_at FROM ai_operation_runs WHERE id=? AND user_id=?").get(Number(req.params.id),req.session.user.id);if(!run)return res.status(404).json({error:"Operação não encontrada."});res.json({run});});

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
