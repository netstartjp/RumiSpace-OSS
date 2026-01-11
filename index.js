require('dotenv').config();
const express = require('express');
const compression = require('compression');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const db = require('./config/database');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const path = require('path');
const sqlite3 = require('sqlite3').verbose();
const fs = require('fs');
const crypto = require('crypto');
const sharp = require('sharp');
const session = require('express-session');
const {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} = require('@simplewebauthn/server');
const { authenticateToken, optionalAuthenticateToken, isAdmin } = require('./middleware/authMiddleware');
const cron = require('node-cron');
const { Worker } = require('worker_threads');
const UAParser = require('ua-parser-js');
const webpush = require('web-push');
const axios = require('axios');
const http = require('http');
const { Server } = require('socket.io');
const { schnorr } = require('@noble/secp256k1');
const qs = require('querystring');
const https = require('https');
const { spawn } = require('child_process');

const gameDb = require('./config/game-database'); // ☁E�E��E�ームDBをインポ�EチE
db.gameDb = gameDb; // ☁E�E��E�インのdbオブジェクトに統吁E

const gameRoutes = require('./routes/game');

// Mute DB (experimental)
const muteDbPath = path.join(__dirname, 'mute.db');
const muteDb = new sqlite3.Database(muteDbPath);
muteDb.serialize(() => {
  muteDb.run(`CREATE TABLE IF NOT EXISTS mutes (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    muted_user_id INTEGER NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(user_id, muted_user_id)
  )`);
});

const muteDbAll = (sql, params = []) => new Promise((resolve, reject) => {
  muteDb.all(sql, params, (err, rows) => (err ? reject(err) : resolve(rows)));
});

const muteDbRun = (sql, params = []) => new Promise((resolve, reject) => {
  muteDb.run(sql, params, function (err) {
    if (err) return reject(err);
    resolve(this);
  });
});

const getMutedUserIds = async (userId) => {
  const rows = await muteDbAll('SELECT muted_user_id FROM mutes WHERE user_id = ?', [userId]);
  return rows.map(r => r.muted_user_id);
};


// Federation subscriptions (experimental)
const federationSequelize = db.federationSequelize;
const FEDERATION_GLOBAL_USER_ID = 0;
const FEDERATION_RELAY_USERNAME = process.env.FEDERATION_RELAY_USERNAME || 'new_federation_relay';
const FEDERATION_RELAY_EMAIL = process.env.FEDERATION_RELAY_EMAIL || 'federation-relay@zssu.me';
const FEDERATION_RELAY_DISPLAY_NAME = process.env.FEDERATION_RELAY_DISPLAY_NAME || 'Federation Relay / 連合リレー';
const FEDERATION_RELAY_BIO = process.env.FEDERATION_RELAY_BIO
  || 'This is a system-managed relay account that follows external Fediverse accounts so their public posts can be delivered to the Federation timeline. It is not for direct interaction. Blocking this account will stop real-time delivery of new posts from followed external accounts.\nシステム管理のリレーアカウントです。連合タイムライン用に外部Fediverseアカウントをフォローし、公開投稿を受け取るために使われます。個別対応やDMは行いません。このアカウントをブロックすると、フォロー済み外部アカウントの新規投稿のリアルタイム配信が止まります。';
const ensureFederationSubscriptionsTable = async () => {
  if (!federationSequelize) return;
  await federationSequelize.query(`CREATE TABLE IF NOT EXISTS federation_subscriptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER NOT NULL,
    handle TEXT NOT NULL,
    actor_url TEXT NOT NULL,
    inbox_url TEXT,
    outbox_url TEXT,
    display_name TEXT,
    avatar_url TEXT,
    createdAt DATETIME NOT NULL,
    updatedAt DATETIME NOT NULL,
    UNIQUE(user_id, actor_url)
  )`);
};

const upsertFederationSubscription = async (userId, account) => {
  if (!federationSequelize) return;
  await federationSequelize.query(
    `INSERT INTO federation_subscriptions (user_id, handle, actor_url, inbox_url, outbox_url, display_name, avatar_url, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
     ON CONFLICT(user_id, actor_url) DO UPDATE SET
       handle=excluded.handle,
       inbox_url=excluded.inbox_url,
       outbox_url=excluded.outbox_url,
       display_name=excluded.display_name,
       avatar_url=excluded.avatar_url,
       updatedAt=datetime('now')`,
    {
      replacements: [
        userId,
        account.handle,
        account.actorUrl,
        account.inboxUrl || account.sharedInboxUrl,
        account.outboxUrl,
        account.displayName || account.username,
        account.avatar || null
      ]
    }
  );
};

const listFederationSubscriptions = async (userId = FEDERATION_GLOBAL_USER_ID) => {
  if (!federationSequelize) return [];
  const [rows] = await federationSequelize.query(
    'SELECT handle, actor_url, inbox_url, outbox_url, display_name, avatar_url FROM federation_subscriptions WHERE user_id = ? ORDER BY updatedAt DESC',
    { replacements: [userId] }
  );
  return rows || [];
};

const ensureFederationInboxTable = async () => {
  if (!federationSequelize) return;
  await federationSequelize.query(`CREATE TABLE IF NOT EXISTS federation_inbox_posts (
    id TEXT PRIMARY KEY,
    actor_url TEXT NOT NULL,
    handle TEXT,
    display_name TEXT,
    avatar_url TEXT,
    content TEXT,
    link_url TEXT,
    published DATETIME,
    createdAt DATETIME NOT NULL,
    updatedAt DATETIME NOT NULL
  )`);
};

const ensureFederationDeletedTable = async () => {
  if (!federationSequelize) return;
  await federationSequelize.query(`CREATE TABLE IF NOT EXISTS federation_deleted_posts (
    id TEXT PRIMARY KEY,
    actor_url TEXT,
    deletedAt DATETIME NOT NULL
  )`);
};

const ensureFederationRelayUser = async () => {
  let relayUser = await db.User.findOne({ where: { username: FEDERATION_RELAY_USERNAME } });
  if (!relayUser) {
    relayUser = await db.User.findOne({ where: { email: FEDERATION_RELAY_EMAIL } });
    if (relayUser && relayUser.username !== FEDERATION_RELAY_USERNAME) {
      const conflict = await db.User.findOne({ where: { username: FEDERATION_RELAY_USERNAME } });
      if (!conflict || conflict.id === relayUser.id) {
        relayUser.username = FEDERATION_RELAY_USERNAME;
        await relayUser.save();
        await recordUsernameHistory(FEDERATION_RELAY_USERNAME, relayUser.id);
      }
    }
  }
  if (relayUser) {
    const needsBio = relayUser.bio !== FEDERATION_RELAY_BIO;
    const needsEmail = relayUser.email !== FEDERATION_RELAY_EMAIL;
    if (needsBio || needsEmail) {
      relayUser.bio = FEDERATION_RELAY_BIO;
      if (needsEmail) relayUser.email = FEDERATION_RELAY_EMAIL;
      await relayUser.save();
    }
    const [profile, created] = await db.UserProfile.findOrCreate({
      where: { user_id: relayUser.id },
      defaults: { display_name: FEDERATION_RELAY_DISPLAY_NAME }
    });
    if (!created && profile.display_name !== FEDERATION_RELAY_DISPLAY_NAME) {
      profile.display_name = FEDERATION_RELAY_DISPLAY_NAME;
      await profile.save();
    }
    return relayUser;
  }

  const password = crypto.randomBytes(24).toString('hex');
  const passwordHash = await bcrypt.hash(password, 12);
  relayUser = await db.User.create({
    username: FEDERATION_RELAY_USERNAME,
    email: FEDERATION_RELAY_EMAIL,
    password_hash: passwordHash,
    role: 'system',
    bio: FEDERATION_RELAY_BIO
  });
  await recordUsernameHistory(FEDERATION_RELAY_USERNAME, relayUser.id);
  await db.UserProfile.findOrCreate({
    where: { user_id: relayUser.id },
    defaults: { display_name: FEDERATION_RELAY_DISPLAY_NAME }
  });
  return relayUser;
};

ensureFederationSubscriptionsTable().catch((err) => {
  console.error('[Federation] Failed to ensure subscriptions table:', err);
});
ensureFederationInboxTable().catch((err) => {
  console.error('[Federation] Failed to ensure inbox posts table:', err);
});
ensureFederationDeletedTable().catch((err) => {
  console.error('[Federation] Failed to ensure deleted posts table:', err);
});
ensureFederationRelayUser().catch((err) => {
  console.error('[Federation] Failed to ensure relay user:', err);
});
// ☁E�E��E�ーム用ルートをインポ�EチE

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});
const liveBroadcastState = {
  isLive: false,
  startedAt: null,
  broadcasterSocketId: null
};
const port = process.env.PORT || 3000;
const APP_VERSION = require('./package.json').version;

// Startup bonus for specific user (granted once per process start)
(async () => {
  try {
    const askeyUser = await db.User.findOne({ where: { username: 'askey' } });
    if (askeyUser) {
      await db.addZSCoin(askeyUser.id, 500, 'system:startup_bonus', 'Startup bonus for askey');
      console.log('[Startup] Granted 500 ZSCoin to askey.');
    } else {
      console.log('[Startup] User \"askey\" not found; skipped startup bonus.');
    }
  } catch (err) {
    console.error('[Startup] Failed to grant startup bonus to askey:', err);
  }
})();

// Load AI Lab Data
let aiLabData = [];
try {
  aiLabData = require('./data/ai_lab_data.json');
  console.log('[AI Lab] Data loaded successfully.');
} catch (e) {
  console.error('[AI Lab] Failed to load data:', e);
}

// Helper: Calculate Similarity (Simple Keyword + Token Overlap)
function calculateSimilarity(input, entry) {
  const normalizedInput = input.toLowerCase();
  const normalizedContent = entry.content.toLowerCase();
  let score = 0;

  // 1. Keyword Match
  if (entry.keywords && Array.isArray(entry.keywords)) {
    entry.keywords.forEach(keyword => {
      if (normalizedInput.includes(keyword.toLowerCase())) {
        score += 50; // High reward for explicit keyword match
      }
    });
  }

  // 2. Token Overlap (Jaccard-ish)
  const inputTokens = new Set(normalizedInput.split(/\s+/));
  const contentTokens = new Set(normalizedContent.split(/\s+/));
  let overlap = 0;

  inputTokens.forEach(token => {
    if (token.length > 2 && contentTokens.has(token)) {
      overlap++;
    }
  });

  score += overlap * 10;

  return score;
}

// Version Check Middleware
app.use((req, res, next) => {
  res.setHeader('X-App-Version', APP_VERSION);

  if (req.path.startsWith('/api/')) {
    const clientVersion = req.headers['x-app-version'];
    if (clientVersion && clientVersion !== APP_VERSION) {
      res.setHeader('Clear-Site-Data', '"cache"'); // Clear browser cache to force update
      return res.status(409).json({
        message: 'Client version mismatch',
        serverVersion: APP_VERSION,
        clientVersion
      });
    }
  }
  next();
});

// Web Push Configuration
webpush.setVapidDetails(
  `mailto:${process.env.ADMIN_EMAIL || 'admin@zssu.me'}`,
  process.env.VAPID_PUBLIC_KEY,
  process.env.VAPID_PRIVATE_KEY
);

// Helper to send push notifications
async function sendPushNotification(userId, payload) {
  try {
    const subscriptions = await db.PushSubscription.findAll({
      where: { user_id: userId }
    });

    const notifications = subscriptions.map(sub => {
      const pushConfig = {
        endpoint: sub.endpoint,
        keys: {
          p256dh: sub.p256dh,
          auth: sub.auth
        }
      };

      return webpush.sendNotification(pushConfig, JSON.stringify(payload))
        .catch(async (err) => {
          if (err.statusCode === 404 || err.statusCode === 410) {
            // Subscription expired or no longer valid
            await sub.destroy();
          } else {
            console.error('Push send error:', err);
          }
        });
    });

    await Promise.all(notifications);
  } catch (error) {
    console.error('Error in sendPushNotification:', error);
  }
}

// Helper to create a user session and return a token
async function createSession(user, req) {
  const parser = new UAParser(req.headers['user-agent']);
  const device = parser.getResult();
  const deviceInfo = `${device.os.name || 'Unknown OS'} - ${device.browser.name || 'Unknown Browser'}`;

  const session = await db.UserSession.create({
    user_id: user.id,
    user_agent: deviceInfo,
    ip_address: req.ip
  });

  const token = jwt.sign(
    { userId: user.id, username: user.username, sessionId: session.id },
    JWT_SECRET,
    { expiresIn: '90d' }
  );

  return token;
}

// --- Common helpers ---
function normalizeMiAuthHost(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const host = raw.trim().replace(/^https?:\/\//, '');
  if (!host || host.includes('/') || host.includes(' ')) return null;
  return host;
}

function randomSessionId() {
  return crypto.randomBytes(16).toString('hex');
}

async function isUsernameInHistory(username) {
  if (!db.UsernameHistory || !username) return false;
  const existing = await db.UsernameHistory.findOne({ where: { username } });
  return !!existing;
}

async function isFediverseAliasUsed(alias) {
  if (!db.FediverseAlias || !alias) return false;
  const existing = await db.FediverseAlias.findOne({ where: { alias } });
  return !!existing;
}

async function isUsernameUsed(username) {
  if (!username) return false;
  const existingUser = await db.User.findOne({ where: { username } });
  if (existingUser) return true;
  const existingAlias = await isFediverseAliasUsed(username);
  if (existingAlias) return true;
  return isUsernameInHistory(username);
}

async function recordUsernameHistory(username, userId = null) {
  if (!db.UsernameHistory || !username) return;
  try {
    await db.UsernameHistory.findOrCreate({
      where: { username },
      defaults: { user_id: userId || null }
    });
  } catch (err) {
    if (err.name !== 'SequelizeUniqueConstraintError') {
      console.warn('[UsernameHistory] Failed to record username:', err);
    }
  }
}

async function getSiteSettingValue(key, defaultValue = null) {
  if (!db.SiteSetting || !key) return defaultValue;
  const setting = await db.SiteSetting.findOne({ where: { key } });
  if (!setting) return defaultValue;
  return setting.value;
}

async function setSiteSettingValue(key, value) {
  if (!db.SiteSetting || !key) return;
  const [setting, created] = await db.SiteSetting.findOrCreate({
    where: { key },
    defaults: { value: value ?? null }
  });
  if (!created) {
    setting.value = value ?? null;
    await setting.save();
  }
}

async function getMaintenanceMode() {
  const value = await getSiteSettingValue('maintenance_mode', 'false');
  return value === 'true';
}

async function setMaintenanceMode(enabled) {
  await setSiteSettingValue('maintenance_mode', enabled ? 'true' : 'false');
}

const CONTENT_REPORT_CATEGORIES = ['spam', 'harassment', 'copyright', 'sensitive', 'misinformation', 'other'];
const CONTENT_REPORT_STATUS = ['new', 'reviewing', 'resolved'];
const FEDIVERSE_ALIAS_REGEX = /^[A-Za-z0-9]+$/;

async function ensureUniqueUserField(field, base) {
  let candidate = base;
  let counter = 1;
  const where = {};
  while (true) {
    where[field] = candidate;
    const exists = await db.User.findOne({ where });
    if (!exists) {
      if (field === 'username') {
        const inHistory = await isUsernameInHistory(candidate);
        if (!inHistory) return candidate;
      } else {
        return candidate;
      }
    }
    candidate = `${base}_${counter}`;
    counter += 1;
  }
}

// --- Nostr helpers ---
const NOSTR_CHALLENGE_TTL_MS = 5 * 60 * 1000;

function serializeNostrEvent(event) {
  return JSON.stringify([0, event.pubkey, event.created_at, event.kind, event.tags || [], event.content || '']);
}

function nostrEventHash(event) {
  return crypto.createHash('sha256').update(serializeNostrEvent(event)).digest('hex');
}

async function verifyNostrSignature(event) {
  if (!event || !event.pubkey || !event.sig || !event.kind || !event.created_at || !event.tags) {
    throw new Error('Invalid Nostr event structure');
  }
  const hash = nostrEventHash(event);
  return schnorr.verify(event.sig, hash, event.pubkey);
}

// WebAuthn Configuration
const INTERNAL_DOMAIN = process.env.INTERNAL_DOMAIN || process.env.RP_ID || 'zssu.me';
const RP_ID = process.env.RP_ID || INTERNAL_DOMAIN;
const RP_NAME = 'Space';
const ORIGIN = process.env.ORIGIN || `https://${INTERNAL_DOMAIN}`;
const FEDERATION_DOMAIN = process.env.FEDERATION_DOMAIN || 'zspick.site';
const FEDERATION_ORIGIN = process.env.FEDERATION_ORIGIN || `https://${FEDERATION_DOMAIN}`;
const FEDERATION_DOMAIN_ALIASES = (process.env.FEDERATION_DOMAIN_ALIASES || 'rumi-space.net')
  .split(',')
  .map((value) => value.trim())
  .filter(Boolean);
const FEDERATION_ALLOWED_DOMAINS = new Set([FEDERATION_DOMAIN, INTERNAL_DOMAIN, ...FEDERATION_DOMAIN_ALIASES]);

// プロキシ経由のアクセスを信頼�E�E�E�一段のプロキシを想定！E
app.set('trust proxy', 1);

const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret_not_for_prod';

const getUserFromToken = (token) => {
  if (!token) return null;
  try {
    return jwt.verify(token, JWT_SECRET);
  } catch (err) {
    return null;
  }
};

const isAdminUserId = async (userId) => {
  if (!userId) return false;
  const user = await db.User.findByPk(userId, {
    include: [{ model: db.Role, as: 'roles', attributes: ['name'] }]
  });
  return Boolean(user?.roles?.some(role => role.name === 'admin'));
};

const SAUTH_SCOPES = new Set(['account.read', 'posts.read']);
const SAUTH_CODE_TTL_MS = 10 * 60 * 1000;
const SAUTH_TOKEN_TTL_MS = 60 * 60 * 1000;

const ensureSAuthClientOwnerColumn = async () => {
  try {
    const [tables] = await db.sequelize.query("SELECT name FROM sqlite_master WHERE type='table' AND name='sauth_clients'");
    if (!tables || tables.length === 0) {
      return;
    }
    const [rows] = await db.sequelize.query("PRAGMA table_info('sauth_clients')");
    const hasOwner = (rows || []).some((row) => row.name === 'owner_user_id');
    if (!hasOwner) {
      await db.sequelize.query('ALTER TABLE sauth_clients ADD COLUMN owner_user_id INTEGER');
    }
  } catch (err) {
    console.error('[SAuth] Failed to ensure owner_user_id column:', err);
  }
};

ensureSAuthClientOwnerColumn();

const ensureSAuthAuthCodePkceColumns = async () => {
  try {
    const [tables] = await db.sequelize.query("SELECT name FROM sqlite_master WHERE type='table' AND name='sauth_auth_codes'");
    if (!tables || tables.length === 0) {
      return;
    }
    const [rows] = await db.sequelize.query("PRAGMA table_info('sauth_auth_codes')");
    const columnNames = new Set((rows || []).map((row) => row.name));
    const updates = [];
    if (!columnNames.has('code_challenge')) {
      updates.push(db.sequelize.query('ALTER TABLE sauth_auth_codes ADD COLUMN code_challenge TEXT'));
    }
    if (!columnNames.has('code_challenge_method')) {
      updates.push(db.sequelize.query('ALTER TABLE sauth_auth_codes ADD COLUMN code_challenge_method TEXT'));
    }
    if (updates.length) {
      await Promise.all(updates);
    }
  } catch (err) {
    console.error('[SAuth] Failed to ensure PKCE columns:', err);
  }
};

ensureSAuthAuthCodePkceColumns();

const ensureNotificationReactionColumn = async () => {
  if (!db.notificationSequelize) return;
  try {
    const [tables] = await db.notificationSequelize.query("SELECT name FROM sqlite_master WHERE type='table' AND name='notifications'");
    if (!tables || tables.length === 0) return;
    const [rows] = await db.notificationSequelize.query("PRAGMA table_info('notifications')");
    const hasEmoji = (rows || []).some((row) => row.name === 'reaction_emoji');
    if (!hasEmoji) {
      await db.notificationSequelize.query('ALTER TABLE notifications ADD COLUMN reaction_emoji TEXT');
    }
  } catch (err) {
    console.error('[Notification] Failed to ensure reaction_emoji column:', err);
  }
};

ensureNotificationReactionColumn();

const parseScopes = (raw) => {
  if (!raw) return [];
  return raw.split(/\s+/).map((s) => s.trim()).filter(Boolean);
};

const hashSecret = (value) => {
  return crypto.createHash('sha256').update(value).digest('hex');
};

const timingSafeEqual = (a, b) => {
  try {
    const bufA = Buffer.from(a);
    const bufB = Buffer.from(b);
    if (bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
  } catch (err) {
    return false;
  }
};

const base64UrlEncode = (buffer) => {
  return buffer
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
};

const normalizePkceMethod = (method) => {
  if (!method) return 'plain';
  const trimmed = method.trim();
  if (!trimmed) return 'plain';
  const lower = trimmed.toLowerCase();
  if (lower === 'plain') return 'plain';
  if (trimmed.toUpperCase() === 'S256') return 'S256';
  return trimmed;
};

const computePkceChallenge = (verifier, method) => {
  if (method === 'S256') {
    const digest = crypto.createHash('sha256').update(verifier).digest();
    return base64UrlEncode(digest);
  }
  return verifier;
};

const parseOAuthClientCredentials = (req) => {
  const auth = req.headers.authorization || '';
  if (auth.startsWith('Basic ')) {
    try {
      const decoded = Buffer.from(auth.slice(6), 'base64').toString('utf8');
      const [clientId, ...rest] = decoded.split(':');
      const clientSecret = rest.join(':');
      return {
        clientId: (clientId || '').trim(),
        clientSecret: (clientSecret || '').trim()
      };
    } catch (err) {
      return { clientId: '', clientSecret: '' };
    }
  }
  return {
    clientId: (req.body?.client_id || '').trim(),
    clientSecret: (req.body?.client_secret || '').trim()
  };
};

const buildRedirectUri = (redirectUri, params) => {
  const url = new URL(redirectUri);
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, value);
    }
  });
  return url.toString();
};

const sendOAuthRedirectError = (res, redirectUri, status, payload) => {
  if (redirectUri) {
    return res.redirect(302, buildRedirectUri(redirectUri, payload));
  }
  return res.status(status).json(payload);
};

const authenticateSAuth = async (req, res, next) => {
  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : null;
  if (!token) {
    return res.status(401).json({ message: 'Missing token' });
  }
  const record = await db.SAuthAccessToken.findOne({ where: { token } });
  if (!record) {
    return res.status(401).json({ message: 'Invalid token' });
  }
  if (record.revoked || record.expires_at <= new Date()) {
    return res.status(401).json({ message: 'Token expired' });
  }
  req.sauth = record;
  next();
};

// Session configuration for WebAuthn challenges
app.use(session({
  secret: JWT_SECRET,
  resave: true, // Force session to be saved back to the session store
  saveUninitialized: true, // Force a session that is "uninitialized" to be saved to the store
  proxy: true, // Required for secure cookies behind a proxy
  cookie: {
    secure: process.env.NODE_ENV === 'production', // Passkeys require HTTPS in production
    httpOnly: true,
    maxAge: 60000 * 5, // 5 minutes
    sameSite: 'lax'
  }
}));

db.credentialsSequelize.sync()
  .then(async () => {
    // Check and add 'name' column if it doesn't exist (SQLite doesn't support ADD COLUMN IF NOT EXISTS easily in some versions)
    try {
      const tableInfo = await db.credentialsSequelize.getQueryInterface().describeTable('authenticators');
      if (!tableInfo.name) {
        await db.credentialsSequelize.getQueryInterface().addColumn('authenticators', 'name', {
          type: db.Sequelize.STRING,
          allowNull: true
        });
        console.log('[DB] Added "name" column to authenticators table');
      }
    } catch (err) {
      console.error('[DB] Error checking/adding name column to authenticators:', err);
    }
  });


// Helper to get profile info (display names, icons, banners) from separate DB
async function attachProfileInfo(users) {
  if (!users) return users;
  const isArray = Array.isArray(users);
  const userList = isArray ? users : [users];

  const targetUsers = [];
  userList.forEach(item => {
    if (item.username) targetUsers.push(item);
    if (item.user && item.user.username) targetUsers.push(item.user);
  });

  const userIds = [...new Set(targetUsers.map(u => u.id))];
  if (userIds.length === 0) return users;

  const profiles = await db.UserProfile.findAll({
    where: { user_id: { [db.Sequelize.Op.in]: userIds } }
  });

  targetUsers.forEach(u => {
    const profile = profiles.find(p => p.user_id === u.id);
    const displayName = profile ? profile.display_name : null;
    const forcePasswordless = profile ? !!profile.force_passwordless : false;
    const notifyComment = profile ? !!profile.notify_comment : true;
    const notifyReply = profile ? !!profile.notify_reply : true;
    const iconPath = profile ? profile.icon_path : null;
    const bannerPath = profile ? profile.banner_path : null;

    if (u.dataValues) {
      u.dataValues.display_name = displayName;
      u.dataValues.force_passwordless = forcePasswordless;
      u.dataValues.notify_comment = notifyComment;
      u.dataValues.notify_reply = notifyReply;
      u.dataValues.icon_path = iconPath;
      u.dataValues.banner_path = bannerPath;
    }
    u.display_name = displayName;
    u.force_passwordless = forcePasswordless;
    u.notify_comment = notifyComment;
    u.notify_reply = notifyReply;
    u.icon_path = iconPath;
    u.banner_path = bannerPath;
  });

  return users;
}

// Helper to attach ad info (is_promoted status) to posts
async function attachAdInfo(posts) {
  if (!posts) return posts;
  const isArray = Array.isArray(posts);
  const postList = isArray ? posts : [posts];

  const postIds = postList.map(p => p.id);
  if (postIds.length === 0) return posts;

  try {
    const activeAds = await db.Ad.findAll({
      where: {
        post_id: { [db.Sequelize.Op.in]: postIds },
        status: 'active',
        start_date: { [db.Sequelize.Op.lte]: new Date() },
        end_date: { [db.Sequelize.Op.gte]: new Date() }
      }
    });

    const adPostIds = new Set(activeAds.map(ad => ad.post_id));

    postList.forEach(p => {
      const isPromoted = adPostIds.has(p.id);
      if (p.dataValues) {
        p.dataValues.is_promoted = isPromoted;
      }
      p.is_promoted = isPromoted;
    });
  } catch (e) {
    console.error("Error attaching ad info", e);
  }

  return posts;
}

async function injectAdsIntoPosts(rows) {
  let postsWithAds = [...rows];
  try {
    const minGap = 15;
    const targetSlots = Math.floor(rows.length / minGap);
    if (targetSlots > 0) {
      const ads = await db.Ad.findAll({
        where: {
          status: 'active',
          start_date: { [db.Sequelize.Op.lte]: new Date() },
          end_date: { [db.Sequelize.Op.gte]: new Date() }
        },
        order: db.Sequelize.literal('RANDOM()')
      });

      if (ads.length > 0) {
        const adPostIds = [...new Set(ads.map(a => a.post_id))];
        const adPostIdSet = new Set(adPostIds);
        rows.forEach((post) => {
          if (adPostIdSet.has(post.id)) {
            post.setDataValue('is_promoted', true);
          }
        });

        const adPosts = await db.Post.findAll({
          where: { id: adPostIds },
          include: [{
            model: db.User,
            as: 'user',
            attributes: ['id', 'username'],
            include: [{ model: db.Role, as: 'roles', attributes: ['name', 'color'] }]
          }]
        });

        await attachProfileInfo(adPosts);

        const adPostsMarked = adPosts.map(p => {
          const pj = p.toJSON();
          pj.is_promoted = true;
          return pj;
        });

        const existingIds = new Set(rows.map(r => r.id));
        let candidateAds = adPostsMarked.filter(ap => !existingIds.has(ap.id));
        if (candidateAds.length === 0) {
          candidateAds = adPostsMarked;
        }

        if (candidateAds.length > 0) {
          const adProbability = Math.min(0.6, (targetSlots / rows.length) * 2.5);
          const injected = [];
          let sinceLastAd = 0;

          rows.forEach((post) => {
            injected.push(post);
            sinceLastAd += 1;

            if (sinceLastAd >= minGap && Math.random() < adProbability) {
              const adPost = candidateAds[Math.floor(Math.random() * candidateAds.length)];
              injected.push(adPost);
              sinceLastAd = 0;
            }
          });

          postsWithAds = injected;
        }
      }
    }
  } catch (e) { console.error("Ad injection error", e); }

  return postsWithAds;
}

async function fetchReactionSummary(postIds, userId = null) {
  if (!db.Reaction || !db.reactionsSequelize) return new Map();
  const ids = (postIds || []).filter(Boolean);
  if (ids.length === 0) return new Map();
  const placeholders = ids.map(() => '?').join(',');
  const [rows] = await db.reactionsSequelize.query(
    `SELECT post_id, emoji, COUNT(*) as count
     FROM reactions
     WHERE post_id IN (${placeholders})
     GROUP BY post_id, emoji`,
    { replacements: ids }
  );
  const summary = new Map();
  (rows || []).forEach((row) => {
    const postId = row.post_id;
    if (!summary.has(postId)) summary.set(postId, []);
    summary.get(postId).push({
      emoji: row.emoji,
      count: Number(row.count) || 0,
      me: false
    });
  });

  if (userId) {
    const [mine] = await db.reactionsSequelize.query(
      `SELECT post_id, emoji
       FROM reactions
       WHERE user_id = ? AND post_id IN (${placeholders})`,
      { replacements: [userId, ...ids] }
    );
    (mine || []).forEach((row) => {
      const postId = row.post_id;
      if (!summary.has(postId)) summary.set(postId, []);
      const list = summary.get(postId);
      let entry = list.find((item) => item.emoji === row.emoji);
      if (!entry) {
        entry = { emoji: row.emoji, count: 0, me: true };
        list.push(entry);
      }
      entry.me = true;
    });
  }

  summary.forEach((list) => {
    list.sort((a, b) => b.count - a.count);
  });

  return summary;
}

async function attachReactionsToPosts(posts, userId = null) {
  if (!posts) return posts;
  const isArray = Array.isArray(posts);
  const list = isArray ? posts : [posts];
  const ids = list.map((post) => post.id).filter(Boolean);
  if (ids.length === 0) return posts;
  const summary = await fetchReactionSummary(ids, userId);
  list.forEach((post) => {
    const reactions = summary.get(post.id) || [];
    if (post.dataValues) {
      post.dataValues.reactions = reactions;
    }
    post.reactions = reactions;
  });
  return posts;
}

async function buildPostPayload(postId) {
  const post = await db.Post.findByPk(postId, {
    include: [{
      model: db.User,
      as: 'user',
      attributes: ['id', 'username'],
      include: [{ model: db.Role, as: 'roles', attributes: ['name', 'color'] }]
    }]
  });
  if (!post) return null;
  await attachProfileInfo(post);
  return post.toJSON();
}

// Hashtag helpers
function extractHashtags(...texts) {
  const tagSet = new Set();
  const regex = /#[\p{L}\p{N}_]+/gu;
  texts.filter(Boolean).forEach(text => {
    const matches = text.match(regex);
    if (matches) {
      matches.forEach(tag => {
        const clean = tag.slice(1).toLowerCase();
        if (clean) tagSet.add(clean);
      });
    }
  });
  return Array.from(tagSet);
}

async function syncHashtagsForPost(post, ...texts) {
  if (!post || !post.id) return;
  const tags = extractHashtags(...texts);
  if (!tags.length) return;

  for (const tagName of tags) {
    const [hashtag] = await db.Hashtag.findOrCreate({ where: { name: tagName } });
    await db.PostHashtag.findOrCreate({
      where: { post_id: post.id, hashtag_id: hashtag.id },
      defaults: { post_id: post.id, hashtag_id: hashtag.id }
    });
  }
}

// Helper to add ZSCoin
async function addZSCoin(userId, amount, type = 'reward', description = 'System Reward', senderId = null) {
  try {
    const [coin, created] = await db.ZSCoin.findOrCreate({
      where: { user_id: userId },
      defaults: { balance: 0 }
    });

    // Check if it's a deduction (negative amount)
    const isDeduction = amount < 0;
    const absAmount = Math.abs(amount);

    if (isDeduction) {
      await coin.decrement('balance', { by: absAmount });
    } else {
      await coin.increment('balance', { by: absAmount });
    }

    // Log transaction
    // If it's a deduction, the user is the sender. If it's a reward, the user is the receiver.
    await db.ZSCoinTransaction.create({
      sender_id: isDeduction ? userId : senderId,
      receiver_id: isDeduction ? null : userId,
      amount: absAmount,
      type: type,
      description: description
    });

    console.log(`[ZSCoin] ${isDeduction ? 'Deducted' : 'Added'} ${absAmount} coins to user ${userId} (${type})`);
  } catch (err) {
    console.error(`[ZSCoin] Error processing ${amount} coins for user ${userId}:`, err);
  }
}

// Gacha helpers (JST-based)
const GACHA_REWARDS = [1, 5, 10, 50, 100, 200];
const GACHA_WEIGHTS = [60, 20, 10, 6, 3, 1];
const GACHA_EVENTS = [
  {
    key: 'daily_free',
    title: 'Daily Free Gacha',
    everyday: true,
    startHour: 0,
    startMinute: 0,
    endHour: 23,
    endMinute: 59,
    maxDraws: 1
  },
  {
    key: 'year_end_free',
    title: 'Year-end Free Gacha',
    month: 12,
    day: 31,
    startHour: 22,
    startMinute: 30,
    endHour: 23,
    endMinute: 59,
    maxDraws: 5
  },
  {
    key: 'new_year_three_days',
    title: 'New Year Free Gacha',
    month: 1,
    days: [1, 2, 3],
    startHour: 0,
    startMinute: 0,
    endHour: 23,
    endMinute: 59,
    maxDraws: 3
  }
];

function getJstParts(date = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Tokyo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).formatToParts(date);

  const map = {};
  parts.forEach(part => {
    if (part.type !== 'literal') {
      map[part.type] = parseInt(part.value, 10);
    }
  });

  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour: map.hour,
    minute: map.minute
  };
}

function getJstDayRange(date = new Date()) {
  const parts = getJstParts(date);
  const startUtcMs = Date.UTC(parts.year, parts.month - 1, parts.day, 0, 0, 0) - (9 * 60 * 60 * 1000);
  const endUtcMs = Date.UTC(parts.year, parts.month - 1, parts.day, 23, 59, 59, 999) - (9 * 60 * 60 * 1000);
  return { start: new Date(startUtcMs), end: new Date(endUtcMs) };
}

function isEventDay(parts, event) {
  if (event.everyday) return true;
  if (parts.month !== event.month) return false;
  if (event.day) return parts.day === event.day;
  if (event.days) return event.days.includes(parts.day);
  return false;
}

function isWithinEventWindow(parts, event) {
  if (!isEventDay(parts, event)) return false;
  const minutes = parts.hour * 60 + parts.minute;
  const start = event.startHour * 60 + event.startMinute;
  const end = event.endHour * 60 + event.endMinute;
  return minutes >= start && minutes < end;
}

function pickGachaReward() {
  const total = GACHA_WEIGHTS.reduce((sum, weight) => sum + weight, 0);
  let roll = Math.random() * total;
  for (let i = 0; i < GACHA_REWARDS.length; i += 1) {
    roll -= GACHA_WEIGHTS[i];
    if (roll < 0) return GACHA_REWARDS[i];
  }
  return GACHA_REWARDS[GACHA_REWARDS.length - 1];
}


// Fediverse account lookup
function parseFediverseHandle(query) {
  const trimmed = (query || '').trim();
  const match = trimmed.match(/^@?([^@]+)@([^@]+)$/);
  if (!match) return null;
  return { username: match[1], host: match[2] };
}

async function fetchFediverseAccount(query) {
  const parsed = parseFediverseHandle(query);
  if (!parsed) return null;
  const { username, host } = parsed;
  const resource = `acct:${username}@${host}`;
  const webfingerUrl = `https://${host}/.well-known/webfinger?resource=${encodeURIComponent(resource)}`;

  try {
    const wfRes = await axios.get(webfingerUrl, {
      headers: { 'Accept': 'application/jrd+json, application/json' },
      timeout: 5000
    });
    const links = Array.isArray(wfRes.data?.links) ? wfRes.data.links : [];
    const selfLink = links.find(link => link.rel === 'self' && link.type && link.type.includes('application/activity+json'));
    const profileLink = links.find(link => link.rel === 'http://webfinger.net/rel/profile-page');
    const actorUrl = selfLink?.href;
    if (!actorUrl) return null;

    const actorRes = await axios.get(actorUrl, {
      headers: { 'Accept': 'application/activity+json, application/ld+json; profile="https://www.w3.org/ns/activitystreams"' },
      timeout: 5000
    });
    const actor = actorRes.data || {};

    return {
      handle: `@${username}@${host}`,
      username,
      host,
      actorUrl,
      profileUrl: profileLink?.href || actorUrl,
      url: (typeof actor.url === 'string' ? actor.url : actor.url?.href) || profileLink?.href || actorUrl,
      displayName: actor.name || actor.preferredUsername || username,
      avatar: actor.icon?.url || null,
      summary: actor.summary || actor.note || '',
      inboxUrl: actor.inbox || null,
      outboxUrl: actor.outbox || null,
      sharedInboxUrl: actor.endpoints?.sharedInbox || null
    };
  } catch (error) {
    console.warn('[Fediverse] WebFinger lookup failed:', error.message);
    return null;
  }
}

const stripHtml = (value) => {
  if (!value) return '';
  return value
    .replace(/<\s*br\s*\/?>/gi, '\n')
    .replace(/<\/\s*p\s*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .trim();
};
const federationFetchHeaders = { 'Accept': 'application/activity+json, application/ld+json; profile="https://www.w3.org/ns/activitystreams"' };

async function fetchActorProfile(actorUrl) {
  if (!actorUrl) return null;
  try {
    const res = await axios.get(actorUrl, { headers: federationFetchHeaders, timeout: 8000 });
    const actor = res.data || {};
    const host = (() => {
      try { return new URL(actorUrl).host; } catch (e) { return null; }
    })();
    const username = actor.preferredUsername || actor.name || null;
    const handle = username && host ? `@${username}@${host}` : null;
    return {
      handle,
      displayName: actor.name || actor.preferredUsername || null,
      avatarUrl: actor.icon?.url || null
    };
  } catch (err) {
    console.warn('[Federation] Actor fetch failed:', err.message);
    return null;
  }
}

async function fetchOutboxItems(outboxUrl, limit = 20) {
  if (!outboxUrl) return [];
  const headers = federationFetchHeaders;
  const fetchJson = async (url) => {
    const res = await axios.get(url, { headers, timeout: 8000 });
    return res.data;
  };
  const resolveItem = async (item) => {
    if (!item) return null;
    let activity = item;
    if (typeof activity === 'string') {
      try {
        activity = await fetchJson(activity);
      } catch (err) {
        return null;
      }
    }
    if (activity?.type === 'Create' && typeof activity.object === 'string') {
      try {
        const obj = await fetchJson(activity.object);
        activity = { ...activity, object: obj };
      } catch (err) {
        // Keep the activity without resolving the object
      }
    }
    return activity;
  };
  try {
    const outbox = await fetchJson(outboxUrl);
    let items = [];
    if (Array.isArray(outbox?.orderedItems)) {
      items = outbox.orderedItems;
    } else {
      const first = outbox?.first;
      if (!first) return [];
      const firstUrl = typeof first === 'string' ? first : first.id;
      if (!firstUrl) return [];
      const page = await fetchJson(firstUrl);
      items = page?.orderedItems || page?.items || [];
    }

    if (!Array.isArray(items)) return [];
    const resolved = [];
    for (let i = 0; i < items.length && resolved.length < limit; i += 1) {
      const activity = await resolveItem(items[i]);
      if (activity) resolved.push(activity);
    }
    return resolved;
  } catch (error) {
    console.warn('[Fediverse] Outbox fetch failed:', error.message);
    return [];
  }
}

function mapFederationItemsToPosts(items, subscription) {
  return items.map((activity, index) => {
    if (activity?.type === 'Announce') {
      return null;
    }
    const object = activity?.type === 'Create' ? activity.object : (activity?.object || activity);
    if (object?.type === 'Announce') {
      return null;
    }
    if (activity?.type === 'Delete' || object?.type === 'Tombstone') {
      return null;
    }
    const content = stripHtml(object?.content || object?.summary || object?.name || '');
    const published = object?.published || activity?.published || activity?.updated || new Date().toISOString();
    const urlValue = typeof object?.url === 'string' ? object.url : object?.url?.href;
    const handle = subscription.handle;
    const handleLabel = handle ? handle.replace(/^@/, '') : 'unknown';
    const username = handleLabel.split('@')[0] || handleLabel;

    return {
      id: object?.id || activity?.id || `${subscription.actor_url}#${index}`,
      type: 'thought',
      title: object?.name || '',
      description: content,
      link_url: urlValue || subscription.actor_url,
      createdAt: published,
      is_promoted: false,
      user: {
        id: null,
        username,
        display_name: subscription.display_name || username,
        icon_path: subscription.avatar_url || null,
        federation_handle: handle,
        is_external: true
      }
    };
  }).filter(post => post && post.description);
}

async function storeFederationInboxPost(activity) {
  if (!federationSequelize || !activity) return;
  if (activity.type === 'Announce') return null;
  const actorUrl = typeof activity.actor === 'string' ? activity.actor : activity.actor?.id;
  if (!actorUrl) return;

  const [subs] = await federationSequelize.query(
    'SELECT handle, display_name, avatar_url FROM federation_subscriptions WHERE user_id = ? AND actor_url = ? LIMIT 1',
    { replacements: [FEDERATION_GLOBAL_USER_ID, actorUrl] }
  );
  if (!subs || subs.length === 0) return;

  let object = activity?.type === 'Create' ? activity.object : activity.object || activity;
  if (object?.type === 'Announce') return null;
  if (typeof object === 'string') {
    try {
      const res = await axios.get(object, { headers: federationFetchHeaders, timeout: 8000 });
      object = res.data || {};
    } catch (err) {
      object = {};
    }
  }

  const content = stripHtml(object?.content || object?.summary || object?.name || '');
  if (!content) return;

  const published = object?.published || activity?.published || activity?.updated || new Date().toISOString();
  const urlValue = typeof object?.url === 'string' ? object.url : object?.url?.href || object?.id;
  const activityId = object?.id || activity?.id;
  if (!activityId) return;

  let displayName = subs[0].display_name;
  let avatarUrl = subs[0].avatar_url;
  let handle = subs[0].handle;

  if (!displayName || !avatarUrl || !handle) {
    const actorProfile = await fetchActorProfile(actorUrl);
    displayName = displayName || actorProfile?.displayName || null;
    avatarUrl = avatarUrl || actorProfile?.avatarUrl || null;
    handle = handle || actorProfile?.handle || null;
  }

  const [existingRows] = await federationSequelize.query(
    'SELECT 1 FROM federation_inbox_posts WHERE id = ? LIMIT 1',
    { replacements: [activityId] }
  );
  const isNew = !existingRows || existingRows.length === 0;

  await federationSequelize.query(
    `INSERT INTO federation_inbox_posts (id, actor_url, handle, display_name, avatar_url, content, link_url, published, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
     ON CONFLICT(id) DO UPDATE SET
       handle=excluded.handle,
       display_name=excluded.display_name,
       avatar_url=excluded.avatar_url,
       content=excluded.content,
       link_url=excluded.link_url,
       published=excluded.published,
       updatedAt=datetime('now')`,
    {
      replacements: [
        activityId,
        actorUrl,
        handle || null,
        displayName || null,
        avatarUrl || null,
        content,
        urlValue || null,
        published
      ]
    }
  );

  const payload = {
    id: activityId,
    type: 'thought',
    title: '',
    description: content,
    link_url: urlValue || null,
    createdAt: published,
    is_promoted: false,
    user: {
      id: null,
      username: handle ? handle.replace(/^@/, '').split('@')[0] : 'unknown',
      display_name: displayName || (handle ? handle.replace(/^@/, '').split('@')[0] : 'unknown'),
      icon_path: avatarUrl || null,
      federation_handle: handle,
      is_external: true
    }
  };

  return { post: payload, isNew };
}

async function storeFederationTombstone(activity) {
  if (!federationSequelize || !activity) return null;
  const actorUrl = typeof activity.actor === 'string' ? activity.actor : activity.actor?.id || null;
  const objectId = typeof activity.object === 'string'
    ? activity.object
    : activity.object?.id;
  if (!objectId) return null;

  await federationSequelize.query(
    `INSERT INTO federation_deleted_posts (id, actor_url, deletedAt)
     VALUES (?, ?, datetime('now'))
     ON CONFLICT(id) DO UPDATE SET
       actor_url=excluded.actor_url,
       deletedAt=datetime('now')`,
    { replacements: [objectId, actorUrl] }
  );

  await federationSequelize.query(
    'DELETE FROM federation_inbox_posts WHERE id = ?',
    { replacements: [objectId] }
  );

  return objectId;
}

function mapFederationInboxRowsToPosts(rows) {
  return (rows || []).map((row) => {
    const handle = row.handle || null;
    const handleLabel = handle ? handle.replace(/^@/, '') : 'unknown';
    const username = handleLabel.split('@')[0] || handleLabel;
    return {
      id: row.id,
      type: 'thought',
      title: '',
      description: row.content || '',
      link_url: row.link_url || null,
      createdAt: row.published || row.updatedAt || new Date().toISOString(),
      is_promoted: false,
      user: {
        id: null,
        username,
        display_name: row.display_name || username,
        icon_path: row.avatar_url || null,
        federation_handle: handle,
        is_external: true
      }
    };
  }).filter(post => post.description);
}

// Helper to check ad balance
async function checkAdBalance(userId, duration) {
  const cost = duration * 5;
  const coin = await db.ZSCoin.findOne({ where: { user_id: userId } });
  if (!coin || coin.balance < cost) return false;
  return true;
}

// Helper to process ad creation
async function processAd(user, post, duration) {
  const cost = duration * 5;
  await addZSCoin(user.id, -cost, 'ad_payment', `Ad for post ${post.id} (${duration} days)`);

  await db.Ad.create({
    user_id: user.id,
    post_id: post.id,
    duration_days: duration,
    cost: cost,
    status: 'pending'
  });
}

// Helper to count posts during New Year Campaign (Test Period: 12/27 13:30 - 13:45)
async function checkNewYearCampaign(userId) {
  const startDate = new Date('2026-01-01T00:00:00+09:00');
  const endDate = new Date('2026-01-03T23:59:59+09:00');
  const now = new Date();

  if (now >= startDate && now <= endDate) {
    try {
      // Count user's posts within the period
      const count = await db.Post.count({
        where: {
          user_id: userId,
          createdAt: {
            [db.Sequelize.Op.between]: [startDate, endDate]
          }
        }
      });

      // If 3 or more posts (including the one just made), check if reward already given
      if (count >= 3) {
        const rewardDescription = 'New Year Campaign Reward 2026';
        const existingTx = await db.ZSCoinTransaction.findOne({
          where: {
            receiver_id: userId,
            description: rewardDescription
          }
        });

        if (!existingTx) {
          await addZSCoin(userId, 200, 'reward', rewardDescription);
          console.log(`[Campaign] User ${userId} achieved New Year goal! 200 ZSC awarded.`);

          try {
            // Simple push notification for the reward
            await sendPushNotification(userId, {
              title: 'Campaign Goal Achieved!',
              body: 'You posted 3 times! Here is 200 ZSCoin.',
              url: '/zscoin'
            });
          } catch (e) { console.error('Error sending campaign notification', e); }
        }
      }
    } catch (error) {
      console.error('Error in checkNewYearCampaign:', error);
    }
  }
}

// Security Headers
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "'unsafe-inline'", "'unsafe-eval'", "https://www.youtube.com", "https://*.youtube.com", "https://s.ytimg.com", "https://*.doubleclick.net", "https://*.google.com", "https://*.gstatic.com", "https://static.cloudflareinsights.com", "https://*.hcaptcha.com", "https://hcaptcha.com"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://www.youtube.com", "https://*.youtube.com", "https://*.hcaptcha.com", "https://hcaptcha.com"],
      imgSrc: ["'self'", "data:", "blob:", "https://i.ytimg.com", "https://*.ytimg.com", "https://zensky-pj.com", "https://*.doubleclick.net", "https://*.google.com", "https://*.gstatic.com", "https://*.hcaptcha.com", "https://hcaptcha.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com"],
      connectSrc: ["'self'", "https://zensky-pj.com", "https://*.doubleclick.net", "https://*.google.com", "https://*.youtube.com", "https://*.googlevideo.com", "https://static.cloudflareinsights.com", "https://*.hcaptcha.com", "https://hcaptcha.com"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'", "blob:", "https://zensky-pj.com", "https://*.youtube.com", "https://*.googlevideo.com"],
      frameSrc: ["'self'", "https://www.youtube.com", "https://*.youtube.com", "https://zensky-pj.com", "https://*.doubleclick.net", "https://*.google.com", "https://*.hcaptcha.com", "https://hcaptcha.com"],
      workerSrc: ["'self'", "blob:"],
    },
  },
  crossOriginEmbedderPolicy: false,
}));

// Timeout Check Middleware
const checkTimeout = async (req, res, next) => {
  try {
    const user = await db.User.findByPk(req.user.id);
    if (user && user.timeout_until && new Date(user.timeout_until) > new Date()) {
      return res.status(403).json({
        message: 'Your account is under timeout',
        timeout_until: user.timeout_until
      });
    }
    next();
  } catch (error) {
    res.status(500).json({ message: 'Internal server error' });
  }
};

// Gzip compression
app.use(compression());

// Rate Limiting for Auth
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: { message: 'Too many requests from this IP, please try again after 15 minutes' },
  standardHeaders: true,
  legacyHeaders: false,
  validate: { trustProxy: false }, // trust proxy設定に関する警告を抑制
});

// uploadsトリが存在しなE佁EE
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir);
}

// uploadsチE�E��E�レクトリが存在しなぁE�E��E�合�E作�E
// AI検知用ワーカーの実行関数
function checkNSFW(buffer) {
  return new Promise((resolve) => {
    const worker = new Worker(path.join(__dirname, 'workers/nsfwWorker.js'));
    worker.postMessage({ buffer });
    worker.on('message', (result) => {
      worker.terminate();
      resolve(result);
    });
    worker.on('error', (err) => {
      console.error('NSFW Worker error:', err);
      worker.terminate();
      resolve({ success: false, error: err.message });
    });
    // タイムアウE
    setTimeout(() => {
      worker.terminate();
      resolve({ success: false, error: 'Timeout' });
    }, 10000);
  });
}

// バックグラウンドでAIによる moderation を実行する関数
async function runBackgroundModeration(postId, imagePath) {
  try {
    const aiResult = await checkNSFW(fs.readFileSync(imagePath));

    if (aiResult.success) {
      const porn = aiResult.nsfwPredictions.find(p => p.className === 'Porn')?.probability || 0;
      const hentai = aiResult.nsfwPredictions.find(p => p.className === 'Hentai')?.probability || 0;
      const sexy = aiResult.nsfwPredictions.find(p => p.className === 'Sexy')?.probability || 0;

      if (porn > 0.7 || hentai > 0.7 || sexy > 0.85) {
        await db.Post.update({ is_blocked: true }, { where: { id: postId } });
        console.log(`[Background AI] Blocked post ${postId} (Porn: ${porn.toFixed(2)}, Hentai: ${hentai.toFixed(2)}, Sexy: ${sexy.toFixed(2)})`);
      }
    }
  } catch (error) {
    console.error(`[Background AI] Error moderating post ${postId}:`, error);
  }
}

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    cb(null, uploadsDir);
  },
  filename: function (req, file, cb) {
    const uniqueSuffix = crypto.randomUUID();
    const ext = path.extname(file.originalname);
    cb(null, uniqueSuffix + ext);
  }
});

const upload = multer({
  storage: storage,
  limits: { fileSize: 2048 * 1024 * 1024 }, // 2GB
  fileFilter: (req, file, cb) => {
    // Fix encoding for originalname (Multer uses Latin-1 by default, convert to UTF-8)
    const originalname = Buffer.from(file.originalname, 'latin1').toString('utf8');

    console.log('File upload attempt:', {
      originalname: originalname,
      mimetype: file.mimetype
    });

    const ext = path.extname(originalname).toLowerCase();

    // 画僁EE検証?E?拡張子とMIMEタイプ両方をチェ
    const imageExtensions = ['.jpg', '.jpeg', '.png', '.gif', '.webp'];
    const imageMimeTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp'];

    // 音楽の検証?E?拡張子とMIMEタイプ両方をチェ
    const audioExtensions = ['.mp3', '.wav', '.m4a', '.aac'];
    const audioMimeTypes = ['audio/mpeg', 'audio/wav', 'audio/mp3', 'audio/mp4', 'audio/x-m4a', 'audio/aac', 'audio/m4a'];

    const isValidImage = imageExtensions.includes(ext) && imageMimeTypes.includes(file.mimetype);
    const isValidAudio = audioExtensions.includes(ext) && audioMimeTypes.includes(file.mimetype);

    if (isValidImage || isValidAudio) {
      console.log('?EFile accepted:', originalname);
      cb(null, true);
    } else {
      console.log('?EFile rejected:', {
        filename: originalname,
        extension: ext,
        mimetype: file.mimetype
      });
      cb(new Error(`Invalid file type: ${ext} (${file.mimetype}). Only images (jpg, png, gif, webp) and audio (mp3, wav, m4a, aac) are allowed.`), false);
    }
  }
});

app.use(express.json({ type: ['application/json', 'application/activity+json', 'application/ld+json'] }));
app.use(express.urlencoded({ extended: true }));

// Apply rate limiter to auth routes
app.post('/api/register', authLimiter);
app.post('/api/login', authLimiter);

// Server time (ms)
app.get('/api/time', (req, res) => {
  res.status(200).json({ now: Date.now() });
});

// --- SAuth (OAuth2-like) ---
app.get('/api/sauth/authorize/info', async (req, res) => {
  try {
    const clientId = (req.query.client_id || '').trim();
    const redirectUri = (req.query.redirect_uri || '').trim();
    const scopeRaw = (req.query.scope || '').trim();
    if (!clientId || !redirectUri) {
      return res.status(400).json({ message: 'Missing client parameters' });
    }
    const client = await db.SAuthClient.findOne({ where: { client_id: clientId } });
    if (!client) {
      return res.status(404).json({ message: 'Client not found' });
    }
    const redirectUris = JSON.parse(client.redirect_uris || '[]');
    if (!redirectUris.includes(redirectUri)) {
      return res.status(400).json({ message: 'Invalid redirect URI' });
    }
    const scopes = parseScopes(scopeRaw);
    const invalid = scopes.find((s) => !SAUTH_SCOPES.has(s));
    if (invalid) {
      return res.status(400).json({ message: 'Invalid scope' });
    }
    res.status(200).json({
      client_id: client.client_id,
      name: client.name,
      scope: scopes
    });
  } catch (err) {
    console.error('[SAuth] Info error:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.post('/api/sauth/authorize/approve', authenticateToken, async (req, res) => {
  try {
    const clientId = (req.body?.client_id || '').trim();
    const redirectUri = (req.body?.redirect_uri || '').trim();
    const scopeRaw = (req.body?.scope || '').trim();
    const scopes = parseScopes(scopeRaw);
    if (!clientId || !redirectUri || scopes.length === 0) {
      return res.status(400).json({ message: 'Invalid request' });
    }
    const invalid = scopes.find((s) => !SAUTH_SCOPES.has(s));
    if (invalid) {
      return res.status(400).json({ message: 'Invalid scope' });
    }
    const client = await db.SAuthClient.findOne({ where: { client_id: clientId } });
    if (!client) {
      return res.status(404).json({ message: 'Client not found' });
    }
    const redirectUris = JSON.parse(client.redirect_uris || '[]');
    if (!redirectUris.includes(redirectUri)) {
      return res.status(400).json({ message: 'Invalid redirect URI' });
    }
    const code = crypto.randomBytes(24).toString('hex');
    await db.SAuthAuthCode.create({
      code,
      user_id: req.user.id,
      client_id: clientId,
      scope: scopes.join(' '),
      redirect_uri: redirectUri,
      expires_at: new Date(Date.now() + SAUTH_CODE_TTL_MS),
      used: false
    });
    res.status(200).json({ code });
  } catch (err) {
    console.error('[SAuth] Approve error:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.post('/api/sauth/token', async (req, res) => {
  try {
    const grantType = (req.body?.grant_type || '').trim();
    const code = (req.body?.code || '').trim();
    const clientId = (req.body?.client_id || '').trim();
    const clientSecret = (req.body?.client_secret || '').trim();
    const redirectUri = (req.body?.redirect_uri || '').trim();
    if (grantType !== 'authorization_code') {
      return res.status(400).json({ error: 'unsupported_grant_type' });
    }
    if (!code || !clientId || !clientSecret || !redirectUri) {
      return res.status(400).json({ error: 'invalid_request' });
    }
    const client = await db.SAuthClient.findOne({ where: { client_id: clientId } });
    if (!client) {
      return res.status(401).json({ error: 'invalid_client' });
    }
    const secretHash = hashSecret(clientSecret);
    if (!timingSafeEqual(secretHash, client.client_secret_hash)) {
      return res.status(401).json({ error: 'invalid_client' });
    }
    const authCode = await db.SAuthAuthCode.findOne({ where: { code } });
    if (!authCode || authCode.used) {
      return res.status(400).json({ error: 'invalid_grant' });
    }
    if (authCode.expires_at <= new Date()) {
      return res.status(400).json({ error: 'invalid_grant' });
    }
    if (authCode.client_id !== clientId || authCode.redirect_uri !== redirectUri) {
      return res.status(400).json({ error: 'invalid_grant' });
    }
    authCode.used = true;
    await authCode.save();

    const accessToken = crypto.randomBytes(32).toString('hex');
    await db.SAuthAccessToken.create({
      token: accessToken,
      user_id: authCode.user_id,
      client_id: clientId,
      scope: authCode.scope,
      expires_at: new Date(Date.now() + SAUTH_TOKEN_TTL_MS),
      revoked: false
    });

    res.status(200).json({
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: Math.floor(SAUTH_TOKEN_TTL_MS / 1000),
      scope: authCode.scope
    });
  } catch (err) {
    console.error('[SAuth] Token error:', err);
    res.status(500).json({ error: 'server_error' });
  }
});

// --- OAuth2 (Authorization Code + PKCE) ---
app.get('/api/oauth2/authorize', authenticateToken, async (req, res) => {
  try {
    const responseType = (req.query.response_type || '').trim();
    const clientId = (req.query.client_id || '').trim();
    const redirectUri = (req.query.redirect_uri || '').trim();
    const scopeRaw = (req.query.scope || '').trim();
    const state = req.query.state ? String(req.query.state) : '';
    const codeChallenge = (req.query.code_challenge || '').trim();
    const codeChallengeMethod = normalizePkceMethod(req.query.code_challenge_method || '');

    if (!clientId || !redirectUri || !responseType) {
      return res.status(400).json({ error: 'invalid_request', error_description: 'Missing required parameters' });
    }

    const client = await db.SAuthClient.findOne({ where: { client_id: clientId } });
    if (!client) {
      return res.status(400).json({ error: 'invalid_client', error_description: 'Client not found' });
    }
    const redirectUris = JSON.parse(client.redirect_uris || '[]');
    if (!redirectUris.includes(redirectUri)) {
      return res.status(400).json({ error: 'invalid_request', error_description: 'Invalid redirect URI' });
    }

    if (responseType !== 'code') {
      return sendOAuthRedirectError(res, redirectUri, 400, {
        error: 'unsupported_response_type',
        error_description: 'Only response_type=code is supported',
        state
      });
    }

    if (codeChallenge && !['plain', 'S256'].includes(codeChallengeMethod)) {
      return sendOAuthRedirectError(res, redirectUri, 400, {
        error: 'invalid_request',
        error_description: 'Unsupported code_challenge_method',
        state
      });
    }
    if (!codeChallenge && req.query.code_challenge_method) {
      return sendOAuthRedirectError(res, redirectUri, 400, {
        error: 'invalid_request',
        error_description: 'code_challenge_method requires code_challenge',
        state
      });
    }

    const scopes = parseScopes(scopeRaw);
    const invalid = scopes.find((s) => !SAUTH_SCOPES.has(s));
    if (invalid) {
      return sendOAuthRedirectError(res, redirectUri, 400, {
        error: 'invalid_scope',
        error_description: 'Invalid scope',
        state
      });
    }

    const code = crypto.randomBytes(24).toString('hex');
    await db.SAuthAuthCode.create({
      code,
      user_id: req.user.id,
      client_id: clientId,
      scope: scopes.join(' '),
      redirect_uri: redirectUri,
      expires_at: new Date(Date.now() + SAUTH_CODE_TTL_MS),
      used: false,
      code_challenge: codeChallenge || null,
      code_challenge_method: codeChallenge ? codeChallengeMethod : null
    });

    return res.redirect(302, buildRedirectUri(redirectUri, { code, state }));
  } catch (err) {
    console.error('[OAuth2] Authorize error:', err);
    return res.status(500).json({ error: 'server_error', error_description: 'Internal server error' });
  }
});

app.post('/api/oauth2/token', async (req, res) => {
  try {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Pragma', 'no-cache');

    const grantType = (req.body?.grant_type || '').trim();
    if (grantType !== 'authorization_code') {
      return res.status(400).json({ error: 'unsupported_grant_type' });
    }

    const code = (req.body?.code || '').trim();
    const redirectUri = (req.body?.redirect_uri || '').trim();
    const { clientId, clientSecret } = parseOAuthClientCredentials(req);

    if (!code || !redirectUri) {
      return res.status(400).json({ error: 'invalid_request' });
    }
    if (!clientId || !clientSecret) {
      return res.status(401).json({ error: 'invalid_client' });
    }

    const client = await db.SAuthClient.findOne({ where: { client_id: clientId } });
    if (!client) {
      return res.status(401).json({ error: 'invalid_client' });
    }
    const secretHash = hashSecret(clientSecret);
    if (!timingSafeEqual(secretHash, client.client_secret_hash)) {
      return res.status(401).json({ error: 'invalid_client' });
    }

    const authCode = await db.SAuthAuthCode.findOne({ where: { code } });
    if (!authCode || authCode.used) {
      return res.status(400).json({ error: 'invalid_grant' });
    }
    if (authCode.expires_at <= new Date()) {
      return res.status(400).json({ error: 'invalid_grant' });
    }
    if (authCode.client_id !== clientId || authCode.redirect_uri !== redirectUri) {
      return res.status(400).json({ error: 'invalid_grant' });
    }

    if (authCode.code_challenge) {
      const verifier = (req.body?.code_verifier || '').trim();
      if (!verifier) {
        return res.status(400).json({ error: 'invalid_grant' });
      }
      const method = normalizePkceMethod(authCode.code_challenge_method);
      if (!['plain', 'S256'].includes(method)) {
        return res.status(400).json({ error: 'invalid_grant' });
      }
      const expected = computePkceChallenge(verifier, method);
      if (!timingSafeEqual(expected, authCode.code_challenge)) {
        return res.status(400).json({ error: 'invalid_grant' });
      }
    }

    authCode.used = true;
    await authCode.save();

    const accessToken = crypto.randomBytes(32).toString('hex');
    await db.SAuthAccessToken.create({
      token: accessToken,
      user_id: authCode.user_id,
      client_id: clientId,
      scope: authCode.scope,
      expires_at: new Date(Date.now() + SAUTH_TOKEN_TTL_MS),
      revoked: false
    });

    return res.status(200).json({
      access_token: accessToken,
      token_type: 'Bearer',
      expires_in: Math.floor(SAUTH_TOKEN_TTL_MS / 1000),
      scope: authCode.scope
    });
  } catch (err) {
    console.error('[OAuth2] Token error:', err);
    return res.status(500).json({ error: 'server_error' });
  }
});

app.get('/api/sauth/me', authenticateSAuth, async (req, res) => {
  try {
    if (!req.sauth.scope.split(' ').includes('account.read')) {
      return res.status(403).json({ message: 'Insufficient scope' });
    }
    const user = await db.User.findByPk(req.sauth.user_id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    await attachProfileInfo(user);
    res.status(200).json({
      id: user.id,
      username: user.username,
      display_name: user.display_name || user.username,
      icon_path: user.icon_path || null,
      bio: user.bio || ''
    });
  } catch (err) {
    console.error('[SAuth] Me error:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.get('/api/sauth/posts', authenticateSAuth, async (req, res) => {
  try {
    if (!req.sauth.scope.split(' ').includes('posts.read')) {
      return res.status(403).json({ message: 'Insufficient scope' });
    }
    const limit = Math.min(parseInt(req.query.limit || '20', 10), 50);
    const posts = await db.Post.findAll({
      where: { user_id: req.sauth.user_id, is_blocked: false },
      order: [['createdAt', 'DESC']],
      limit
    });
    res.status(200).json({ posts });
  } catch (err) {
    console.error('[SAuth] Posts error:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.post('/api/sauth/clients', authenticateToken, async (req, res) => {
  try {
    const name = (req.body?.name || '').trim();
    const redirectUris = req.body?.redirect_uris;
    if (!name || !Array.isArray(redirectUris) || redirectUris.length === 0) {
      return res.status(400).json({ message: 'Invalid client data' });
    }
    const clientId = crypto.randomBytes(12).toString('hex');
    const clientSecret = crypto.randomBytes(24).toString('hex');
    const client = await db.SAuthClient.create({
      name,
      client_id: clientId,
      client_secret_hash: hashSecret(clientSecret),
      redirect_uris: JSON.stringify(redirectUris),
      owner_user_id: req.user.id
    });
    res.status(201).json({
      client_id: client.client_id,
      client_secret: clientSecret,
      name: client.name,
      redirect_uris: redirectUris
    });
  } catch (err) {
    console.error('[SAuth] Client create error:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.get('/api/sauth/clients', authenticateToken, async (req, res) => {
  try {
    const clients = await db.SAuthClient.findAll({
      where: { owner_user_id: req.user.id },
      order: [['createdAt', 'DESC']],
      attributes: ['id', 'name', 'client_id', 'redirect_uris', 'createdAt']
    });
    res.status(200).json(clients.map((client) => ({
      ...client.toJSON(),
      redirect_uris: JSON.parse(client.redirect_uris || '[]')
    })));
  } catch (err) {
    console.error('[SAuth] Client list error:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.post('/api/admin/sauth/clients', authenticateToken, isAdmin, async (req, res) => {
  try {
    const name = (req.body?.name || '').trim();
    const redirectUris = req.body?.redirect_uris;
    if (!name || !Array.isArray(redirectUris) || redirectUris.length === 0) {
      return res.status(400).json({ message: 'Invalid client data' });
    }
    const clientId = crypto.randomBytes(12).toString('hex');
    const clientSecret = crypto.randomBytes(24).toString('hex');
    const client = await db.SAuthClient.create({
      name,
      client_id: clientId,
      client_secret_hash: hashSecret(clientSecret),
      redirect_uris: JSON.stringify(redirectUris),
      owner_user_id: req.user.id
    });
    res.status(201).json({
      client_id: client.client_id,
      client_secret: clientSecret,
      name: client.name,
      redirect_uris: redirectUris
    });
  } catch (err) {
    console.error('[SAuth] Client create error:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.get('/api/admin/sauth/clients', authenticateToken, isAdmin, async (req, res) => {
  try {
    const clients = await db.SAuthClient.findAll({
      order: [['createdAt', 'DESC']],
      attributes: ['id', 'name', 'client_id', 'redirect_uris', 'createdAt']
    });
    res.status(200).json(clients.map((client) => ({
      ...client.toJSON(),
      redirect_uris: JSON.parse(client.redirect_uris || '[]')
    })));
  } catch (err) {
    console.error('[SAuth] Client list error:', err);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Maintenance mode status (public)
app.get('/api/maintenance', async (req, res) => {
  try {
    const enabled = await getMaintenanceMode();
    res.status(200).json({ enabled });
  } catch (error) {
    console.error('Maintenance status error:', error);
    res.status(500).json({ enabled: false, message: 'Internal server error' });
  }
});

// Live broadcast status (public)
app.get('/api/live/status', (req, res) => {
  res.status(200).json({
    live: liveBroadcastState.isLive,
    startedAt: liveBroadcastState.startedAt
  });
});

// Fediverse alias resolve (public)
app.get('/api/fediverse-alias/resolve', async (req, res) => {
  try {
    const alias = (req.query.alias || '').trim();
    if (!alias) {
      return res.status(400).json({ message: 'Fediverse alias is required' });
    }
    const record = await db.FediverseAlias.findOne({ where: { alias } });
    if (!record) {
      return res.status(404).json({ message: 'Fediverse alias not found' });
    }
    const user = await db.User.findByPk(record.user_id, { attributes: ['username'] });
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    res.status(200).json({ username: user.username });
  } catch (error) {
    console.error('Fediverse alias resolve error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Fediverse alias (current user)
app.get('/api/users/me/fediverse-alias', authenticateToken, async (req, res) => {
  try {
    const record = await db.FediverseAlias.findOne({ where: { user_id: req.user.id } });
    const dismissed = await db.FediversePromptDismissal.findOne({ where: { user_id: req.user.id } });
    res.status(200).json({ alias: record?.alias || null, dismissed: Boolean(dismissed) });
  } catch (error) {
    console.error('Fediverse alias fetch error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.post('/api/users/me/fediverse-alias', authenticateToken, async (req, res) => {
  try {
    const alias = (req.body?.alias || '').trim();
    if (!alias) {
      return res.status(400).json({ message: 'Fediverse alias is required' });
    }
    if (!FEDIVERSE_ALIAS_REGEX.test(alias)) {
      return res.status(400).json({ message: 'Fediverse alias must be alphanumeric only' });
    }
    if (alias.toLowerCase() === FEDERATION_RELAY_USERNAME.toLowerCase()) {
      return res.status(400).json({ message: 'Fediverse alias is reserved' });
    }

    const existing = await db.FediverseAlias.findOne({ where: { user_id: req.user.id } });
    if (existing) {
      return res.status(409).json({ message: 'Fediverse alias already exists' });
    }

    const used = await isUsernameUsed(alias);
    if (used) {
      return res.status(409).json({ message: 'Fediverse alias is already in use' });
    }

    const record = await db.FediverseAlias.create({
      user_id: req.user.id,
      alias
    });
    await db.FediversePromptDismissal.destroy({ where: { user_id: req.user.id } });
    await recordUsernameHistory(alias, req.user.id);

    res.status(201).json({ alias: record.alias });
  } catch (error) {
    console.error('Fediverse alias create error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.post('/api/users/me/fediverse-alias-dismiss', authenticateToken, async (req, res) => {
  try {
    await db.FediversePromptDismissal.findOrCreate({
      where: { user_id: req.user.id },
      defaults: { dismissed_at: new Date() }
    });
    res.status(200).json({ dismissed: true });
  } catch (error) {
    console.error('Fediverse alias dismiss error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Maintenance mode toggle (admin)
app.put('/api/admin/maintenance', authenticateToken, isAdmin, async (req, res) => {
  try {
    const enabled = Boolean(req.body?.enabled);
    await setMaintenanceMode(enabled);
    res.status(200).json({ enabled });
  } catch (error) {
    console.error('Maintenance update error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Content report submission (public for copyright only)
app.post('/api/content-reports', optionalAuthenticateToken, async (req, res) => {
  try {
    const postId = parseInt(req.body?.post_id, 10);
    const category = (req.body?.category || '').trim();
    const details = (req.body?.details || '').trim();
    const reporter = req.user || null;

    if (!postId || Number.isNaN(postId)) {
      return res.status(400).json({ message: 'Post ID is required' });
    }
    if (!category || !CONTENT_REPORT_CATEGORIES.includes(category)) {
      return res.status(400).json({ message: 'Invalid report category' });
    }
    if (!details || details.length < 10) {
      return res.status(400).json({ message: 'Details are required' });
    }
    if (!reporter && category !== 'copyright') {
      return res.status(401).json({ message: 'Login required for this report category' });
    }

    const post = await db.Post.findByPk(postId);
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const report = await db.ContentReport.create({
      post_id: postId,
      reporter_user_id: reporter ? reporter.id : null,
      reporter_username: reporter ? reporter.username : null,
      reporter_ip: req.ip,
      category,
      details,
      status: 'new'
    });

    res.status(201).json({ message: 'Report submitted', id: report.id });
  } catch (error) {
    console.error('Content report submit error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Content reports (admin)
app.get('/api/admin/content-reports', authenticateToken, isAdmin, async (req, res) => {
  try {
    const reports = await db.ContentReport.findAll({
      order: [['createdAt', 'DESC']]
    });
    res.status(200).json(reports);
  } catch (error) {
    console.error('Error fetching content reports:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.put('/api/admin/content-reports/:id', authenticateToken, isAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const status = (req.body?.status || '').trim();
    if (!CONTENT_REPORT_STATUS.includes(status)) {
      return res.status(400).json({ message: 'Invalid report status' });
    }
    const report = await db.ContentReport.findByPk(id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found' });
    }
    report.status = status;
    await report.save();
    res.status(200).json(report);
  } catch (error) {
    console.error('Error updating content report:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Username availability (past + current)
app.get('/api/users/check-username', async (req, res) => {
  try {
    const username = (req.query.username || '').trim();
    if (!username) {
      return res.status(400).json({ available: false, message: 'Username is required' });
    }
    if (username.toLowerCase() === FEDERATION_RELAY_USERNAME.toLowerCase()) {
      return res.status(200).json({ available: false, message: 'Username is reserved' });
    }
    const used = await isUsernameUsed(username);
    if (used) {
      return res.status(200).json({ available: false, message: 'Username has been used before and cannot be used' });
    }
    return res.status(200).json({ available: true });
  } catch (error) {
    console.error('Username availability check error:', error);
    res.status(500).json({ available: false, message: 'Internal server error' });
  }
});

// Nostr NIP-07: issue challenge (login)
app.post('/api/auth/nostr/challenge', async (req, res) => {
  try {
    const { pubkey_hint } = req.body || {};
    const challenge = crypto.randomBytes(32).toString('hex');
    const record = await db.NostrChallenge.create({
      challenge,
      pubkey_hint: pubkey_hint || null,
      user_id: null,
      expires_at: new Date(Date.now() + NOSTR_CHALLENGE_TTL_MS),
      used: false
    });
    res.status(200).json({ challenge_id: record.id, challenge: record.challenge, expires_at: record.expires_at });
  } catch (error) {
    console.error('Error issuing Nostr challenge:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Nostr NIP-07: issue challenge (linking, requires login)
app.post('/api/auth/nostr/link-challenge', authenticateToken, async (req, res) => {
  try {
    const { pubkey_hint } = req.body || {};
    const challenge = crypto.randomBytes(32).toString('hex');
    const record = await db.NostrChallenge.create({
      challenge,
      pubkey_hint: pubkey_hint || null,
      user_id: req.user.id,
      expires_at: new Date(Date.now() + NOSTR_CHALLENGE_TTL_MS),
      used: false
    });
    res.status(200).json({ challenge_id: record.id, challenge: record.challenge, expires_at: record.expires_at });
  } catch (error) {
    console.error('Error issuing Nostr link challenge:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Nostr NIP-07: verify login
app.post('/api/auth/nostr/verify', async (req, res) => {
  const { challenge_id, event } = req.body || {};
  if (!challenge_id || !event) {
    return res.status(400).json({ message: 'Missing challenge or event' });
  }

  const challenge = await db.NostrChallenge.findByPk(challenge_id);
  if (!challenge || challenge.used || new Date(challenge.expires_at) < new Date()) {
    return res.status(400).json({ message: 'Challenge expired or invalid' });
  }

  try {
    const hasChallengeTag = Array.isArray(event.tags) && event.tags.some(t => t[0] === 'challenge' && t[1] === challenge.challenge);
    if (!hasChallengeTag || event.content !== challenge.challenge) {
      await challenge.update({ used: true });
      return res.status(400).json({ message: 'Challenge mismatch' });
    }

    const signatureOk = await verifyNostrSignature(event);
    if (!signatureOk) {
      await challenge.update({ used: true });
      return res.status(400).json({ message: 'Invalid Nostr signature' });
    }

    const user = await db.User.findOne({ where: { nostr_pubkey: event.pubkey } });
    await challenge.update({ used: true });

    if (!user) {
      return res.status(400).json({ message: 'This Nostr pubkey is not linked to any account. Please register and link it in Settings.' });
    }

    const token = await createSession(user, req);
    return res.status(200).json({ message: 'Nostr login successful', token });
  } catch (error) {
    console.error('Error verifying Nostr login:', error);
    await challenge.update({ used: true });
    return res.status(500).json({ message: 'Internal server error' });
  }
});

// Nostr NIP-07: verify linking (requires login)
app.post('/api/auth/nostr/link-verify', authenticateToken, async (req, res) => {
  const { challenge_id, event } = req.body || {};
  if (!challenge_id || !event) {
    return res.status(400).json({ message: 'Missing challenge or event' });
  }

  const challenge = await db.NostrChallenge.findByPk(challenge_id);
  if (!challenge || challenge.used || new Date(challenge.expires_at) < new Date()) {
    return res.status(400).json({ message: 'Challenge expired or invalid' });
  }
  if (challenge.user_id !== req.user.id) {
    return res.status(403).json({ message: 'Challenge does not belong to this user' });
  }

  try {
    const hasChallengeTag = Array.isArray(event.tags) && event.tags.some(t => t[0] === 'challenge' && t[1] === challenge.challenge);
    if (!hasChallengeTag || event.content !== challenge.challenge) {
      await challenge.update({ used: true });
      return res.status(400).json({ message: 'Challenge mismatch' });
    }

    const signatureOk = await verifyNostrSignature(event);
    if (!signatureOk) {
      await challenge.update({ used: true });
      return res.status(400).json({ message: 'Invalid Nostr signature' });
    }

    const existing = await db.User.findOne({ where: { nostr_pubkey: event.pubkey } });
    if (existing && existing.id !== req.user.id) {
      await challenge.update({ used: true });
      return res.status(400).json({ message: 'This Nostr pubkey is already linked to another account.' });
    }

    const user = await db.User.findByPk(req.user.id);
    await user.update({ nostr_pubkey: event.pubkey });
    await challenge.update({ used: true });

    return res.status(200).json({ message: 'Nostr pubkey linked successfully.' });
  } catch (error) {
    console.error('Error verifying Nostr link:', error);
    await challenge.update({ used: true });
    return res.status(500).json({ message: 'Internal server error' });
  }
});

// --- MiAuth (Misskey) ---
app.post('/api/auth/miauth/start', async (req, res) => {
  const host = normalizeMiAuthHost(req.body?.host);
  if (!host) return res.status(400).json({ message: 'Invalid Misskey host' });

  const session = randomSessionId();
  const callback = `${ORIGIN}/miauth/callback?host=${encodeURIComponent(host)}&session=${session}`;
  const params = qs.stringify({
    name: 'Rumi Space',
    callback,
    permission: 'read:account'
  });
  const url = `https://${host}/miauth/${session}?${params}`;
  res.json({ auth_url: url, session, host });
});

app.post('/api/auth/miauth/verify', async (req, res) => {
  const host = normalizeMiAuthHost(req.body?.host);
  const session = req.body?.session;
  if (!host || !session) return res.status(400).json({ message: 'Invalid parameters' });

  try {
    const checkUrl = `https://${host}/api/miauth/${session}/check`;
    const response = await axios.post(checkUrl, {});
    if (!response.data || !response.data.ok || !response.data.user) {
      return res.status(400).json({ message: 'MiAuth verification failed' });
    }

    const miUser = response.data.user;
    const miUserId = miUser.id;
    const miUsername = miUser.username || 'mkuser';
    if (!miUserId) {
      return res.status(400).json({ message: 'Invalid MiAuth response' });
    }

    let user = await db.User.findOne({ where: { miauth_user_id: miUserId, miauth_host: host } });

    // If not linked, create new account
    if (!user) {
      const username = await ensureUniqueUserField('username', `mk_${miUsername}`);
      const emailBase = `miauth_${miUserId}@${host}`;
      const email = await ensureUniqueUserField('email', emailBase);
      const passwordHash = await bcrypt.hash(crypto.randomBytes(16).toString('hex'), 10);

      user = await db.User.create({
        username,
        email,
        password_hash: passwordHash,
        role: 'user',
        bio: miUser.name || '',
        miauth_user_id: miUserId,
        miauth_host: host,
        last_ip: req.ip
      });
      await recordUsernameHistory(username, user.id);
    }

    const token = await createSession(user, req);
    res.json({ message: 'MiAuth login successful', token });
  } catch (error) {
    console.error('MiAuth verify error:', error?.response?.data || error);
    res.status(500).json({ message: 'Internal server error during MiAuth verify' });
  }
});

// MiAuth: link to existing account (requires login)
app.post('/api/auth/miauth/link-start', authenticateToken, async (req, res) => {
  const host = normalizeMiAuthHost(req.body?.host);
  if (!host) return res.status(400).json({ message: 'Invalid Misskey host' });

  const session = randomSessionId();
  const callback = `${ORIGIN}/miauth/callback?host=${encodeURIComponent(host)}&session=${session}`;
  const params = qs.stringify({
    name: 'Rumi Space',
    callback,
    permission: 'read:account'
  });
  const url = `https://${host}/miauth/${session}?${params}`;
  res.json({ auth_url: url, session, host });
});

app.post('/api/auth/miauth/link-verify', authenticateToken, async (req, res) => {
  const host = normalizeMiAuthHost(req.body?.host);
  const session = req.body?.session;
  if (!host || !session) return res.status(400).json({ message: 'Invalid parameters' });

  try {
    const checkUrl = `https://${host}/api/miauth/${session}/check`;
    const response = await axios.post(checkUrl, {});
    if (!response.data || !response.data.ok || !response.data.user) {
      return res.status(400).json({ message: 'MiAuth verification failed' });
    }

    const miUser = response.data.user;
    const miUserId = miUser.id;
    if (!miUserId) {
      return res.status(400).json({ message: 'Invalid MiAuth response' });
    }

    const existing = await db.User.findOne({ where: { miauth_user_id: miUserId, miauth_host: host } });
    if (existing && existing.id !== req.user.id) {
      return res.status(400).json({ message: 'This MiAuth account is already linked to another user.' });
    }

    const user = await db.User.findByPk(req.user.id);
    await user.update({
      miauth_user_id: miUserId,
      miauth_host: host
    });

    res.json({ message: 'MiAuth account linked successfully.' });
  } catch (error) {
    console.error('MiAuth link verify error:', error?.response?.data || error);
    res.status(500).json({ message: 'Internal server error during MiAuth link verify' });
  }
});

// --- Link Preview (simple OG/meta scrape) ---
app.get('/api/link-preview', async (req, res) => {
  const targetUrl = req.query.url;
  if (!targetUrl || typeof targetUrl !== 'string') {
    return res.status(400).json({ message: 'Invalid url' });
  }
  try {
    const parsed = new URL(targetUrl);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return res.status(400).json({ message: 'Only http/https allowed' });
    }
    // Basic SSRF guard
    if (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1') {
      return res.status(400).json({ message: 'Localhost is not allowed' });
    }

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const response = await axios.get(targetUrl, {
      maxContentLength: 200000,
      responseType: 'text',
      signal: controller.signal,
      httpsAgent: new https.Agent({ rejectUnauthorized: true })
    }).finally(() => clearTimeout(timeout));

    const html = response.data || '';
    const pickMeta = (pattern) => {
      const match = html.match(pattern);
      return match ? match[1].trim() : null;
    };

    const ogTitle = pickMeta(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i);
    const ogDesc = pickMeta(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i);
    const metaTitle = pickMeta(/<title>([^<]+)<\/title>/i);
    const metaDesc = pickMeta(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i);

    const title = ogTitle || metaTitle || parsed.hostname;
    const description = ogDesc || metaDesc || '';

    res.json({
      url: targetUrl,
      hostname: parsed.hostname,
      title,
      description
    });
  } catch (err) {
    console.error('Link preview error:', err?.message || err);
    res.status(500).json({ message: 'Failed to fetch link preview' });
  }
});

const tvUpload = multer({
  storage: storage,
  limits: { fileSize: 4096 * 1024 * 1024 }, // 4GB
  fileFilter: (req, file, cb) => {
    const originalname = Buffer.from(file.originalname, 'latin1').toString('utf8');
    const ext = path.extname(originalname).toLowerCase();
    const videoExtensions = ['.mp4', '.mov', '.mkv', '.webm'];
    const videoMimeTypes = ['video/mp4', 'video/quicktime', 'video/x-matroska', 'video/webm'];
    const isValidVideo = videoExtensions.includes(ext) && videoMimeTypes.includes(file.mimetype);
    if (isValidVideo) {
      cb(null, true);
    } else {
      cb(new Error(`Invalid file type: ${ext} (${file.mimetype}). Only video files are allowed.`), false);
    }
  }
});

const tvEncodeQueue = [];
let tvEncodingActive = false;

function enqueueTvEncode(task) {
  tvEncodeQueue.push(task);
  processTvEncodeQueue();
}

async function processTvEncodeQueue() {
  if (tvEncodingActive || tvEncodeQueue.length === 0) return;
  tvEncodingActive = true;
  const task = tvEncodeQueue.shift();

  try {
    await db.TVAsset.update(
      { encode_status: 'encoding', encode_message: null },
      { where: { id: task.assetId } }
    );

    await runHlsEncode(task.inputPath, task.outputDir);

    const hlsPath = `/uploads/tv_hls/${task.programId}/${task.assetId}/master.m3u8`;
    const masterPath = path.join(task.outputDir, 'master.m3u8');
    let duration = null;
    let bitrate = null;
    try {
      const info = await probeMediaInfo(task.inputPath);
      duration = info.duration ? Math.round(info.duration) : null;
      bitrate = info.bitrate || null;
    } catch (err) {
      console.warn('[TV Encode] ffprobe failed:', err.message);
    }
    const hlsBitrate = parseHlsBandwidth(masterPath);
    if (hlsBitrate) bitrate = hlsBitrate;

    await db.TVAsset.update(
      {
        encode_status: 'ready',
        hls_path: hlsPath,
        storage_path_or_url: hlsPath,
        duration,
        bitrate
      },
      { where: { id: task.assetId } }
    );

    if (duration) {
      await updateProgramEndFromAsset(task.programId, duration);
    }
  } catch (err) {
    console.error('[TV Encode] Failed:', err);
    await db.TVAsset.update(
      { encode_status: 'failed', encode_message: err.message || 'Encode failed' },
      { where: { id: task.assetId } }
    );
  } finally {
    tvEncodingActive = false;
    processTvEncodeQueue();
  }
}

function runHlsEncode(inputPath, outputDir) {
  return new Promise((resolve, reject) => {
    fs.mkdirSync(outputDir, { recursive: true });
    const segmentPattern = path.join(outputDir, 'v%v', 'seg_%03d.ts');
    const playlistPattern = path.join(outputDir, 'v%v', 'prog_index.m3u8');
    const masterName = 'master.m3u8';

    const args = [
      '-y',
      '-i', inputPath,
      '-filter_complex',
      '[0:v]split=2[v0][v1];[v0]scale=w=1280:h=720:force_original_aspect_ratio=decrease:force_divisible_by=2[v0out];[v1]scale=w=854:h=480:force_original_aspect_ratio=decrease:force_divisible_by=2[v1out];[0:a]asplit=2[a0][a1]',
      '-map', '[v0out]',
      '-map', '[a0]',
      '-map', '[v1out]',
      '-map', '[a1]',
      '-c:v', 'libx264',
      '-c:a', 'aac',
      '-c:a:0', 'aac',
      '-c:a:1', 'aac',
      '-ar', '48000',
      '-b:a', '128k',
      '-b:a:0', '128k',
      '-b:a:1', '128k',
      '-b:v:0', '2800k',
      '-b:v:1', '1400k',
      '-maxrate:v:0', '2996k',
      '-maxrate:v:1', '1498k',
      '-bufsize:v:0', '4200k',
      '-bufsize:v:1', '2100k',
      '-hls_time', '4',
      '-hls_playlist_type', 'vod',
      '-hls_segment_filename', segmentPattern,
      '-master_pl_name', masterName,
      '-var_stream_map', 'v:0,a:0 v:1,a:1',
      playlistPattern
    ];

    const ffmpeg = spawn('ffmpeg', args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    ffmpeg.stderr.on('data', (data) => {
      stderr += data.toString();
    });
    ffmpeg.on('error', (err) => reject(err));
    ffmpeg.on('close', (code) => {
      if (code === 0) resolve();
      else reject(new Error(stderr || `ffmpeg exited with code ${code}`));
    });
  });
}

function parseHlsBandwidth(masterPath) {
  try {
    const data = fs.readFileSync(masterPath, 'utf8');
    const matches = [...data.matchAll(/BANDWIDTH=(\d+)/g)].map(m => Number(m[1]));
    if (!matches.length) return null;
    const max = Math.max(...matches);
    return Math.round(max / 1000);
  } catch (err) {
    return null;
  }
}

function probeMediaInfo(inputPath) {
  return new Promise((resolve, reject) => {
    const args = ['-v', 'error', '-show_entries', 'format=duration,bit_rate', '-of', 'json', inputPath];
    const ffprobe = spawn('ffprobe', args, { stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    ffprobe.stdout.on('data', (data) => { stdout += data.toString(); });
    ffprobe.stderr.on('data', (data) => { stderr += data.toString(); });
    ffprobe.on('error', (err) => reject(err));
    ffprobe.on('close', (code) => {
      if (code !== 0) return reject(new Error(stderr || `ffprobe exited with code ${code}`));
      try {
        const parsed = JSON.parse(stdout);
        const duration = parsed?.format?.duration ? Number(parsed.format.duration) : null;
        const bitrate = parsed?.format?.bit_rate ? Math.round(Number(parsed.format.bit_rate) / 1000) : null;
        resolve({ duration, bitrate });
      } catch (err) {
        reject(err);
      }
    });
  });
}

async function updateProgramEndFromAsset(programId, durationSeconds) {
  if (!programId || !durationSeconds) return;
  const program = await db.TVProgram.findByPk(programId);
  if (!program || !program.schedule_start || program.schedule_end) return;
  const startMs = new Date(program.schedule_start).getTime();
  if (!Number.isFinite(startMs)) return;
  const endMs = startMs + (Number(durationSeconds) * 1000);
  const endDate = new Date(endMs);
  await program.update({ schedule_end: endDate });
}

// --- Trends / Rankings ---
app.get('/api/trends/hashtags', async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 8, 20);
    const { start, end } = getJstDayRange();
    const [rows] = await db.sequelize.query(
      `SELECT h.name AS tag, COUNT(*) AS count
       FROM post_hashtags ph
       JOIN hashtags h ON h.id = ph.hashtag_id
       JOIN posts p ON p.id = ph.post_id
       WHERE p.createdAt BETWEEN :start AND :end
       GROUP BY h.id
       ORDER BY count DESC
       LIMIT :limit`,
      { replacements: { start, end, limit } }
    );
    res.status(200).json(rows);
  } catch (error) {
    console.error('Error fetching hashtag trends:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.get('/api/rankings/daily-posts', async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 5, 20);
    const { start, end } = getJstDayRange();
    const counts = await db.Post.findAll({
      attributes: [
        'user_id',
        [db.Sequelize.fn('COUNT', db.Sequelize.col('id')), 'count']
      ],
      where: {
        createdAt: { [db.Sequelize.Op.between]: [start, end] }
      },
      group: ['user_id'],
      order: [[db.Sequelize.literal('count'), 'DESC']],
      limit
    });

    const userIds = counts.map(row => row.user_id);
    const users = userIds.length
      ? await db.User.findAll({
        where: { id: userIds },
        attributes: ['id', 'username']
      })
      : [];
    await attachProfileInfo(users);
    const userMap = new Map(users.map(u => [u.id, u]));

    const ranking = counts.map(row => {
      const user = userMap.get(row.user_id);
      return {
        user_id: row.user_id,
        username: user?.username || `ID:${row.user_id}`,
        display_name: user?.display_name || null,
        icon_path: user?.icon_path || null,
        count: Number(row.get('count') || 0)
      };
    });

    res.status(200).json(ranking);
  } catch (error) {
    console.error('Error fetching daily rankings:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// ☁E�E��E�ーム用ルートを適用
app.use('/api/game', gameRoutes);

// ルートパスへのアクセスはSPAフォールバック(frontend/dist/index.html)に任せるため削除
// app.get('/', (req, res) => {
//   res.send('Welcome to Rumi Space Backend!');
// });

app.post('/api/register', async (req, res) => {
  const { username, email, password, honeypot, timestamp, 'h-captcha-response': captchaResponse } = req.body;
  const normalizedUsername = (username || '').trim();
  const userIp = req.ip;

  // hCaptcha Verification
  if (!captchaResponse) {
    return res.status(400).json({ message: 'Captcha verification is required' });
  }

  try {
    const verifyRes = await axios.post('https://hcaptcha.com/siteverify',
      new URLSearchParams({
        secret: process.env.HCAPTCHA_SECRET_KEY,
        response: captchaResponse
      }).toString(),
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
    );

    if (!verifyRes.data.success) {
      return res.status(400).json({ message: 'Captcha verification failed' });
    }
  } catch (err) {
    console.error('hCaptcha Error:', err);
    return res.status(500).json({ message: 'Internal server error during captcha verification' });
  }

  // ハニーポット�E確誁E(もし隠しフィールドに入力があればスパムとみなぁE
  if (honeypot && honeypot.trim() !== '') {
    console.log(`[Bot Detection] Honeypot triggered from IP: ${userIp}`);
    return res.status(400).json({ message: 'Registration failed' });
  }

  // ボット対筁E タイムスタンプ検証�E�E�E�E秒未満での登録はボットとみなす！E
  const currentTime = Date.now();
  const timeTaken = currentTime - parseInt(timestamp);
  if (timeTaken < 3000) {
    console.log(`[Bot Detection] Too fast registration (${timeTaken}ms) from IP: ${userIp}`);
    return res.status(400).json({ message: 'Please take your time filling out the form' });
  }

  // ボット対筁E 同一IPからの短時間での登録を防止
  const recentRegistrations = await db.User.findAll({
    where: {
      last_ip: userIp,
      createdAt: {
        [db.Sequelize.Op.gte]: new Date(Date.now() - 60 * 60 * 1000) // 過去1時間
      }
    }
  });

  if (recentRegistrations.length >= 3) {
    console.log(`[Bot Detection] Too many registrations from IP: ${userIp}`);
    return res.status(429).json({ message: 'Too many registration attempts. Please try again later.' });
  }

  try {
    if (!normalizedUsername) {
      return res.status(400).json({ message: 'Username is required' });
    }
    if (normalizedUsername.toLowerCase() === FEDERATION_RELAY_USERNAME.toLowerCase()) {
      return res.status(400).json({ message: 'Username is reserved' });
    }
    const usernameUsed = await isUsernameUsed(normalizedUsername);
    if (usernameUsed) {
      return res.status(409).json({ message: 'Username has been used before and cannot be used' });
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    const userCount = await db.User.count();
    const role = userCount === 0 ? 'admin' : 'user';

    const user = await db.User.create({
      username: normalizedUsername,
      email,
      password_hash: hashedPassword,
      role,
      last_ip: req.ip
    });
    await recordUsernameHistory(normalizedUsername, user.id);

    const token = await createSession(user, req);
    res.status(201).json({ message: 'User registered successfully', userId: user.id, token });
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ message: 'Username or email already exists' });
    }
    console.error('Error during user registration:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.post('/api/login', async (req, res) => {
  const { email, password } = req.body;
  const userIp = req.ip;

  try {
    // メールアドレスまぁEEusernameでユーザーを検索

    const user = await db.User.findOne({
      where: {
        [db.Sequelize.Op.or]: [
          { email: email },
          { username: email } // emailフィールドにusernameが�E力される可能性もあめE
        ]
      }
    });
    if (!user) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(400).json({ message: 'Invalid credentials' });
    }

    // Check if passwordless login is forced
    const profile = await db.UserProfile.findOne({ where: { user_id: user.id } });
    if (profile && profile.force_passwordless) {
      return res.status(403).json({ message: 'Password login is disabled. Please use your Passkey.' });
    }

    // Record last IP
    await user.update({ last_ip: req.ip });

    const token = await createSession(user, req);
    res.status(200).json({ message: 'Login successful', token });
  } catch (error) {
    console.error('Error during user login:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// 画像投稿API
app.post('/api/posts/image', authenticateToken, checkTimeout, upload.single('image'), async (req, res) => {
  const { title, description, link_url, is_ad, ad_duration } = req.body;
  const file_path = req.file ? `/uploads/${req.file.filename}` : null;

  if (!file_path) {
    return res.status(400).json({ message: 'No image file uploaded' });
  }

  const isAd = is_ad === 'true';
  const duration = parseInt(ad_duration);

  if (isAd) {
    if (isNaN(duration) || duration < 3 || duration > 90) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({ message: 'Invalid ad duration' });
    }
    const hasBalance = await checkAdBalance(req.user.id, duration);
    if (!hasBalance) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({ message: 'Insufficient ZSCoin for ad' });
    }
  }

  try {
    // サムネイルの甁EE (WebP)
    const thumbnailFilename = `thumb-${path.parse(req.file.filename).name}.webp`;
    const thumbnailPath = path.join(uploadsDir, thumbnailFilename);
    const thumbnailRelativePath = `/uploads/${thumbnailFilename}`;

    await sharp(req.file.path)
      .resize(800) // 800pxにリサイズ�E�E�E�アスペクト比維持E�E��E�E
      .webp({ quality: 80 }) // WebP形式、品質80
      .toFile(thumbnailPath);

    const post = await db.Post.create({
      user_id: req.user.id,
      type: 'image',
      title,
      description,
      file_path,
      thumbnail_path: thumbnailRelativePath,
      ip_address: req.ip,
      is_blocked: isAd, // 吁EE審査のためブロ
      link_url: link_url || null
    });
    await syncHashtagsForPost(post, title, description);

    if (isAd) {
      await processAd(req.user, post, duration);
    } else {
      await addZSCoin(req.user.id, 1, 'reward', 'Post Reward');
    }

    // Campaign Check
    await checkNewYearCampaign(req.user.id);

    if (!isAd) {
      // バックグラウンドでNSFWスキャンを宁E
      runBackgroundModeration(post.id, req.file.path);
      // Fediverse配信
      const user = await db.User.findByPk(req.user.id);
      broadcastPost(user, post);
      await emitNewPost(post.id);
    }

    res.status(201).json({ message: isAd ? 'Ad request submitted' : 'Image post created successfully', post });
  } catch (error) {
    console.error('Error creating image post:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// 音楽投稿API
app.post('/api/posts/music', authenticateToken, checkTimeout, upload.single('music'), async (req, res) => {
  const { title, description, is_ad, ad_duration } = req.body;
  const file_path = req.file ? `/uploads/${req.file.filename}` : null;

  if (!file_path) {
    return res.status(400).json({ message: 'No music file uploaded' });
  }

  const isAd = is_ad === 'true';
  const duration = parseInt(ad_duration);

  if (isAd) {
    if (isNaN(duration) || duration < 3 || duration > 90) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({ message: 'Invalid ad duration' });
    }
    const hasBalance = await checkAdBalance(req.user.id, duration);
    if (!hasBalance) {
      if (req.file) fs.unlinkSync(req.file.path);
      return res.status(400).json({ message: 'Insufficient ZSCoin for ad' });
    }
  }

  try {
    const post = await db.Post.create({
      user_id: req.user.id,
      type: 'music',
      title,
      description,
      file_path,
      ip_address: req.ip,
      is_blocked: isAd
    });
    await syncHashtagsForPost(post, title, description);

    if (isAd) {
      await processAd(req.user, post, duration);
    } else {
      await addZSCoin(req.user.id, 1, 'reward', 'Post Reward');
    }

    // Campaign Check
    await checkNewYearCampaign(req.user.id);

    if (!isAd) {
      const user = await db.User.findByPk(req.user.id);
      broadcastPost(user, post);
      await emitNewPost(post.id);
    }

    res.status(201).json({ message: isAd ? 'Ad request submitted' : 'Music post created successfully', post });
  } catch (error) {
    console.error('Error creating music post:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// つぶめE??投稿API
app.post('/api/posts/thought', authenticateToken, checkTimeout, async (req, res) => {
  const { title, description, is_ad, ad_duration } = req.body;

  if (!description) {
    return res.status(400).json({ message: 'Content is required for a thought' });
  }

  const isAd = is_ad === true || is_ad === 'true';
  const duration = parseInt(ad_duration);

  if (isAd) {
    if (isNaN(duration) || duration < 3 || duration > 90) {
      return res.status(400).json({ message: 'Invalid ad duration' });
    }
    const hasBalance = await checkAdBalance(req.user.id, duration);
    if (!hasBalance) {
      return res.status(400).json({ message: 'Insufficient ZSCoin for ad' });
    }
  }

  try {
    const post = await db.Post.create({
      user_id: req.user.id,
      type: 'thought',
      title,
      description,
      ip_address: req.ip,
      is_blocked: isAd
    });
    await syncHashtagsForPost(post, title, description);

    if (isAd) {
      await processAd(req.user, post, duration);
    } else {
      await addZSCoin(req.user.id, 1, 'reward', 'Post Reward');
    }

    // Campaign Check
    await checkNewYearCampaign(req.user.id);

    if (!isAd) {
      const user = await db.User.findByPk(req.user.id);
      broadcastPost(user, post);
      await emitNewPost(post.id);
    }

    res.status(201).json({ message: isAd ? 'Ad request submitted' : 'Thought post created successfully', post });
  } catch (error) {
    console.error('Error creating thought post:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Random Post API for Mix feature
app.get('/api/posts/random', async (req, res) => {
  try {
    const excludeIds = req.query.exclude ? req.query.exclude.split(',').map(Number) : [];

    // 一般ユーザーはブロチE�E��E�されてぁE�E��E�ぁE�E��E�稿のみ取征E
    const where = {};
    const token = req.headers.authorization?.split(' ')[1];
    let isAdminUser = false;
    let requestUserId = null;

    if (token) {
      try {
        const decoded = jwt.verify(token, JWT_SECRET);
        requestUserId = decoded.userId;
        const user = await db.User.findByPk(decoded.userId);
        if (user && user.role === 'admin') isAdminUser = true;
      } catch (e) { }
    }

    if (!isAdminUser) {
      where.is_blocked = false;
    }

    if (requestUserId && !isAdminUser) {
      const mutedUserIds = await getMutedUserIds(requestUserId);
      if (mutedUserIds.length > 0) {
        where.user_id = { [db.Sequelize.Op.notIn]: mutedUserIds };
      }
    }

    if (excludeIds.length > 0) {
      where.id = { [db.Sequelize.Op.notIn]: excludeIds };
    }

    const post = await db.Post.findOne({
      where,
      include: [{
        model: db.User,
        as: 'user',
        attributes: ['id', 'username'],
        include: [{ model: db.Role, as: 'roles', attributes: ['name', 'color'] }]
      }],
      order: db.sequelize.random()
    });

    if (!post) {
      return res.status(404).json({ message: 'No more posts available' });
    }

    await attachAdInfo(post);
    await attachReactionsToPosts(post, requestUserId);

    res.status(200).json(post);
  } catch (error) {
    console.error('Error fetching random post:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Reactions API
app.get('/api/reactions', optionalAuthenticateToken, async (req, res) => {
  try {
    const postId = parseInt(req.query.post_id, 10);
    if (!postId) {
      return res.status(400).json({ message: 'Post ID is required' });
    }
    const summary = await fetchReactionSummary([postId], req.user?.id || null);
    res.status(200).json({ post_id: postId, reactions: summary.get(postId) || [] });
  } catch (error) {
    console.error('Error fetching reactions:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.post('/api/reactions', authenticateToken, async (req, res) => {
  try {
    const postId = parseInt(req.body?.post_id, 10);
    const emoji = (req.body?.emoji || '').trim();
    if (!postId || !emoji) {
      return res.status(400).json({ message: 'Post ID and emoji are required' });
    }
    if (emoji.length > 16) {
      return res.status(400).json({ message: 'Emoji is too long' });
    }
    const post = await db.Post.findByPk(postId);
    if (!post || post.is_blocked) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const userId = req.user.id;
    const existing = await db.Reaction.findOne({
      where: { post_id: postId, user_id: userId, emoji }
    });

    let action = 'added';
    if (existing) {
      await existing.destroy();
      action = 'removed';
    } else {
      const totalForPost = await db.Reaction.count({
        where: { post_id: postId, user_id: userId }
      });
      if (totalForPost >= 10) {
        return res.status(400).json({ message: 'Too many reactions on this post' });
      }
      await db.Reaction.create({
        post_id: postId,
        user_id: userId,
        emoji
      });
    }

    if (action === 'added' && post.user_id !== userId) {
      await db.Notification.create({
        user_id: post.user_id,
        actor_id: userId,
        type: 'reaction',
        post_id: postId,
        reaction_emoji: emoji
      });

      try {
        const actor = await db.User.findByPk(userId);
        const actorName = actor?.display_name || actor?.username || 'Unknown';
        sendPushNotification(post.user_id, {
          title: 'Rumi Space',
          body: `${actorName} reacted to your post: ${emoji}`,
          url: `/posts/${postId}`
        });
      } catch (err) {
        console.error('Error sending reaction push:', err);
      }
    }

    const summary = await fetchReactionSummary([postId], userId);
    res.status(200).json({
      post_id: postId,
      action,
      reactions: summary.get(postId) || []
    });
  } catch (error) {
    console.error('Error toggling reaction:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});


// 投稿一覧API (ペ�Eジネ�Eション対忁E
app.get('/api/posts', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;

    // 一般ユーザーはブロチE�E��E�されてぁE�E��E�ぁE�E��E�稿のみ取征E
    const where = {};
    const token = req.headers.authorization?.split(' ')[1];
    let isAdminUser = false;
    let requestUserId = null;

    if (token) {
      try {
        const decoded = jwt.verify(token, JWT_SECRET);
        requestUserId = decoded.userId;
        const user = await db.User.findByPk(decoded.userId);
        if (user && user.role === 'admin') isAdminUser = true;
      } catch (e) { }
    }

    if (!isAdminUser) {
      where.is_blocked = false;
    }

    if (requestUserId && !isAdminUser) {
      const mutedUserIds = await getMutedUserIds(requestUserId);
      if (mutedUserIds.length > 0) {
        where.user_id = { [db.Sequelize.Op.notIn]: mutedUserIds };
      }
    }

    const { count, rows } = await db.Post.findAndCountAll({
      where,
      include: [{
        model: db.User,
        as: 'user',
        attributes: ['id', 'username'],
        include: [{ model: db.Role, as: 'roles', attributes: ['name', 'color'] }]
      }],
      order: [['createdAt', 'DESC']],

      limit: limit,
      offset: offset
    });

    await attachProfileInfo(rows);
    await attachAdInfo(rows);

    const postsWithAds = await injectAdsIntoPosts(rows);
    await attachReactionsToPosts(postsWithAds, requestUserId);

    res.status(200).json({
      posts: postsWithAds,
      totalCount: count,
      currentPage: page,
      totalPages: Math.ceil(count / limit),
      hasMore: page < Math.ceil(count / limit)
    });
  } catch (error) {
    console.error('Error fetching posts:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Recommended posts API (experimental)
app.get('/api/posts/recommended', authenticateToken, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;
    const where = {};

    const requestUser = await db.User.findByPk(req.user.id);
    const isAdminUser = requestUser && requestUser.role === 'admin';
    if (!isAdminUser) {
      where.is_blocked = false;
    }
    const mutedUserIds = !isAdminUser ? await getMutedUserIds(req.user.id) : [];
    if (mutedUserIds.length > 0) {
      where.user_id = { [db.Sequelize.Op.notIn]: mutedUserIds };
    }

    const [authorRows] = await db.sequelize.query(
      `SELECT p.user_id as author_id, COUNT(c.id) as comment_count
       FROM comments c
       JOIN posts p ON c.post_id = p.id
       WHERE c.user_id = :userId
       GROUP BY p.user_id
       ORDER BY comment_count DESC
       LIMIT 50`,
      { replacements: { userId: req.user.id } }
    );

    if (!authorRows || authorRows.length === 0) {
      const { count, rows } = await db.Post.findAndCountAll({
        where,
        include: [{
          model: db.User,
          as: 'user',
          attributes: ['id', 'username'],
          include: [{ model: db.Role, as: 'roles', attributes: ['name', 'color'] }]
        }],
        order: [['createdAt', 'DESC']],
        limit,
        offset
      });

      await attachProfileInfo(rows);
      await attachAdInfo(rows);
      const postsWithAds = await injectAdsIntoPosts(rows);
      await attachReactionsToPosts(postsWithAds, req.user.id);

      return res.status(200).json({
        posts: postsWithAds,
        totalCount: count,
        currentPage: page,
        totalPages: Math.ceil(count / limit),
        hasMore: page < Math.ceil(count / limit)
      });
    }

    const authorWeights = new Map(
      authorRows
        .map(row => [row.author_id, Math.max(1, Number(row.comment_count) || 1)])
        .filter(([authorId]) => !mutedUserIds.includes(authorId))
    );
    const authorIds = [...authorWeights.keys()];
    if (authorIds.length === 0) {
      return res.status(200).json({
        posts: [],
        totalCount: 0,
        currentPage: page,
        totalPages: 0,
        hasMore: false,
        message: 'No available authors for recommendations'
      });
    }
    const fetchLimit = limit * 5;
    const Op = db.Sequelize.Op;

    const include = [{
      model: db.User,
      as: 'user',
      attributes: ['id', 'username'],
      include: [{ model: db.Role, as: 'roles', attributes: ['name', 'color'] }]
    }];

    const [highPosts, lowPosts, totalCount] = await Promise.all([
      db.Post.findAll({
        where: { ...where, user_id: { [Op.in]: authorIds } },
        include,
        order: [['createdAt', 'DESC']],
        limit: fetchLimit,
        offset
      }),
      db.Post.findAll({
        where: { ...where, user_id: { [Op.notIn]: authorIds } },
        include,
        order: [['createdAt', 'DESC']],
        limit: fetchLimit,
        offset
      }),
      db.Post.count({ where })
    ]);

    const freshnessScore = (post) => {
      const ageHours = (Date.now() - new Date(post.createdAt).getTime()) / 3600000;
      return Math.exp(-ageHours / 36);
    };

    const pickWeighted = (pool, weightFn) => {
      if (pool.length === 0) return null;
      const weights = pool.map(weightFn);
      const total = weights.reduce((sum, w) => sum + w, 0);
      if (total <= 0) return pool.shift();
      let threshold = Math.random() * total;
      for (let i = 0; i < pool.length; i++) {
        threshold -= weights[i];
        if (threshold <= 0) {
          return pool.splice(i, 1)[0];
        }
      }
      return pool.shift();
    };

    const recentThreshold = Date.now() - 7 * 24 * 3600000;
    const highRecent = highPosts.filter(p => new Date(p.createdAt).getTime() >= recentThreshold);
    const highOld = highPosts.filter(p => new Date(p.createdAt).getTime() < recentThreshold);
    const lowRecent = lowPosts.filter(p => new Date(p.createdAt).getTime() >= recentThreshold);
    const lowOld = lowPosts.filter(p => new Date(p.createdAt).getTime() < recentThreshold);

    const highPool = [...highRecent, ...highOld];
    const lowPool = [...lowRecent, ...lowOld];
    const result = [];
    const usedIds = new Set();

    const takePost = (post) => {
      if (!post || usedIds.has(post.id)) return false;
      usedIds.add(post.id);
      result.push(post);
      return true;
    };

    const targetRecentCount = Math.ceil(limit * 0.6);
    let recentPicked = 0;

    while (result.length < limit && (highPool.length > 0 || lowPool.length > 0)) {
      for (let i = 0; i < 4 && result.length < limit; i++) {
        const preferRecent = recentPicked < targetRecentCount && (highRecent.length > 0 || highPool.length > 0);
        const sourcePool = preferRecent ? highRecent : highPool;
        const picked = pickWeighted(sourcePool, (post) => {
          const authorWeight = authorWeights.get(post.user_id) || 1;
          return authorWeight * (0.7 + freshnessScore(post));
        });
        if (picked) {
          if (new Date(picked.createdAt).getTime() >= recentThreshold) recentPicked += 1;
          takePost(picked);
        }
      }

      if (result.length >= limit) break;

      const lowPreferRecent = recentPicked < targetRecentCount && (lowRecent.length > 0 || lowPool.length > 0);
      const lowSource = lowPreferRecent ? lowRecent : lowPool;
      const lowPicked = pickWeighted(lowSource, (post) => freshnessScore(post));
      if (lowPicked) {
        if (new Date(lowPicked.createdAt).getTime() >= recentThreshold) recentPicked += 1;
        takePost(lowPicked);
      }
    }

    while (result.length < limit && highPool.length > 0) {
      const picked = pickWeighted(highPool, (post) => {
        const authorWeight = authorWeights.get(post.user_id) || 1;
        return authorWeight * (0.5 + freshnessScore(post));
      });
      if (picked) takePost(picked);
    }

    while (result.length < limit && lowPool.length > 0) {
      const picked = pickWeighted(lowPool, (post) => freshnessScore(post));
      if (picked) takePost(picked);
    }

    await attachProfileInfo(result);
    await attachAdInfo(result);
    const postsWithAds = await injectAdsIntoPosts(result);
    await attachReactionsToPosts(postsWithAds, req.user.id);

    res.status(200).json({
      posts: postsWithAds,
      totalCount,
      currentPage: page,
      totalPages: Math.ceil(totalCount / limit),
      hasMore: page < Math.ceil(totalCount / limit)
    });
  } catch (error) {
    console.error('Error fetching recommended posts:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// 小説投稿API
app.post('/api/posts/novel', authenticateToken, checkTimeout, upload.single('cover'), async (req, res) => {
  const { title, summary, body } = req.body;
  const cover = req.file ? `/uploads/${req.file.filename}` : null;

  if (!title || !summary || !body) {
    if (req.file) fs.unlinkSync(req.file.path);
    return res.status(400).json({ message: 'Title, summary, and body are required for a novel' });
  }
  if (body.length > 500000) {
    if (req.file) fs.unlinkSync(req.file.path);
    return res.status(400).json({ message: 'Body is too long' });
  }

  try {
    const post = await db.Post.create({
      user_id: req.user.id,
      type: 'novel',
      title,
      summary,
      description: summary,
      body,
      cover_image: cover,
      ip_address: req.ip,
      is_blocked: false
    });

    await addZSCoin(req.user.id, 1, 'reward', 'Post Reward');
    await syncHashtagsForPost(post, title, summary, body);

    // Campaign Check
    await checkNewYearCampaign(req.user.id);

    const user = await db.User.findByPk(req.user.id);
    broadcastPost(user, post);
    await emitNewPost(post.id);

    res.status(201).json({ message: 'Novel created successfully', post });
  } catch (error) {
    console.error('Error creating novel post:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// 検索API (演算子対忁E
app.get('/api/search/posts', async (req, res) => {
  const rawQuery = (req.query.q || req.query.query || '').trim();
  const page = parseInt(req.query.page) || 1;
  const limit = parseInt(req.query.limit) || 20;
  const offset = (page - 1) * limit;

  if (!rawQuery) {
    return res.status(400).json({ message: 'Query is required' });
  }

  const andWhere = [];
  const postWhere = {};
  const token = req.headers.authorization?.split(' ')[1];
  let isAdminUser = false;
  let tagFilter = null;
  let userFilter = null;
  let typeFilter = null;

  if (token) {
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      const user = await db.User.findByPk(decoded.userId);
      if (user && user.role === 'admin') isAdminUser = true;
    } catch (e) { }
  }

  if (!isAdminUser) {
    postWhere.is_blocked = false;
  }

  // Parse operators: user:, type:, tag: or #tag, before:, after:
  const tokens = rawQuery.match(/"[^"]+"|\S+/g) || [];
  tokens.forEach(tokenStr => {
    const token = tokenStr.replace(/^"|"$/g, '');
    const lower = token.toLowerCase();
    if (lower.startsWith('user:')) {
      const username = token.slice(5);
      if (username) {
        userFilter = username;
      }
    } else if (lower.startsWith('type:')) {
      const type = token.slice(5);
      if (['image', 'music', 'thought', 'mix', 'novel'].includes(type)) {
        typeFilter = type;
      }
    } else if (lower.startsWith('tag:')) {
      const tag = token.slice(4).replace(/^#/, '');
      if (tag) {
        tagFilter = tag.toLowerCase();
      }
    } else if (token.startsWith('#')) {
      const tag = token.slice(1);
      if (tag) {
        tagFilter = tag.toLowerCase();
      }
    } else if (lower.startsWith('before:')) {
      const dateStr = token.slice(7);
      const date = new Date(dateStr);
      if (!isNaN(date)) {
        postWhere.createdAt = postWhere.createdAt || {};
        postWhere.createdAt[db.Sequelize.Op.lt] = date;
      }
    } else if (lower.startsWith('after:')) {
      const dateStr = token.slice(6);
      const date = new Date(dateStr);
      if (!isNaN(date)) {
        postWhere.createdAt = postWhere.createdAt || {};
        postWhere.createdAt[db.Sequelize.Op.gt] = date;
      }
    } else {
      andWhere.push({
        [db.Sequelize.Op.or]: [
          { title: { [db.Sequelize.Op.like]: `%${token}%` } },
          { description: { [db.Sequelize.Op.like]: `%${token}%` } },
          { summary: { [db.Sequelize.Op.like]: `%${token}%` } },
          { body: { [db.Sequelize.Op.like]: `%${token}%` } }
        ]
      });
    }
  });

  if (andWhere.length > 0) {
    postWhere[db.Sequelize.Op.and] = andWhere;
  }
  if (typeFilter) {
    postWhere.type = typeFilter;
  }

  const include = [{
    model: db.User,
    as: 'user',
    attributes: ['id', 'username'],
    include: [{ model: db.Role, as: 'roles', attributes: ['name', 'color'] }]
  }];

  if (tagFilter) {
    include.push({
      model: db.Hashtag,
      as: 'hashtags',
      through: { attributes: [] },
      where: { name: tagFilter }
    });
  }

  if (userFilter) {
    include[0].where = { username: { [db.Sequelize.Op.like]: `%${userFilter}%` } };
  }

  try {
    const { count, rows } = await db.Post.findAndCountAll({
      where: postWhere,
      include,
      order: [['createdAt', 'DESC']],
      limit,
      offset,
      distinct: true
    });

    await attachProfileInfo(rows);
    await attachAdInfo(rows);

    res.json({
      count,
      page,
      totalPages: Math.ceil(count / limit),
      posts: rows
    });
  } catch (error) {
    console.error('Error searching posts:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});


// ??????API
app.get('/api/search/users', async (req, res) => {
  const rawQuery = (req.query.q || req.query.query || '').trim();
  const page = parseInt(req.query.page) || 1;
  const limit = Math.min(parseInt(req.query.limit) || 20, 50);
  const offset = (page - 1) * limit;

  if (!rawQuery) {
    return res.json({ users: [], totalPages: 1, external: null });
  }

  try {
    const userIdsFromProfiles = await db.UserProfile.findAll({
      where: { display_name: { [db.Sequelize.Op.like]: `%${rawQuery}%` } },
      attributes: ['user_id']
    });
    const profileIds = userIdsFromProfiles.map(item => item.user_id);

    const users = await db.User.findAll({
      where: {
        [db.Sequelize.Op.or]: [
          { username: { [db.Sequelize.Op.like]: `%${rawQuery}%` } },
          ...(profileIds.length > 0 ? [{ id: { [db.Sequelize.Op.in]: profileIds } }] : [])
        ]
      },
      attributes: ['id', 'username', 'createdAt'],
      order: [['createdAt', 'DESC']],
      limit,
      offset
    });

    await attachProfileInfo(users);

    const external = parseFediverseHandle(rawQuery) ? await fetchFediverseAccount(rawQuery) : null;
    if (external && federationSequelize) {
      try {
        await upsertFederationSubscription(FEDERATION_GLOBAL_USER_ID, external);
        await sendRelayFollow(external);
      } catch (e) {
        console.warn('[Federation] Auto-subscribe failed:', e.message);
      }
    }

    res.json({
      users,
      totalPages: users.length === limit ? page + 1 : page,
      external
    });
  } catch (error) {
    console.error('Error searching users:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});


// Fediverse profile API
app.get('/api/federation/profile', async (req, res) => {
  const handle = (req.query.handle || req.query.acct || '').trim();
  if (!handle) {
    return res.status(400).json({ message: 'Handle is required' });
  }

  try {
    const profile = await fetchFediverseAccount(handle);
    if (!profile) {
      return res.status(404).json({ message: 'Profile not found' });
    }
    res.json(profile);
  } catch (error) {
    console.error('Error fetching Fediverse profile:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Federation subscriptions (experimental)
app.get('/api/federation/subscriptions/status', authenticateToken, async (req, res) => {
  try {
    const handle = (req.query.handle || '').trim();
    if (!handle) return res.status(400).json({ message: 'Handle is required' });
    const [rows] = await federationSequelize.query(
      'SELECT 1 FROM federation_subscriptions WHERE user_id = ? AND handle = ? COLLATE NOCASE LIMIT 1',
      { replacements: [FEDERATION_GLOBAL_USER_ID, handle] }
    );
    res.status(200).json({ subscribed: rows.length > 0 });
  } catch (error) {
    console.error('Federation status error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.post('/api/federation/subscribe', authenticateToken, async (req, res) => {
  try {
    const handle = (req.body.handle || req.query.handle || '').trim();
    if (!handle) return res.status(400).json({ message: 'Handle is required' });
    const account = await fetchFediverseAccount(handle);
    if (!account) return res.status(404).json({ message: 'Profile not found' });
    await upsertFederationSubscription(FEDERATION_GLOBAL_USER_ID, account);
    await sendRelayFollow(account);
    res.status(201).json({ message: 'Subscribed', account });
  } catch (error) {
    console.error('Federation subscribe error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.get('/api/federation/timeline', authenticateToken, async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;

    const subscriptions = await listFederationSubscriptions(FEDERATION_GLOBAL_USER_ID);
    if (!subscriptions || subscriptions.length === 0) {
      return res.status(200).json({
        posts: [],
        totalCount: 0,
        currentPage: page,
        totalPages: 0,
        hasMore: false
      });
    }

    const actorUrls = subscriptions.map(sub => sub.actor_url).filter(Boolean);
    let inboxPosts = [];
    if (actorUrls.length > 0 && federationSequelize) {
      const inboxLimit = Math.max(limit * 5, 100);
      const placeholders = actorUrls.map(() => '?').join(',');
      const [rows] = await federationSequelize.query(
        `SELECT id, actor_url, handle, display_name, avatar_url, content, link_url, published, updatedAt
         FROM federation_inbox_posts
         WHERE actor_url IN (${placeholders})
         ORDER BY datetime(published) DESC
         LIMIT ?`,
        { replacements: [...actorUrls, inboxLimit] }
      );
      inboxPosts = mapFederationInboxRowsToPosts(rows);
    }

    const fetches = await Promise.all(
      subscriptions.map(async (sub) => {
        const items = await fetchOutboxItems(sub.outbox_url, 30);
        return mapFederationItemsToPosts(items, sub);
      })
    );
    const outboxPosts = fetches.flat();
    let deletedIds = new Set();
    if (actorUrls.length > 0 && federationSequelize) {
      const placeholders = actorUrls.map(() => '?').join(',');
      const [rows] = await federationSequelize.query(
        `SELECT id FROM federation_deleted_posts WHERE actor_url IN (${placeholders})`,
        { replacements: actorUrls }
      );
      deletedIds = new Set((rows || []).map(r => r.id));
    }
    const combined = [];
    const seen = new Set();
    inboxPosts.forEach((post) => {
      if (!post?.id || seen.has(post.id) || deletedIds.has(post.id)) return;
      seen.add(post.id);
      combined.push(post);
    });
    outboxPosts.forEach((post) => {
      if (!post?.id || seen.has(post.id) || deletedIds.has(post.id)) return;
      seen.add(post.id);
      combined.push(post);
    });
    combined.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const paged = combined.slice(offset, offset + limit);

    res.status(200).json({
      posts: paged,
      totalCount: combined.length,
      currentPage: page,
      totalPages: Math.ceil(combined.length / limit),
      hasMore: offset + limit < combined.length
    });
  } catch (error) {
    console.error('Federation timeline error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});




// 小説一覧API�E�E�E�タイトル�E�E�E�あらすじ�E�Eみ�E�E�E�E
app.get('/api/novels', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 20;
    const offset = (page - 1) * limit;

    const where = { type: 'novel', is_blocked: false };
    const { count, rows } = await db.Post.findAndCountAll({
      where,
      attributes: ['id', 'title', 'summary', 'cover_image', 'createdAt', 'user_id'],
      include: [{
        model: db.User,
        as: 'user',
        attributes: ['id', 'username'],
        include: [{ model: db.Role, as: 'roles', attributes: ['name', 'color'] }]
      }],
      order: [['createdAt', 'DESC']],
      limit,
      offset
    });

    await attachProfileInfo(rows);

    res.json({
      count,
      page,
      totalPages: Math.ceil(count / limit),
      novels: rows
    });
  } catch (error) {
    console.error('Error fetching novels:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// 投稿詳細取得API
app.get('/api/posts/:postId', async (req, res) => {
  const token = req.headers.authorization?.split(' ')[1];
  let requestUserId = null;
  if (token) {
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      requestUserId = decoded.userId;
    } catch (e) { }
  }

  try {
    const post = await db.Post.findByPk(req.params.postId, {
      include: [{
        model: db.User,
        as: 'user',
        attributes: ['id', 'username', 'bio', 'social_links'],
        include: [{ model: db.Role, as: 'roles', attributes: ['name', 'color'] }]
      }]
    });
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }
    await attachProfileInfo(post);
    await attachAdInfo(post);
    await attachReactionsToPosts(post, requestUserId);
    res.status(200).json(post);
  } catch (error) {
    console.error('Error fetching post:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// 小説詳細API�E�E�E�本斁E�E��E�き�E�E�E
app.get('/api/novels/:id', async (req, res) => {
  try {
    const post = await db.Post.findByPk(req.params.id, {
      include: [{
        model: db.User,
        as: 'user',
        attributes: ['id', 'username', 'bio', 'social_links'],
        include: [{ model: db.Role, as: 'roles', attributes: ['name', 'color'] }]
      }]
    });
    if (!post || post.type !== 'novel' || post.is_blocked) {
      return res.status(404).json({ message: 'Novel not found' });
    }
    await attachProfileInfo(post);
    res.status(200).json(post);
  } catch (error) {
    console.error('Error fetching novel:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});


// ZSCoin Balance API
app.get('/api/zscoin', authenticateToken, async (req, res) => {
  try {
    const coin = await db.ZSCoin.findOne({ where: { user_id: req.user.id } });
    res.json({ balance: coin ? coin.balance : 0 });
  } catch (error) {
    console.error('Error fetching ZSCoin balance:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// ZSCoin Transfer API
app.post('/api/zscoin/transfer', authenticateToken, async (req, res) => {
  const { recipientUsername, amount, description } = req.body;
  const senderId = req.user.id;
  const transferAmount = parseInt(amount);

  if (!recipientUsername || isNaN(transferAmount) || transferAmount <= 0) {
    return res.status(400).json({ message: 'Invalid request' });
  }

  try {
    // Check Sender Balance
    const senderCoin = await db.ZSCoin.findOne({ where: { user_id: senderId } });
    if (!senderCoin || senderCoin.balance < transferAmount) {
      return res.status(400).json({ message: 'Insufficient balance' });
    }

    // Find Recipient
    const recipient = await db.User.findOne({ where: { username: recipientUsername } });
    if (!recipient) {
      return res.status(404).json({ message: 'Recipient not found' });
    }
    if (recipient.id === senderId) {
      return res.status(400).json({ message: 'Cannot transfer to yourself' });
    }

    // Execute Transfer (Transaction would be better, but keeping it simple for SQLite/Sequelize structure here)
    await senderCoin.decrement('balance', { by: transferAmount });

    const [recipientCoin] = await db.ZSCoin.findOrCreate({
      where: { user_id: recipient.id },
      defaults: { balance: 0 }
    });
    await recipientCoin.increment('balance', { by: transferAmount });

    // Log Transaction
    await db.ZSCoinTransaction.create({
      sender_id: senderId,
      receiver_id: recipient.id,
      amount: transferAmount,
      type: 'transfer',
      description: description || 'User Transfer'
    });

    res.json({ message: 'Transfer successful', newBalance: senderCoin.balance - transferAmount });

    // Notify Recipient (Push)
    const profile = await db.UserProfile.findOne({ where: { user_id: recipient.id } });
    // Assuming notify_comment or generic notification setting controls this, or always send for money
    const sender = await db.User.findByPk(senderId);
    await sendPushNotification(recipient.id, {
      title: 'ZSCoin Received',
      body: `You received ${transferAmount} ZSC from ${sender.username}.`,
      url: '/zscoin'
    });

  } catch (error) {
    console.error('Error processing transfer:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// ZSCoin History API
app.get('/api/zscoin/history', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const history = await db.ZSCoinTransaction.findAll({
      where: {
        [db.Sequelize.Op.or]: [
          { sender_id: userId },
          { receiver_id: userId }
        ]
      },
      order: [['createdAt', 'DESC']],
      limit: 50
    });

    // Enrich with user info
    const enrichedHistory = await Promise.all(history.map(async (tx) => {
      const isSender = tx.sender_id === userId;
      const otherUserId = isSender ? tx.receiver_id : tx.sender_id;
      let otherUserName = 'System';

      if (otherUserId) {
        const otherUser = await db.User.findByPk(otherUserId, { attributes: ['username'] });
        if (otherUser) {
          otherUserName = otherUser.username;
        }
      }

      return {
        ...tx.toJSON(),
        isSender,
        otherUserName: otherUserName
      };
    }));

    res.json(enrichedHistory);
  } catch (error) {
    console.error('Error fetching ZSCoin history:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Gacha status API
app.get('/api/gacha/status', authenticateToken, async (req, res) => {
  try {
    const parts = getJstParts();
    const eventDate = `${String(parts.year).padStart(4, '0')}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
    const eventsToday = GACHA_EVENTS.filter((event) => isEventDay(parts, event));

    const events = await Promise.all(eventsToday.map(async (event) => {
      const open = isWithinEventWindow(parts, event);
      const record = await db.GachaDraw.findOne({
        where: {
          user_id: req.user.id,
          event_key: event.key,
          event_date: eventDate
        }
      });
      const drawCount = record ? record.draw_count : 0;

      return {
        key: event.key,
        title: event.title,
        open,
        year: parts.year,
        maxDraws: event.maxDraws,
        remaining: open ? Math.max(0, event.maxDraws - drawCount) : 0,
        eventDate,
        window: {
          month: parts.month,
          day: parts.day,
          start: `${String(event.startHour).padStart(2, '0')}:${String(event.startMinute).padStart(2, '0')}`,
          end: `${String(event.endHour).padStart(2, '0')}:${String(event.endMinute).padStart(2, '0')}`,
          timezone: 'Asia/Tokyo'
        }
      };
    }));

    res.json({ events });
  } catch (error) {
    console.error('Error fetching gacha status:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Gacha draw API
app.post('/api/gacha/draw', authenticateToken, async (req, res) => {
  try {
    const parts = getJstParts();
    const eventKey = req.body?.eventKey || 'year_end_free';
    const event = GACHA_EVENTS.find((candidate) => candidate.key === eventKey);
    if (!event) {
      return res.status(400).json({ message: 'Invalid gacha event' });
    }

    if (!isWithinEventWindow(parts, event)) {
      return res.status(403).json({ message: 'Gacha is not available' });
    }

    const year = parts.year;
    const eventDate = `${String(parts.year).padStart(4, '0')}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
    const [record] = await db.GachaDraw.findOrCreate({
      where: { user_id: req.user.id, event_key: event.key, event_date: eventDate },
      defaults: { year, event_key: event.key, event_date: eventDate, draw_count: 0 }
    });

    if (record.draw_count >= event.maxDraws) {
      return res.status(429).json({ message: 'Gacha limit reached' });
    }

    const usedCount = record.draw_count + 1;
    await record.increment('draw_count', { by: 1 });

    const reward = pickGachaReward();
    await addZSCoin(req.user.id, reward, `gacha:${event.key}`, `${event.title} ${eventDate}`);

    res.json({
      eventKey: event.key,
      reward,
      remaining: Math.max(0, event.maxDraws - usedCount),
      year
    });
  } catch (error) {
    console.error('Error processing gacha draw:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// ユーザープロフィール取得API
app.get('/api/users/:username/profile', async (req, res) => {
  const { username } = req.params;

  try {
    const user = await db.User.findOne({
      where: { username: username },
      attributes: ['id', 'username', 'bio', 'social_links', 'createdAt'],
      include: [{ model: db.Role, as: 'roles', attributes: ['id', 'name', 'color'] }]
    });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    await attachProfileInfo(user);

    const posts = await db.Post.findAll({
      where: { user_id: user.id, is_blocked: false },
      order: [['createdAt', 'DESC']],
      include: [{ model: db.User, as: 'user', attributes: ['id', 'username'] }]
    });
    await attachProfileInfo(posts);
    await attachAdInfo(posts);

    // Game relationship: who is this user a vassal of?
    let underLord = null;
    if (db.gameDb?.Territory) {
      const territory = await db.gameDb.Territory.findOne({ where: { vassal_id: user.id } });
      if (territory) {
        const lord = await db.User.findByPk(territory.lord_id, { attributes: ['id', 'username'] });
        underLord = {
          lord_id: territory.lord_id,
          lord_username: lord ? lord.username : null
        };
      }
    }

    // attachProfileInfoで付与された?E??を確実に含めるためtoJSON()を使用
    const userJson = user.toJSON();
    const aliasRecord = await db.FediverseAlias.findOne({ where: { user_id: user.id } });
    if (user.dataValues) {
      Object.assign(userJson, {
        display_name: user.dataValues.display_name,
        icon_path: user.dataValues.icon_path,
        banner_path: user.dataValues.banner_path,
        force_passwordless: user.dataValues.force_passwordless,
        notify_comment: user.dataValues.notify_comment,
        notify_reply: user.dataValues.notify_reply,
        fediverse_alias: aliasRecord?.alias || null
      });
    }

    res.status(200).json({
      user: { ...userJson, game_under_lord: underLord }, posts: posts.map(p => {
        const pJson = p.toJSON();
        if (p.user && p.user.dataValues) {
          pJson.user = {
            ...p.user.toJSON(),
            display_name: p.user.dataValues.display_name,
            icon_path: p.user.dataValues.icon_path
          };
        }
        return pJson;
      })
    });
  } catch (error) {
    console.error('Error fetching user profile:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// コメント投稿API
app.post('/api/posts/:postId/comments', authenticateToken, checkTimeout, async (req, res) => {
  const { postId } = req.params;
  const { content, parent_comment_id } = req.body;
  const user_id = req.user.id;

  try {
    const post = await db.Post.findByPk(postId);
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    if (parent_comment_id) {
      const parentComment = await db.Comment.findOne({
        where: { id: parent_comment_id, post_id: postId }
      });
      if (!parentComment) {
        return res.status(404).json({ message: 'Parent comment not found on this post' });
      }
    }

    const comment = await db.Comment.create({
      content,
      post_id: parseInt(postId),
      user_id,
      parent_comment_id,
      ip_address: req.ip
    });

    // Campaign Check: Comments do not count for this campaign
    // await checkNewYearCampaign(req.user.id);

    // ブロードキャスチE(非同朁E
    (async () => {
      try {
        if (parent_comment_id) {
          // 返信の場合：親コメンチEE投稿??通知
          const parentComment = await db.Comment.findByPk(parent_comment_id);
          if (parentComment && parentComment.user_id !== user_id) {
            await db.Notification.create({
              user_id: parentComment.user_id,
              actor_id: user_id,
              type: 'reply',
              post_id: parseInt(postId),
              comment_id: comment.id
            });

            // Send Push
            const recipientProfile = await db.UserProfile.findOne({ where: { user_id: parentComment.user_id } });
            if (!recipientProfile || recipientProfile.notify_reply !== false) {
              const actor = await db.User.findByPk(user_id);
              const actorName = actor.display_name || actor.username;
              sendPushNotification(parentComment.user_id, {
                title: 'Rumi Space',
                body: `${actorName} replied to your comment.`,
                url: `/posts/${postId}`
              });
            }
          }
        } else {
          // 通常のコメンチEE場合：投稿主に通知
          if (post.user_id !== user_id) {
            await db.Notification.create({
              user_id: post.user_id,
              actor_id: user_id,
              type: 'comment',
              post_id: parseInt(postId),
              comment_id: comment.id
            });

            // Send Push
            const recipientProfile = await db.UserProfile.findOne({ where: { user_id: post.user_id } });
            if (!recipientProfile || recipientProfile.notify_comment !== false) {
              const actor = await db.User.findByPk(user_id);
              const actorName = actor.display_name || actor.username;
              sendPushNotification(post.user_id, {
                title: 'Rumi Space',
                body: `${actorName} commented on your post.`,
                url: `/posts/${postId}`
              });
            }
          }
        }
      } catch (err) {
        console.error('Error creating notification:', err);
      }
    })();

    res.status(201).json({ message: 'Comment posted successfully', comment });

  } catch (error) {
    console.error('Error posting comment:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// コメント一覧API
app.get('/api/posts/:postId/comments', async (req, res) => {
  const { postId } = req.params;

  try {
    const comments = await db.Comment.findAll({
      where: { post_id: postId },
      include: [
        {
          model: db.User,
          as: 'user',
          attributes: ['id', 'username']
        }
      ],
      order: [['createdAt', 'ASC']]
    });

    await attachProfileInfo(comments);

    const commentMap = {};
    const rootComments = [];
    comments.forEach(comment => {
      comment.dataValues.replies = [];
      commentMap[comment.id] = comment;
      if (comment.parent_comment_id) {
        if (commentMap[comment.parent_comment_id]) {
          commentMap[comment.parent_comment_id].dataValues.replies.push(comment);
        }
      } else {
        rootComments.push(comment);
      }
    });

    res.status(200).json(rootComments);
  } catch (error) {
    console.error('Error fetching comments:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// コメント削除API
app.delete('/api/posts/:postId/comments/:commentId', authenticateToken, async (req, res) => {
  const { postId, commentId } = req.params;

  try {
    const comment = await db.Comment.findOne({
      where: { id: commentId, post_id: postId }
    });

    if (!comment) {
      return res.status(404).json({ message: 'Comment not found' });
    }

    const requestUser = await db.User.findByPk(req.user.id);
    const isAdminUser = requestUser.role === 'admin';

    // 自?E?Eコメント、まぁEE管?E??E??ら削除可能
    if (comment.user_id !== req.user.id && !isAdminUser) {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    // 子コメントがある場吁EEど?E?E    // シンプルに削除?E?一?ECASCADE されてequelize の include replies に影響する?E?E    // 現状のDB設計では CASCADE 持E???Eなれな稿削除時と同様に destroy を呼ぶ
    await comment.destroy();
    res.status(200).json({ message: 'Comment deleted successfully' });
  } catch (error) {
    console.error('Error deleting comment:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// --- Admin APIs ---

// Get pending ads (Admin)
app.get('/api/admin/ads', authenticateToken, isAdmin, async (req, res) => {
  try {
    const ads = await db.Ad.findAll({
      where: { status: 'pending' },
      order: [['createdAt', 'DESC']]
    });

    const enrichedAds = await Promise.all(ads.map(async (ad) => {
      const post = await db.Post.findByPk(ad.post_id, {
        include: [{ model: db.User, as: 'user', attributes: ['username'] }]
      });
      return {
        ...ad.toJSON(),
        post: post
      };
    }));

    res.json(enrichedAds);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching ads' });
  }
});

// Approve/Reject Ad
app.put('/api/admin/ads/:id/:action', authenticateToken, isAdmin, async (req, res) => {
  const { id, action } = req.params;

  try {
    const ad = await db.Ad.findByPk(id);
    if (!ad) return res.status(404).json({ message: 'Ad not found' });
    if (ad.status !== 'pending') return res.status(400).json({ message: 'Ad is not pending' });

    if (action === 'approve') {
      const startDate = new Date();
      const endDate = new Date();
      endDate.setDate(startDate.getDate() + ad.duration_days);

      ad.status = 'active';
      ad.start_date = startDate;
      ad.end_date = endDate;
      await ad.save();

      await db.Post.update({ is_blocked: false }, { where: { id: ad.post_id } });

      res.json({ message: 'Ad approved' });
    } else if (action === 'reject') {
      ad.status = 'rejected';
      await ad.save();

      await addZSCoin(ad.user_id, ad.cost, 'refund', `Ad rejected for post ${ad.post_id}`);

      // Keep post blocked (private) as requested
      await db.Post.update({ is_blocked: true }, { where: { id: ad.post_id } });

      res.json({ message: 'Ad rejected and refunded' });
    } else {
      res.status(400).json({ message: 'Invalid action' });
    }
  } catch (error) {
    console.error("Ad action error:", error);
    res.status(500).json({ message: 'Error processing ad' });
  }
});

// 全ユーザー取歴含む)
app.get('/api/admin/users', authenticateToken, isAdmin, async (req, res) => {
  try {
    const users = await db.User.findAll({
      attributes: { exclude: ['password_hash'] },
      include: [{ model: db.Role, as: 'roles', attributes: ['id', 'name', 'color'] }],
      order: [['createdAt', 'DESC']]
    });

    res.status(200).json(users);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching users' });
  }
});

// 全投稿取歴含む)
app.get('/api/admin/posts', authenticateToken, isAdmin, async (req, res) => {
  try {
    const posts = await db.Post.findAll({
      include: [{ model: db.User, as: 'user', attributes: ['username'] }],
      order: [['createdAt', 'DESC']]
    });
    res.status(200).json(posts);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching posts' });
  }
});

// 投稿削除 (管?E??E
app.delete('/api/admin/posts/:id', authenticateToken, isAdmin, async (req, res) => {
  try {
    const post = await db.Post.findByPk(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post not found' });

    // ファイルも削除すべきだが、ここでは簡易化のためDBのみ
    await post.destroy();
    await emitDeletePost(post.id);
    res.status(200).json({ message: 'Post deleted by admin' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting post' });
  }
});

// ユーザー削除 (管?E??E
app.delete('/api/admin/users/:id', authenticateToken, isAdmin, async (req, res) => {
  try {
    const user = await db.User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });
    if (user.role === 'admin') return res.status(400).json({ message: 'Cannot delete admin' });

    await user.destroy();
    res.status(200).json({ message: 'User deleted by admin' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting user' });
  }
});

// --- AI Lab API ---
const AI_LAB_DATA_PATH = path.join(__dirname, 'data', 'ai_lab_data.json');

// Helper to load data
function loadAILabData() {
  try {
    const data = fs.readFileSync(AI_LAB_DATA_PATH, 'utf8');
    return JSON.parse(data);
  } catch (err) {
    console.error("Error loading AI Lab data:", err);
    return [];
  }
}

// Helper to save data
function saveAILabData(data) {
  try {
    fs.writeFileSync(AI_LAB_DATA_PATH, JSON.stringify(data, null, 4), 'utf8');
    return true;
  } catch (err) {
    console.error("Error saving AI Lab data:", err);
    return false;
  }
}

app.post('/api/ai/chat', authenticateToken, (req, res) => {
  const { message } = req.body;

  if (!message || typeof message !== 'string') {
    return res.status(400).json({ answer: "Please say something." });
  }

  // Reload data on every request to reflect admin changes immediately
  const currentData = loadAILabData();

  const results = currentData.map(entry => {
    return {
      entry,
      score: calculateSimilarity(message, entry)
    };
  });

  // Sort by score descending
  results.sort((a, b) => b.score - a.score);

  const bestMatch = results[0];
  const threshold = 20; // Minimum score to be considered a match

  if (bestMatch && bestMatch.score >= threshold) {
    res.json({ answer: bestMatch.entry.content, score: bestMatch.score });
  } else {
    // Fallback
    res.json({
      answer: "すいません。それについてはまだ分かりません。別のキーワードや表現を使って再度お試しください。",
      score: bestMatch ? bestMatch.score : 0
    });
  }
});

// --- AI Lab Admin API ---

// Get all entries
app.get('/api/admin/ai-lab', authenticateToken, isAdmin, (req, res) => {
  const data = loadAILabData();
  res.json(data);
});

// Add new entry
app.post('/api/admin/ai-lab', authenticateToken, isAdmin, (req, res) => {
  const { keywords, content } = req.body;
  if (!keywords || !Array.isArray(keywords) || !content) {
    return res.status(400).json({ message: 'Invalid data format' });
  }

  const data = loadAILabData();
  data.push({ keywords, content });

  if (saveAILabData(data)) {
    res.json({ message: 'Entry added successfully', data });
  } else {
    res.status(500).json({ message: 'Failed to save data' });
  }
});

// Update entry
app.put('/api/admin/ai-lab/:index', authenticateToken, isAdmin, (req, res) => {
  const index = parseInt(req.params.index);
  const { keywords, content } = req.body;
  const data = loadAILabData();

  if (isNaN(index) || index < 0 || index >= data.length) {
    return res.status(404).json({ message: 'Entry not found' });
  }

  if (keywords && Array.isArray(keywords)) data[index].keywords = keywords;
  if (content) data[index].content = content;

  if (saveAILabData(data)) {
    res.json({ message: 'Entry updated successfully', data });
  } else {
    res.status(500).json({ message: 'Failed to save data' });
  }
});

// Delete entry
app.delete('/api/admin/ai-lab/:index', authenticateToken, isAdmin, (req, res) => {
  const index = parseInt(req.params.index);
  const data = loadAILabData();

  if (isNaN(index) || index < 0 || index >= data.length) {
    return res.status(404).json({ message: 'Entry not found' });
  }

  data.splice(index, 1);

  if (saveAILabData(data)) {
    res.json({ message: 'Entry deleted successfully', data });
  } else {
    res.status(500).json({ message: 'Failed to save data' });
  }
});

// ユーザー詳細叁E?E??)
app.get('/api/admin/users/:id', authenticateToken, isAdmin, async (req, res) => {
  try {
    const user = await db.User.findByPk(req.params.id, {
      attributes: { exclude: ['password_hash'] }
    });
    if (!user) return res.status(404).json({ message: 'User not found' });
    res.status(200).json(user);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching user' });
  }
});

// ユーザーのタイムアウト設宁E
app.put('/api/admin/users/:id/timeout', authenticateToken, isAdmin, async (req, res) => {
  try {
    const { minutes } = req.body;
    const user = await db.User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    let timeout_until = null;
    if (minutes > 0) {
      timeout_until = new Date(Date.now() + minutes * 60000);
    }

    await user.update({ timeout_until });
    res.status(200).json({ message: 'Timeout updated', timeout_until });
  } catch (error) {
    res.status(500).json({ message: 'Error updating timeout' });
  }
});

// 投稿のブロ除
app.put('/api/admin/posts/:id/block', authenticateToken, isAdmin, async (req, res) => {
  try {
    const { is_blocked } = req.body;
    const post = await db.Post.findByPk(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post not found' });

    await post.update({ is_blocked });
    res.status(200).json({ message: `Post ${is_blocked ? 'blocked' : 'unblocked'}` });
  } catch (error) {
    res.status(500).json({ message: 'Error updating block status' });
  }
});

// 統計データ
app.get('/api/admin/stats', authenticateToken, isAdmin, async (req, res) => {
  try {
    const [userCount, postCount, commentCount] = await Promise.all([
      db.User.count(),
      db.Post.count(),
      db.Comment.count()
    ]);
    res.status(200).json({ userCount, postCount, commentCount });
  } catch (error) {
    res.status(500).json({ message: 'Error fetching stats' });
  }
});

// --- Role Admin APIs ---

// 全ロール取征E
app.get('/api/admin/roles', authenticateToken, isAdmin, async (req, res) => {
  try {
    const roles = await db.Role.findAll({ order: [['createdAt', 'DESC']] });
    res.status(200).json(roles);
  } catch (error) {
    res.status(500).json({ message: 'Error fetching roles' });
  }
});

// ロール佁EE
app.post('/api/admin/roles', authenticateToken, isAdmin, async (req, res) => {
  try {
    const { name, color } = req.body;
    if (!name) return res.status(400).json({ message: 'Name is required' });
    const role = await db.Role.create({ name, color });
    res.status(201).json(role);
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ message: 'Role name already exists' });
    }
    res.status(500).json({ message: 'Error creating role' });
  }
});

// ロール削除
app.delete('/api/admin/roles/:id', authenticateToken, isAdmin, async (req, res) => {
  try {
    const role = await db.Role.findByPk(req.params.id);
    if (!role) return res.status(404).json({ message: 'Role not found' });
    await role.destroy();
    res.status(200).json({ message: 'Role deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Error deleting role' });
  }
});

// ユーザーのロールを更新
app.put('/api/admin/users/:id/roles', authenticateToken, isAdmin, async (req, res) => {
  try {
    const { roleIds } = req.body; // Array of role IDs
    const user = await db.User.findByPk(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    await user.setRoles(roleIds); // Many-to-Many utility method
    res.status(200).json({ message: 'User roles updated' });
  } catch (error) {
    console.error('Error updating user roles:', error);
    res.status(500).json({ message: 'Error updating user roles' });
  }
});

// --- Passkey (WebAuthn) Registration APIs ---

// --- Session Management APIs ---

app.get('/api/users/me/export', authenticateToken, async (req, res) => {
  try {
    const user = await db.User.findByPk(req.user.id, {
      include: [
        { model: db.Post, as: 'posts' },
        { model: db.Comment, as: 'comments' }
      ]
    });

    const profile = await db.UserProfile.findOne({ where: { user_id: req.user.id } });
    const passkeys = await db.Authenticator.findAll({ where: { user_id: req.user.id }, attributes: ['credential_id', 'name', 'createdAt'] });

    const exportData = {
      user: {
        username: user.username,
        email: user.email,
        bio: user.bio,
        joinedAt: user.createdAt,
        social_links: user.social_links,
        display_name: profile?.display_name,
        preferences: {
          force_passwordless: profile?.force_passwordless,
          notify_comment: profile?.notify_comment,
          notify_reply: profile?.notify_reply
        }
      },
      passkeys: passkeys,
      posts: user.posts.map(p => ({
        title: p.title,
        description: p.description,
        type: p.type,
        file_path: p.file_path,
        createdAt: p.createdAt
      })),
      comments: user.comments.map(c => ({
        content: c.content,
        post_id: c.post_id,
        createdAt: c.createdAt
      }))
    };

    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename=zensky_data_${user.username}.json`);
    res.send(JSON.stringify(exportData, null, 2));
  } catch (error) {
    console.error('Export Error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.delete('/api/users/me', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.id;
    const password = (req.body?.password || '').trim();
    if (!password) {
      return res.status(400).json({ message: 'Password is required' });
    }
    const user = await db.User.findByPk(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    const matches = await bcrypt.compare(password, user.password_hash);
    if (!matches) {
      return res.status(401).json({ message: 'Invalid password' });
    }

    // 1. Mark all posts as blocked (private) instead of deleting
    // This is for legal compliance and archival purposes.
    await db.Post.update({ is_blocked: true }, { where: { user_id: userId } });

    // 2. Remove sensitive or session-related data
    await Promise.all([
      db.UserProfile.destroy({ where: { user_id: userId } }),
      db.UserSession.destroy({ where: { user_id: userId } }),
      db.Authenticator.destroy({ where: { user_id: userId } }),
      db.PushSubscription.destroy({ where: { user_id: userId } }),
      db.Notification.destroy({ where: { user_id: userId } }),
      db.Notification.destroy({ where: { actor_id: userId } }),
      db.Reaction.destroy({ where: { user_id: userId } }),
      db.UserRole.destroy({ where: { user_id: userId } }),
      db.PortfolioItem.destroy({ where: { user_id: userId } }),
      db.Constellation.destroy({ where: { user_id: userId } }) // Associated items will be deleted by CASCADE if configured, or we trust cleanup
    ]);

    // 3. Fediverse: broadcast delete actor
    if (user) {
      await recordUsernameHistory(user.username, user.id);
      const actorUrl = `${FEDERATION_ORIGIN}/api/federation/user/${user.username}`;
      broadcastDelete(user, actorUrl);
    }

    // 4. Delete user account
    await db.User.destroy({ where: { id: userId } });

    res.json({ message: 'Account deleted successfully. Posts have been archived.' });
  } catch (error) {
    console.error('Account Deletion Error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.get('/api/sessions', authenticateToken, async (req, res) => {
  try {
    // Automatically remove expired sessions (inactive for more than 7 days)
    const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    await db.UserSession.destroy({
      where: {
        user_id: req.user.id,
        last_active: { [db.Sequelize.Op.lt]: sevenDaysAgo }
      }
    });

    const sessions = await db.UserSession.findAll({
      where: { user_id: req.user.id },
      order: [['last_active', 'DESC']]
    });

    // Add 'is_current' flag
    const result = sessions.map(s => ({
      ...s.toJSON(),
      is_current: s.id === req.sessionId
    }));

    res.json(result);
  } catch (error) {
    console.error('Error listing sessions:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.delete('/api/sessions/:id', authenticateToken, async (req, res) => {
  try {
    const session = await db.UserSession.findOne({
      where: { id: req.params.id, user_id: req.user.id }
    });

    if (!session) return res.status(404).json({ message: 'Session not found' });

    await session.destroy();
    res.json({ message: 'Session revoked' });
  } catch (error) {
    console.error('Error revoking session:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.delete('/api/sessions', authenticateToken, async (req, res) => {
  try {
    // Revoke all sessions for this user EXCEPT the current one
    await db.UserSession.destroy({
      where: {
        user_id: req.user.id,
        id: { [db.Sequelize.Op.ne]: req.sessionId }
      }
    });
    res.json({ message: 'Other sessions revoked' });
  } catch (error) {
    console.error('Error revoking other sessions:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// --- Web Push Subscription APIs ---

app.get('/api/push/public-key', (req, res) => {
  res.json({ publicKey: process.env.VAPID_PUBLIC_KEY });
});

app.post('/api/push/subscribe', authenticateToken, async (req, res) => {
  try {
    const { subscription } = req.body;

    // Save or update subscription
    await db.PushSubscription.upsert({
      user_id: req.user.id,
      endpoint: subscription.endpoint,
      p256dh: subscription.keys.p256dh,
      auth: subscription.keys.auth
    });

    res.status(201).json({ message: 'Subscribed successfully' });
  } catch (error) {
    console.error('Error subscribing to push:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.post('/api/push/unsubscribe', authenticateToken, async (req, res) => {
  try {
    const { endpoint } = req.body;
    await db.PushSubscription.destroy({
      where: { user_id: req.user.id, endpoint }
    });
    res.json({ message: 'Unsubscribed successfully' });
  } catch (error) {
    console.error('Error unsubscribing from push:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.post('/api/push/test', authenticateToken, async (req, res) => {
  try {
    await sendPushNotification(req.user.id, {
      title: 'Rumi Space Test',
      body: 'This is a test notification. It seems your setup is working!',
      url: '/notifications'
    });
    res.json({ message: 'Test notification sent' });
  } catch (error) {
    console.error('Error sending test push:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.get('/api/passkey/list', authenticateToken, async (req, res) => {
  try {
    const authenticators = await db.Authenticator.findAll({
      where: { user_id: req.user.id },
      attributes: ['credential_id', 'credential_device_type', 'name', 'createdAt']
    });
    res.json(authenticators);
  } catch (error) {
    console.error('Error listing passkeys:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// --- User Profile Assets APIs (Icon/Banner) ---

// --- User Profile Assets APIs (Icon/Banner) ---

app.post('/api/users/me/icon', authenticateToken, upload.single('icon'), async (req, res) => {
  console.log('[Icon Upload] Request received');
  if (!req.file) {
    console.error('[Icon Upload] No file in request');
    return res.status(400).json({ message: 'No image uploaded' });
  }

  try {
    const filename = `icon-${req.user.id}-${Date.now()}.webp`;
    const outputPath = path.join(uploadsDir, filename);
    const relativePath = `/uploads/${filename}`;

    console.log('[Icon Upload] Processing image with sharp:', req.file.path);
    await sharp(req.file.path)
      .resize(400, 400, { fit: 'cover' })
      .webp({ quality: 85 })
      .toFile(outputPath);

    // Windowsではsharpがファイルを掴んでに失敗することがあるため、安�Eに削除を試みめE
    try {
      if (fs.existsSync(req.file.path)) await fs.promises.unlink(req.file.path);
    } catch (unlinkError) {
      console.warn('[Icon Upload] Could not delete temp file (might be locked on Windows):', req.file.path);
    }

    console.log('[Icon Upload] Image processed, updating database');
    const [profile] = await db.UserProfile.findOrCreate({ where: { user_id: req.user.id } });

    if (profile.icon_path) {
      const oldPath = path.join(__dirname, profile.icon_path);
      if (fs.existsSync(oldPath)) {
        try { fs.unlinkSync(oldPath); } catch (e) { console.warn('[Icon Upload] Could not delete old icon:', oldPath); }
      }
    }

    profile.icon_path = relativePath;
    await profile.save();

    console.log('[Icon Upload] Success:', relativePath);
    res.json({ icon_path: relativePath });
  } catch (error) {
    console.error('Error uploading icon:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// 日次バッチE��E琁E�E��E�アカウント合戦�E�E�E�E
// 午前3:00に上納��E�徴叁E
cron.schedule('0 3 * * *', async () => {
  console.log('[Game Cron] Running daily tax collection...');
  try {
    const territories = await db.gameDb.Territory.findAll();
    const taxAmount = 1; // FINAL_PLAN_ACCOUNT_BATTLE_V2.mdより

    for (const territory of territories) {
      const { lord_id, vassal_id } = territory;

      // 属国のZSCoin残高を取征E
      const vassalCoin = await db.ZSCoin.findOne({ where: { user_id: vassal_id } });

      if (vassalCoin && vassalCoin.balance >= taxAmount) {
        // 属国からZSCoinを減箁E
        await vassalCoin.decrement('balance', { by: taxAmount });
        // 宗主国にZSCoinを加箁E
        await db.addZSCoin(lord_id, taxAmount, 'game:tax', `Tax from vassal ${vassal_id}`);
        console.log(`[Game Cron] User ${vassal_id} paid ${taxAmount} ZSCoin tax to ${lord_id}.`);
      } else {
        console.log(`[Game Cron] User ${vassal_id} has insufficient ZSCoin for tax. Skipping tax collection.`);
      }
    }
    console.log('[Game Cron] Daily tax collection finished.');
  } catch (error) {
    console.error('[Game Cron] Error during daily tax collection:', error);
  }
}, {
  timezone: "Asia/Tokyo"
});

// 午前3:05に維持費徴収と不払ぁE�E�E琁E
cron.schedule('5 3 * * *', async () => {
  console.log('[Game Cron] Running daily upkeep collection and default processing...');
  try {
    // 全ての宗主国を取得し、それぞれ�E属国数をカウンチE
    const lordsWithVassals = await db.gameDb.Territory.findAll({
      attributes: [
        'lord_id',
        [db.gameDb.Sequelize.fn('COUNT', db.gameDb.Sequelize.col('vassal_id')), 'vassalCount']
      ],
      group: ['lord_id']
    });

    const upkeepCostPerVassal = 1; // FINAL_PLAN_ACCOUNT_BATTLE_V2.mdより

    for (const lordEntry of lordsWithVassals) {
      const lordId = lordEntry.lord_id;
      const vassalCount = lordEntry.dataValues.vassalCount;
      const totalUpkeepCost = vassalCount * upkeepCostPerVassal;

      const lordCoin = await db.ZSCoin.findOne({ where: { user_id: lordId } });

      if (lordCoin && lordCoin.balance >= totalUpkeepCost) {
        // 維持費を徴叁E
        await lordCoin.decrement('balance', { by: totalUpkeepCost });
        await db.ZSCoinTransaction.create({
          sender_id: lordId,
          receiver_id: null,
          amount: totalUpkeepCost,
          type: 'game:upkeep',
          description: `Daily upkeep for ${vassalCount} vassals`
        });
        console.log(`[Game Cron] Lord ${lordId} paid ${totalUpkeepCost} ZSCoin for upkeep.`);
      } else {
        console.log(`[Game Cron] Lord ${lordId} has insufficient ZSCoin for upkeep. Processing forced release.`);
        // 維持費を払えなぁE�E��E�合、最も古ぁE�E��E�国めEつ強制解放
        const oldestVassalTerritory = await db.gameDb.Territory.findOne({
          where: { lord_id: lordId },
          order: [['acquired_at', 'ASC']]
        });

        if (oldestVassalTerritory) {
          const releasedVassalId = oldestVassalTerritory.vassal_id;
          await oldestVassalTerritory.destroy();
          console.log(`[Game Cron] Lord ${lordId} failed to pay upkeep. Vassal ${releasedVassalId} was forcibly released.`);
          // TODO: 解放された属国ユーザーへの通知
        }
      }
    }
    console.log('[Game Cron] Daily upkeep collection and default processing finished.');
  } catch (error) {
    console.error('[Game Cron] Error during daily upkeep processing:', error);
  }
}, {
  timezone: "Asia/Tokyo"
});


module.exports = db;

app.post('/api/users/me/banner', authenticateToken, upload.single('banner'), async (req, res) => {
  console.log('[Banner Upload] Request received');
  if (!req.file) return res.status(400).json({ message: 'No image uploaded' });

  try {
    const filename = `banner-${req.user.id}-${Date.now()}.webp`;
    const outputPath = path.join(uploadsDir, filename);
    const relativePath = `/uploads/${filename}`;

    console.log('[Banner Upload] Processing image with sharp:', req.file.path);
    await sharp(req.file.path)
      .resize(1500, 500, { fit: 'cover' })
      .webp({ quality: 80 })
      .toFile(outputPath);

    try {
      if (fs.existsSync(req.file.path)) await fs.promises.unlink(req.file.path);
    } catch (unlinkError) {
      console.warn('[Banner Upload] Could not delete temp file (might be locked on Windows):', req.file.path);
    }

    const [profile] = await db.UserProfile.findOrCreate({ where: { user_id: req.user.id } });

    if (profile.banner_path) {
      const oldPath = path.join(__dirname, profile.banner_path);
      if (fs.existsSync(oldPath)) {
        try { fs.unlinkSync(oldPath); } catch (e) { console.warn('[Banner Upload] Could not delete old banner:', oldPath); }
      }
    }

    profile.banner_path = relativePath;
    await profile.save();

    console.log('[Banner Upload] Success:', relativePath);
    res.json({ banner_path: relativePath });
  } catch (error) {
    console.error('[Banner Upload] Error:', error);
    res.status(500).json({ message: 'Internal server error', details: error.message });
  }
});

// --- Portfolio APIs ---

// --- Cloud Storage APIs ---

app.get('/api/cloud/usage', authenticateToken, async (req, res) => {
  try {
    const files = await db.CloudFile.findAll({
      where: { user_id: req.user.id },
      attributes: ['file_size']
    });

    const totalSize = files.reduce((acc, file) => acc + file.file_size, 0);
    const count = files.length;

    res.json({ total_usage: totalSize, file_count: count });
  } catch (error) {
    console.error('Cloud Usage Error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.get('/api/cloud/files', authenticateToken, async (req, res) => {
  try {
    const files = await db.CloudFile.findAll({
      where: { user_id: req.user.id },
      order: [['createdAt', 'DESC']]
    });
    res.json(files);
  } catch (error) {
    console.error('Cloud Files Error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.post('/api/cloud/upload', authenticateToken, upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const relativePath = `/uploads/${req.file.filename}`;

    const cloudFile = await db.CloudFile.create({
      user_id: req.user.id,
      filename: req.file.filename,
      original_name: req.body.original_name || req.file.originalname,
      file_path: relativePath,
      file_size: req.file.size,
      mime_type: req.file.mimetype
    });

    res.status(201).json(cloudFile);
  } catch (error) {
    console.error('Cloud Upload Error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.delete('/api/cloud/files/:id', authenticateToken, async (req, res) => {
  try {
    const file = await db.CloudFile.findOne({
      where: { id: req.params.id, user_id: req.user.id }
    });

    if (!file) {
      return res.status(404).json({ message: 'File not found' });
    }

    const fullPath = path.join(__dirname, file.file_path);
    if (fs.existsSync(fullPath)) {
      try {
        fs.unlinkSync(fullPath);
      } catch (e) {
        console.warn('Failed to delete physical file:', e);
      }
    }

    await file.destroy();
    res.json({ message: 'File deleted' });
  } catch (error) {
    console.error('Cloud Delete Error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// --- Federation (ActivityPub) APIs ---

// Helper to get or create RSA keypair for a user
async function getOrCreateKeys(userId) {
  let keyRecord = await db.FederationKey.findOne({ where: { user_id: userId } });
  if (!keyRecord) {
    const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
      modulusLength: 2048,
      publicKeyEncoding: { type: 'spki', format: 'pem' },
      privateKeyEncoding: { type: 'pkcs1', format: 'pem' },
    });
    keyRecord = await db.FederationKey.create({
      user_id: userId,
      public_key: publicKey,
      private_key: privateKey
    });
  }
  return keyRecord;
}

// HTTP Signature Helper
// HTTP Signature Helper
async function signAndPost(targetUrl, actorUrl, privateKey, body) {
  const url = new URL(targetUrl);
  // bodyがオブジェクト�E場合、文字�E化し、そぁE�E��E�なぁE�E��E�合�Eそ�Eまま使ぁE
  const bodyString = typeof body === 'string' ? body : JSON.stringify(body);
  const digest = crypto.createHash('sha256').update(bodyString).digest('base64');
  const date = new Date().toUTCString();
  const host = url.host;

  const signedString = `(request-target): post ${url.pathname}${url.search}\nhost: ${host}\ndate: ${date}\ndigest: SHA-256=${digest}`;
  const signer = crypto.createSign('sha256');
  signer.update(signedString);
  const signature = signer.sign(privateKey, 'base64');

  const header = `keyId="${actorUrl}#main-key",algorithm="rsa-sha256",headers="(request-target) host date digest",signature="${signature}"`;

  console.log(`[Federation] Delivering ${body.type || 'Activity'} to ${targetUrl}`);

  try {
    const response = await axios.post(targetUrl, bodyString, {
      headers: {
        'Host': host,
        'Date': date,
        'X-Date': date,
        'Digest': `SHA-256=${digest}`,
        'Signature': header,
        'Content-Type': 'application/activity+json',
        'Accept': 'application/activity+json, application/ld+json; profile="https://www.w3.org/ns/activitystreams"',
        'User-Agent': `Space/${RP_ID}`
      }
    });
    console.log(`[Federation] Delivery success to ${targetUrl}: ${response.status}`);
    return response.data;
  } catch (err) {
    console.error(`[Federation] Delivery failed to ${targetUrl}:`, err.response?.status, err.response?.data || err.message);
    throw err;
  }
}

// Deliver an activity to all followers of a user
async function deliverToFollowers(user, activity) {
  try {
    const followers = await db.Follower.findAll({ where: { user_id: user.id } });
    const keys = await getOrCreateKeys(user.id);
    const actorUrl = `${FEDERATION_ORIGIN}/api/federation/user/${user.username}`;

    // インボックスの重褁E�E��E�排除�E�E�E�Ehared Inbox対応！E
    const targetInboxes = [...new Set(followers.map(f => f.follower_inbox_url).filter(Boolean))];
    console.log(`[Federation] Delivering activity to ${targetInboxes.length} unique inboxes for ${user.username}`);

    const deliveries = targetInboxes.map(inbox => {
      return signAndPost(inbox, actorUrl, keys.private_key, activity).catch(err => {
        // Error already logged in signAndPost
      });
    });

    await Promise.all(deliveries);
  } catch (err) {
    console.error('[Federation] Error in deliverToFollowers:', err);
  }
}

async function broadcastDelete(user, objectId) {
  try {
    const actorUrl = `${FEDERATION_ORIGIN}/api/federation/user/${user.username}`;
    const activity = {
      '@context': 'https://www.w3.org/ns/activitystreams',
      id: `${actorUrl}#delete-${crypto.randomUUID()}`,
      type: 'Delete',
      actor: actorUrl,
      object: objectId,
      to: ['https://www.w3.org/ns/activitystreams#Public']
    };
    await deliverToFollowers(user, activity);
  } catch (err) {
    console.error('[Federation] Error broadcasting delete:', err);
  }
}





async function broadcastPost(user, post) {
  try {
    const actorUrl = `${FEDERATION_ORIGIN}/api/federation/user/${user.username}`;
    const postId = `${FEDERATION_ORIGIN}/posts/${post.id}`;
    const published = post.createdAt.toISOString();

    let attachment = [];
    if (post.type === 'image' && post.file_path) {
      attachment.push({
        type: 'Image',
        mediaType: 'image/webp',
        url: `${FEDERATION_ORIGIN}/api${post.file_path}`
      });
    } else if (post.type === 'music' && post.file_path) {
      attachment.push({
        type: 'Audio',
        mediaType: 'audio/mpeg',
        url: `${FEDERATION_ORIGIN}/api${post.file_path}`
      });
    }

    const note = {
      id: `${postId}`,
      type: 'Note',
      published: published,
      attributedTo: actorUrl,
      content: `<p>${post.title || ''}</p><p>${post.description || ''}</p>`,
      url: `${FEDERATION_ORIGIN}/posts/${post.id}`,
      to: ['https://www.w3.org/ns/activitystreams#Public'],
      cc: [`${actorUrl}/followers`],
      attachment: attachment
    };

    const createActivity = {
      '@context': 'https://www.w3.org/ns/activitystreams',
      id: `${postId}/activity#create`,
      type: 'Create',
      actor: actorUrl,
      published: published,
      to: ['https://www.w3.org/ns/activitystreams#Public'],
      cc: [`${actorUrl}/followers`],
      object: note
    };

    await deliverToFollowers(user, createActivity);
  } catch (err) {
    console.error('[Federation] Broadcast failed:', err);
  }
}

async function emitNewPost(postId) {
  try {
    const payload = await buildPostPayload(postId);
    if (!payload || payload.is_blocked) return;
    io.emit('new-post', payload);
  } catch (err) {
    console.error('[Socket] Failed to emit new post:', err);
  }
}

async function emitDeletePost(postId) {
  try {
    io.emit('delete-post', { id: postId });
  } catch (err) {
    console.error('[Socket] Failed to emit delete post:', err);
  }
}
// WebFinger Discovery
app.get('/.well-known/webfinger', async (req, res) => {
  const resource = req.query.resource;
  if (!resource || !resource.startsWith('acct:')) {
    return res.status(400).json({ error: 'Invalid resource' });
  }

  const [username, domain] = resource.replace('acct:', '').split('@');
  // domainのチェチE�E��E�を柔軟にするか、ログで確誁E
  if (!FEDERATION_ALLOWED_DOMAINS.has(domain)) {
    console.warn(`[WebFinger] Domain mismatch: expected ${Array.from(FEDERATION_ALLOWED_DOMAINS).join(' / ')}, got ${domain}`);
    // return res.status(404).json({ error: 'Domain mismatch' });
  }

  try {
    const user = await db.User.findOne({ where: { username } });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const actorUrl = `${FEDERATION_ORIGIN}/api/federation/user/${username}`;

    res.setHeader('Content-Type', 'application/jrd+json');
    res.json({
      subject: `acct:${username}@${FEDERATION_DOMAIN}`,
      links: [
        {
          rel: 'self',
          type: 'application/activity+json',
          href: actorUrl
        },
        {
          rel: 'http://webfinger.net/rel/profile-page',
          type: 'text/html',
          href: `${FEDERATION_ORIGIN}/users/${user.id}`
        }
      ]
    });
  } catch (err) {
    console.error('[WebFinger] Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ActivityPub Outbox
app.get('/api/federation/user/:username/outbox', async (req, res) => {
  try {
    const { username } = req.params;
    const user = await db.User.findOne({ where: { username } });
    if (!user) return res.status(404).json({ error: 'User not found' });

    const posts = await db.Post.findAll({
      where: { user_id: user.id, is_blocked: false },
      order: [['createdAt', 'DESC']],
      limit: 20
    });

    const actorUrl = `${FEDERATION_ORIGIN}/api/federation/user/${username}`;

    const activities = posts.map(post => {
      const postId = `${FEDERATION_ORIGIN}/posts/${post.id}`;
      const published = post.createdAt.toISOString();

      let attachment = [];
      if (post.type === 'image' && post.file_path) {
        attachment.push({
          type: 'Image',
          mediaType: 'image/webp',
          url: `${FEDERATION_ORIGIN}/api${post.file_path}`
        });
      } else if (post.type === 'music' && post.file_path) {
        attachment.push({
          type: 'Audio',
          mediaType: 'audio/mpeg',
          url: `${FEDERATION_ORIGIN}/api${post.file_path}`
        });
      }

      const note = {
        id: `${postId}/activity`,
        type: 'Note',
        published: published,
        attributedTo: actorUrl,
        content: `<p>${post.title || ''}</p><p>${post.description || ''}</p>`,
        to: ['https://www.w3.org/ns/activitystreams#Public'],
        cc: [`${actorUrl}/followers`],
        attachment: attachment
      };

      return {
        id: `${postId}/create`,
        type: 'Create',
        actor: actorUrl,
        published: published,
        to: ['https://www.w3.org/ns/activitystreams#Public'],
        cc: [`${actorUrl}/followers`],
        object: note
      };
    });

    res.setHeader('Content-Type', 'application/activity+json');
    res.json({
      '@context': 'https://www.w3.org/ns/activitystreams',
      id: `${actorUrl}/outbox`,
      type: 'OrderedCollection',
      totalItems: activities.length,
      orderedItems: activities
    });
  } catch (err) {
    console.error('Outbox error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// ActivityPub Actor Object
app.get('/api/federation/user/:username', async (req, res) => {
  console.log(`[Federation] Actor fetch: ${req.params.username} from ${req.headers['user-agent'] || 'Unknown'}`);
  try {
    const { username } = req.params;
    const user = await db.User.findOne({ where: { username } });
    if (!user) return res.status(404).json({ error: 'User not found' });

    await attachProfileInfo(user);

    // attachProfileInfoで付与された値を名等を取征E
    const displayName = user.dataValues?.display_name || user.display_name || username;
    const iconPath = user.dataValues?.icon_path || user.icon_path;
    const bannerPath = user.dataValues?.banner_path || user.banner_path;
    const bio = user.dataValues?.bio || user.bio || '';

    const keys = await getOrCreateKeys(user.id);
    let publicKeyPem = keys.public_key;

    // PKCS#1 (RSA PUBLIC KEY) めESPKI (PUBLIC KEY) に変換して互換性を高めめE
    if (publicKeyPem.includes('BEGIN RSA PUBLIC KEY')) {
      try {
        const pubKey = crypto.createPublicKey(publicKeyPem);
        publicKeyPem = pubKey.export({ type: 'spki', format: 'pem' });
      } catch (e) {
        console.warn('[Federation] Failed to convert public key to spki:', e.message);
      }
    }

    const actorUrl = `${FEDERATION_ORIGIN}/api/federation/user/${username}`;

    const iconUrl = iconPath ? `${FEDERATION_ORIGIN}/api${iconPath}` : `${FEDERATION_ORIGIN}/vite.svg`;
    const bannerUrl = bannerPath ? `${FEDERATION_ORIGIN}/api${bannerPath}` : null;

    // Acceptヘッダーに応じてContent-Typeを調整
    const contentType = req.headers.accept?.includes('application/ld+json')
      ? 'application/ld+json; profile="https://www.w3.org/ns/activitystreams"'
      : 'application/activity+json';

    res.setHeader('Content-Type', contentType);
    res.json({
      '@context': [
        'https://www.w3.org/ns/activitystreams',
        'https://w3id.org/security/v1',
        {
          "manuallyApprovesFollowers": "as:manuallyApprovesFollowers",
          "toot": "http://joinmastodon.org/ns#",
          "discoverable": "toot:discoverable",
          "featured": { "@id": "toot:featured", "@type": "@id" }
        }
      ],
      id: actorUrl,
      type: 'Person',
      preferredUsername: username,
      name: displayName,
      summary: bio,
      url: `${ORIGIN}/users/${user.id}`,
      inbox: `${actorUrl}/inbox`,
      outbox: `${actorUrl}/outbox`,
      publicKey: {
        id: `${actorUrl}#main-key`,
        owner: actorUrl,
        publicKeyPem: publicKeyPem
      },
      icon: {
        type: 'Image',
        mediaType: 'image/webp',
        url: iconUrl
      },
      image: bannerUrl ? {
        type: 'Image',
        mediaType: 'image/webp',
        url: bannerUrl
      } : undefined,
      endpoints: {
        sharedInbox: `${FEDERATION_ORIGIN}/api/federation/inbox`
      },
      manuallyApprovesFollowers: false,
      discoverable: true
    });
  } catch (err) {
    console.error('Federation Actor Error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
});

// 簡易的なアクチE�E��E�ビティキャチE�E��E�ュ�E�E�E�Eisskey等�EID検証用�E�E�E�E
const activityCache = new Map();

async function sendRelayFollow(account) {
  if (!account?.actorUrl) return;
  try {
    const actorHost = new URL(account.actorUrl).hostname;
    if (FEDERATION_ALLOWED_DOMAINS.has(actorHost)) {
      return;
    }
  } catch (e) {
    // ignore URL parse errors
  }
  const relayUser = await ensureFederationRelayUser();
  const keys = await getOrCreateKeys(relayUser.id);
  const actorUrl = `${FEDERATION_ORIGIN}/api/federation/user/${relayUser.username}`;
  const inboxTargets = [];
  if (account.inboxUrl) {
    inboxTargets.push(account.inboxUrl);
  } else if (account.sharedInboxUrl) {
    inboxTargets.push(account.sharedInboxUrl);
  }
  if (inboxTargets.length === 0) return;

  const activityUuid = crypto.randomUUID();
  const followActivity = {
    '@context': 'https://www.w3.org/ns/activitystreams',
    id: `${actorUrl}/activities/${activityUuid}`,
    type: 'Follow',
    actor: actorUrl,
    object: account.actorUrl,
    to: [account.actorUrl],
    cc: ['https://www.w3.org/ns/activitystreams#Public']
  };
  activityCache.set(activityUuid, followActivity);
  setTimeout(() => activityCache.delete(activityUuid), 3600000);

  await Promise.all(inboxTargets.map(target => (
    signAndPost(target, actorUrl, keys.private_key, followActivity).catch(err => {
      console.error('[Federation] Relay follow failed:', err.response?.status || err.message);
    })
  )));
}


// ActivityPub Activity Object Route
app.get('/api/federation/user/:username/activities/:uuid', (req, res) => {
  const { uuid } = req.params;
  const activity = activityCache.get(uuid);

  if (activity) {
    res.setHeader('Content-Type', 'application/activity+json');
    return res.json(activity);
  }
  res.status(404).json({ error: 'Activity not found' });
});

// ActivityPub Shared Inbox
app.get('/api/federation/inbox', (req, res) => {
  res.status(200).json({ ok: true, message: 'Shared inbox accepts POST' });
});

app.post('/api/federation/inbox', async (req, res) => {
  const activity = req.body;
  console.log(`[Federation] Received ${activity?.type} at Shared Inbox`);

  if (activity?.type === 'Create') {
    try {
      const result = await storeFederationInboxPost(activity);
      if (result?.post && result.isNew) {
        io.emit('federation-new-post', result.post);
      }
    } catch (err) {
      console.warn('[Federation] Inbox store failed:', err.message);
    }
  }

  if (activity?.type === 'Delete') {
    try {
      const deletedId = await storeFederationTombstone(activity);
      if (deletedId) {
        io.emit('federation-delete-post', { id: deletedId });
      }
    } catch (err) {
      console.warn('[Federation] Inbox delete failed:', err.message);
    }
  }


  // 共有インボックスでは、宛�E(to, cc)を見て処琁E�E��E�振り�Eける忁E�E��E�がありますが、E
  // 現状はログ出力と202返却のみ行います、E
  // フォローなどはユーザー個別のインボックスに送られるのが一般皁E�E��E�す、E
  res.status(202).send();
});

// ActivityPub Inbox (Universal for now or per user)
app.get('/api/federation/user/:username/inbox', (req, res) => {
  res.status(200).json({ ok: true, message: 'User inbox accepts POST' });
});

app.post('/api/federation/user/:username/inbox', async (req, res) => {
  const { username } = req.params;
  const activity = req.body;

  try {
    const user = await db.User.findOne({ where: { username } });
    if (!user) return res.status(404).json({ error: 'User not found' });

    if (!activity || !activity.type) {
      console.warn(`[Federation] Received malformed activity for ${username}:`, activity);
      return res.status(400).json({ error: 'Invalid activity' });
    }

    console.log(`[Federation] Received ${activity.type} for ${username}`);

    if (activity.type === 'Create') {
      try {
        const result = await storeFederationInboxPost(activity);
        if (result?.post && result.isNew) {
          io.emit('federation-new-post', result.post);
        }
      } catch (err) {
        console.warn('[Federation] Inbox store failed:', err.message);
      }
      return res.status(202).send();
    }

    if (activity.type === 'Delete') {
      try {
        const deletedId = await storeFederationTombstone(activity);
        if (deletedId) {
          io.emit('federation-delete-post', { id: deletedId });
        }
      } catch (err) {
        console.warn('[Federation] Inbox delete failed:', err.message);
      }
      return res.status(202).send();
    }


    if (activity.type === 'Follow') {
      const followerActorUrl = activity.actor;
      console.log(`[Federation] Handling Follow request from ${followerActorUrl}`);

      // Fetch follower actor to get their inboxes
      let followerInbox;
      let sharedInbox;
      try {
        const actorRes = await axios.get(followerActorUrl, {
          headers: {
            'Accept': 'application/activity+json, application/ld+json; profile="https://www.w3.org/ns/activitystreams"',
            'User-Agent': `Space/${RP_ID}`
          }
        });
        followerInbox = actorRes.data.inbox;
        sharedInbox = actorRes.data.endpoints?.sharedInbox || followerInbox;
        console.log(`[Federation] Inboxes for ${followerActorUrl}: individual=${followerInbox}, shared=${sharedInbox}`);
      } catch (e) {
        console.warn(`[Federation] Could not fetch actor profile for ${followerActorUrl}: ${e.message}`);
      }

      // Save follower (Prefer sharedInbox for broadcasts, but keep followerInbox for specific responses if needed)
      // For now, we'll store sharedInbox in follower_inbox_url for deliverToFollowers
      const [follower, created] = await db.Follower.findOrCreate({
        where: { user_id: user.id, follower_actor_url: followerActorUrl },
        defaults: { follower_inbox_url: sharedInbox || followerInbox }
      });

      if (!created && (sharedInbox || followerInbox)) {
        follower.follower_inbox_url = sharedInbox || followerInbox;
        await follower.save();
      }

      // Send Accept to the INDIVIDUAL inbox
      const keys = await getOrCreateKeys(user.id);
      const actorUrl = `${FEDERATION_ORIGIN}/api/federation/user/${username}`;
      const activityUuid = crypto.randomUUID();
      const acceptActivityId = `${actorUrl}/activities/${activityUuid}`;

      const acceptActivity = {
        '@context': 'https://www.w3.org/ns/activitystreams',
        id: acceptActivityId,
        type: 'Accept',
        actor: actorUrl,
        to: [followerActorUrl],
        object: activity
      };

      // キャ保存（検証用?E?E      activityCache.set(activityUuid, acceptActivity);
      // 1時間後に削除
      setTimeout(() => activityCache.delete(activityUuid), 3600000);

      const targetInbox = followerInbox || sharedInbox;
      if (targetInbox) {
        await signAndPost(targetInbox, actorUrl, keys.private_key, acceptActivity).catch(e => {
          console.error('[Federation] Failed to send Accept activity:', e.message);
        });
      }

      return res.status(202).send();
    }

    if (activity.type === 'Undo' && activity.object?.type === 'Follow') {
      const followerActorUrl = activity.actor;
      await db.Follower.destroy({
        where: { user_id: user.id, follower_actor_url: followerActorUrl }
      });
      return res.status(202).send();
    }

    res.status(202).send(); // Acknowledge other activities
  } catch (err) {
    console.error('[Federation] Inbox error:', err);
    res.status(500).send();
  }
});

app.get('/api/portfolio/:username', async (req, res) => {
  try {
    const { username } = req.params;
    const user = await db.User.findOne({ where: { username: username } });

    if (!user) return res.status(404).json({ message: 'User not found' });

    const settings = await db.PortfolioSettings.findOne({ where: { user_id: user.id } });
    const items = await db.PortfolioItem.findAll({
      where: { user_id: user.id },
      order: [['order_index', 'ASC'], ['createdAt', 'DESC']]
    });

    const postIds = items.map(i => i.post_id);
    const posts = await db.Post.findAll({
      where: { id: postIds },
      include: [{ model: db.User, as: 'user', attributes: ['id', 'username'] }]
    });
    await attachProfileInfo(posts);

    const enrichedItems = items.map(item => {
      const itemJson = item.toJSON();
      const post = posts.find(p => p.id === item.post_id);
      if (post) {
        const postJson = post.toJSON();
        if (post.user && post.user.dataValues) {
          postJson.user = {
            ...post.user.toJSON(),
            display_name: post.user.dataValues.display_name,
            icon_path: post.user.dataValues.icon_path
          };
        }
        itemJson.post = postJson;
      }
      return itemJson;
    }).filter(i => i.post); // Filter out deleted posts

    res.json({ settings, items: enrichedItems });
  } catch (error) {
    console.error('Portfolio Fetch Error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.put('/api/portfolio/settings', authenticateToken, async (req, res) => {
  try {
    const { title, description, theme_color, bgm_post_id } = req.body;
    const [settings] = await db.PortfolioSettings.findOrCreate({
      where: { user_id: req.user.id }
    });

    if (title !== undefined) settings.title = title;
    if (description !== undefined) settings.description = description;
    if (theme_color !== undefined) settings.theme_color = theme_color;
    if (bgm_post_id !== undefined) settings.bgm_post_id = bgm_post_id;

    await settings.save();
    res.json(settings);
  } catch (error) {
    console.error('Portfolio Settings Update Error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.post('/api/portfolio/items', authenticateToken, async (req, res) => {
  try {
    const { post_id, category_name } = req.body;
    const post = await db.Post.findByPk(post_id);

    if (!post || post.user_id !== req.user.id) {
      return res.status(403).json({ message: 'Unauthorized or post not found' });
    }

    const [item, created] = await db.PortfolioItem.findOrCreate({
      where: { user_id: req.user.id, post_id: post_id },
      defaults: { category_name: category_name || 'General' }
    });

    res.status(created ? 201 : 200).json(item);
  } catch (error) {
    console.error('Portfolio Item Add Error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.delete('/api/portfolio/items/:postId', authenticateToken, async (req, res) => {
  try {
    await db.PortfolioItem.destroy({
      where: { user_id: req.user.id, post_id: req.params.postId }
    });
    res.json({ message: 'Item removed from portfolio' });
  } catch (error) {
    console.error('Portfolio Item Remove Error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.get('/api/portfolio/check/:postId', authenticateToken, async (req, res) => {
  try {
    const item = await db.PortfolioItem.findOne({
      where: { user_id: req.user.id, post_id: req.params.postId }
    });
    res.json({ is_in_portfolio: !!item });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error' });
  }
});

// --- Portfolio Pages (Article/Page features) ---

app.get('/api/portfolio/:username/pages', async (req, res) => {
  try {
    const { username } = req.params;
    const user = await db.User.findOne({ where: { username: username } });

    if (!user) return res.status(404).json({ message: 'User not found' });

    const pages = await db.PortfolioPage.findAll({
      where: { user_id: user.id, is_public: true },
      order: [['order_index', 'ASC'], ['createdAt', 'DESC']]
    });
    res.json(pages);
  } catch (error) {
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.post('/api/portfolio/pages', authenticateToken, async (req, res) => {
  try {
    const { title, content, template_id, is_public } = req.body;
    const page = await db.PortfolioPage.create({
      user_id: req.user.id,
      title: title || 'Untitled Page',
      content: content || '',
      template_id: template_id || 'default',
      is_public: is_public !== undefined ? is_public : true
    });
    res.status(201).json(page);
  } catch (error) {
    console.error('Portfolio Page Create Error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.get('/api/portfolio/pages/:pageId', async (req, res) => {
  try {
    const page = await db.PortfolioPage.findByPk(req.params.pageId);
    if (!page) return res.status(404).json({ message: 'Page not found' });
    res.json(page);
  } catch (error) {
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.put('/api/portfolio/pages/:pageId', authenticateToken, async (req, res) => {
  try {
    const page = await db.PortfolioPage.findByPk(req.params.pageId);
    if (!page || page.user_id !== req.user.id) {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    const { title, content, template_id, is_public, order_index } = req.body;
    if (title !== undefined) page.title = title;
    if (content !== undefined) page.content = content;
    if (template_id !== undefined) page.template_id = template_id;
    if (is_public !== undefined) page.is_public = is_public;
    if (order_index !== undefined) page.order_index = order_index;

    await page.save();
    res.json(page);
  } catch (error) {
    console.error('Portfolio Page Update Error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.delete('/api/portfolio/pages/:pageId', authenticateToken, async (req, res) => {
  try {
    const page = await db.PortfolioPage.findByPk(req.params.pageId);
    if (!page || page.user_id !== req.user.id) {
      return res.status(403).json({ message: 'Unauthorized' });
    }
    await page.destroy();
    res.json({ message: 'Page deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error' });
  }
});


// --- Constellation APIs ---

// Get user's constellations
app.get('/api/constellations/user/:username', async (req, res) => {
  try {
    const { username } = req.params;
    const user = await db.User.findOne({ where: { username } });
    if (!user) return res.status(404).json({ message: 'User not found' });

    const constellations = await db.Constellation.findAll({
      where: { user_id: user.id },
      include: [{ model: db.ConstellationItem, as: 'items' }],
      order: [['createdAt', 'DESC']]
    });

    // Enrich with item count only, maybe thumbnails later
    const result = constellations.map(c => ({
      ...c.toJSON(),
      item_count: c.items.length
    }));

    res.json(result);
  } catch (error) {
    console.error('Constellation List Error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Create constellation
app.post('/api/constellations', authenticateToken, async (req, res) => {
  try {
    const { title, description, is_public } = req.body;
    if (!title) return res.status(400).json({ message: 'Title is required' });

    const constellation = await db.Constellation.create({
      user_id: req.user.id,
      title,
      description,
      is_public: is_public !== undefined ? is_public : true
    });

    res.status(201).json(constellation);
  } catch (error) {
    console.error('Constellation Create Error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get constellation detail
app.get('/api/constellations/:id', async (req, res) => {
  try {
    const constellation = await db.Constellation.findByPk(req.params.id, {
      include: [{ model: db.ConstellationItem, as: 'items' }]
    });

    if (!constellation) return res.status(404).json({ message: 'Constellation not found' });

    // Fetch associated posts from main DB
    const postIds = constellation.items.map(i => i.post_id);
    const posts = await db.Post.findAll({
      where: { id: postIds },
      include: [{ model: db.User, as: 'user', attributes: ['id', 'username'] }] // Basic user info
    });

    // Attach profile info (for display name/icon consistency)
    await attachProfileInfo(posts);

    // Map posts back to items preserving order
    const enrichedItems = constellation.items.map(item => {
      const post = posts.find(p => p.id === item.post_id);
      if (!post) return null; // Post might be deleted

      const postJson = post.toJSON();
      // Ensure profile info is merged
      if (post.user && post.user.dataValues) {
        postJson.user = {
          ...post.user.toJSON(),
          display_name: post.user.dataValues.display_name,
          icon_path: post.user.dataValues.icon_path
        };
      }

      return {
        ...item.toJSON(),
        post: postJson
      };
    }).filter(i => i !== null)
      .sort((a, b) => a.order_index - b.order_index);

    const result = constellation.toJSON();
    result.items = enrichedItems;

    // Add owner info
    const owner = await db.User.findByPk(constellation.user_id);
    if (owner) {
      await attachProfileInfo(owner);
      result.user = {
        username: owner.username,
        display_name: owner.dataValues.display_name || owner.display_name,
        icon_path: owner.dataValues.icon_path || owner.icon_path
      };
    }

    res.json(result);
  } catch (error) {
    console.error('Constellation Detail Error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Update constellation
app.put('/api/constellations/:id', authenticateToken, async (req, res) => {
  try {
    const constellation = await db.Constellation.findByPk(req.params.id);
    if (!constellation) return res.status(404).json({ message: 'Constellation not found' });
    if (constellation.user_id !== req.user.id) return res.status(403).json({ message: 'Unauthorized' });

    const { title, description, is_public } = req.body;
    if (title !== undefined) constellation.title = title;
    if (description !== undefined) constellation.description = description;
    if (is_public !== undefined) constellation.is_public = is_public;

    await constellation.save();
    res.json(constellation);
  } catch (error) {
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Delete constellation
app.delete('/api/constellations/:id', authenticateToken, async (req, res) => {
  try {
    const constellation = await db.Constellation.findByPk(req.params.id);
    if (!constellation) return res.status(404).json({ message: 'Constellation not found' });
    if (constellation.user_id !== req.user.id) return res.status(403).json({ message: 'Unauthorized' });

    await constellation.destroy();
    res.json({ message: 'Constellation deleted' });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Add item to constellation
app.post('/api/constellations/:id/items', authenticateToken, async (req, res) => {
  try {
    const { post_id } = req.body;
    const constellation = await db.Constellation.findByPk(req.params.id);
    if (!constellation) return res.status(404).json({ message: 'Constellation not found' });
    if (constellation.user_id !== req.user.id) return res.status(403).json({ message: 'Unauthorized' });

    // Verify post ownership (Constraint 1: Own posts only)
    const post = await db.Post.findByPk(post_id);
    if (!post) return res.status(404).json({ message: 'Post not found' });
    if (post.user_id !== req.user.id) return res.status(403).json({ message: 'You can only add your own posts' });

    // Get current max order
    const maxOrder = await db.ConstellationItem.max('order_index', { where: { constellation_id: constellation.id } }) || 0;

    const [item, created] = await db.ConstellationItem.findOrCreate({
      where: { constellation_id: constellation.id, post_id: post_id },
      defaults: { order_index: maxOrder + 1 }
    });

    res.status(created ? 201 : 200).json(item);
  } catch (error) {
    console.error('Constellation Item Add Error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Remove item from constellation
app.delete('/api/constellations/:id/items/:postId', authenticateToken, async (req, res) => {
  try {
    const constellation = await db.Constellation.findByPk(req.params.id);
    if (!constellation) return res.status(404).json({ message: 'Constellation not found' });
    if (constellation.user_id !== req.user.id) return res.status(403).json({ message: 'Unauthorized' });

    await db.ConstellationItem.destroy({
      where: { constellation_id: constellation.id, post_id: req.params.postId }
    });

    res.json({ message: 'Item removed from constellation' });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error' });
  }
});


app.put('/api/passkey/:credentialId', authenticateToken, async (req, res) => {
  try {
    const { credentialId } = req.params;
    const { name } = req.body;

    const authenticator = await db.Authenticator.findOne({
      where: { credential_id: credentialId, user_id: req.user.id }
    });

    if (!authenticator) {
      return res.status(404).json({ message: 'Passkey not found' });
    }

    await authenticator.update({ name });
    res.json({ message: 'Passkey renamed successfully', name });
  } catch (error) {
    console.error('Error renaming passkey:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.delete('/api/passkey/:credentialId', authenticateToken, async (req, res) => {
  try {
    const { credentialId } = req.params;
    const authenticator = await db.Authenticator.findOne({
      where: { credential_id: credentialId, user_id: req.user.id }
    });

    if (!authenticator) {
      return res.status(404).json({ message: 'Passkey not found' });
    }

    await authenticator.destroy();
    res.json({ message: 'Passkey deleted successfully' });
  } catch (error) {
    console.error('Error deleting passkey:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.post('/api/passkey/register-options', authenticateToken, async (req, res) => {
  try {
    const user = await db.User.findByPk(req.user.id);
    const userAuthenticators = await db.Authenticator.findAll({ where: { user_id: user.id } });

    const options = await generateRegistrationOptions({
      rpName: RP_NAME,
      rpID: RP_ID,
      userID: new TextEncoder().encode(user.id.toString()),
      userName: user.username,
      // Don't prompt users for additional information about themselves
      userDisplayName: user.display_name || user.username,
      attestationType: 'none',
      // Prevent users from re-registering existing authenticators
      excludeCredentials: userAuthenticators.map(auth => ({
        id: auth.credential_id,
        type: 'public-key',
        transports: auth.transports ? auth.transports.split(',') : [],
      })),
      authenticatorSelection: {
        residentKey: 'preferred',
        userVerification: 'preferred',
      },
    });

    // Store the challenge in the session
    req.session.currentChallenge = options.challenge;

    res.json(options);
  } catch (error) {
    console.error('Error generating registration options:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.post('/api/passkey/register-verify', authenticateToken, async (req, res) => {
  const { body } = req;
  const user = await db.User.findByPk(req.user.id);
  const expectedChallenge = req.session.currentChallenge;

  if (!expectedChallenge) {
    return res.status(400).json({ message: 'Challenge expired or not found in session' });
  }

  try {
    const verification = await verifyRegistrationResponse({
      response: body,
      expectedChallenge,
      expectedOrigin: ORIGIN,
      expectedRPID: RP_ID,
    });

    if (verification.verified) {
      const { registrationInfo } = verification;
      const { credential, credentialDeviceType, credentialBackedUp } = registrationInfo;

      // Use the ID provided in the body directly (Base64URL) to ensure consistency
      const credentialID = body.id;
      const credentialPublicKey = credential ? credential.publicKey : null;
      const counter = credential ? (credential.counter || 0) : 0;

      if (!credentialID || !credentialPublicKey) {
        return res.status(500).json({ verified: false, message: 'Credential data missing' });
      }

      await db.Authenticator.create({
        credential_id: credentialID,
        public_key: Buffer.from(credentialPublicKey),
        counter: counter,
        user_id: user.id,
        transports: body.response.transports ? body.response.transports.join(',') : '',
        credential_device_type: credentialDeviceType || 'unknown',
        credential_backed_up: !!credentialBackedUp,
      });

      req.session.currentChallenge = undefined;
      res.json({ verified: true });
    } else {
      res.status(400).json({ verified: false, message: 'Verification failed' });
    }
  } catch (error) {
    console.error('Error verifying registration response:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.post('/api/passkey/login-options', async (req, res) => {
  try {
    const options = await generateAuthenticationOptions({
      rpID: RP_ID,
      userVerification: 'preferred',
    });

    req.session.currentChallenge = options.challenge;
    res.json(options);
  } catch (error) {
    console.error('Error generating login options:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.post('/api/passkey/login-verify', async (req, res) => {
  const { body } = req;
  const expectedChallenge = req.session.currentChallenge;

  if (!expectedChallenge) {
    return res.status(400).json({ message: 'Challenge expired or not found' });
  }

  try {
    const rawID = body.id;
    const normalizedID = Buffer.from(body.id, 'base64').toString('base64');

    // Search for either the raw Base64URL ID or the normalized standard Base64 ID
    const authenticator = await db.Authenticator.findOne({
      where: {
        [db.Sequelize.Op.or]: [
          { credential_id: rawID },
          { credential_id: normalizedID }
        ]
      }
    });

    if (!authenticator) {
      return res.status(404).json({ message: 'Authenticator not found' });
    }

    const verification = await verifyAuthenticationResponse({
      response: body,
      expectedChallenge,
      expectedOrigin: ORIGIN,
      expectedRPID: RP_ID,
      credential: {
        id: authenticator.credential_id,
        publicKey: new Uint8Array(authenticator.public_key),
        counter: Number(authenticator.counter),
        transports: authenticator.transports ? authenticator.transports.split(',') : undefined,
      },
    });

    if (verification.verified) {
      console.log('[Passkey Login] Verification successful');
      const { authenticationInfo } = verification;
      const { newCounter } = authenticationInfo;

      await authenticator.update({ counter: newCounter });

      const user = await db.User.findByPk(authenticator.user_id);
      const token = await createSession(user, req);

      req.session.currentChallenge = undefined;
      res.json({ verified: true, token });
    } else {
      res.status(400).json({ verified: false, message: 'Verification failed' });
    }
  } catch (error) {
    console.error('Error verifying login response:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// --- Notification APIs ---

// 通知一覧取征E
app.get('/api/notifications', authenticateToken, async (req, res) => {
  try {
    const notifications = await db.Notification.findAll({
      where: { user_id: req.user.id },
      order: [['createdAt', 'DESC']],
      limit: 50
    });

    // Actorの惁E�E��E�をユーザー名などをメインDBから取征E
    const actorIds = [...new Set(notifications.map(n => n.actor_id))];
    const actors = await db.User.findAll({
      where: { id: actorIds },
      attributes: ['id', 'username']
    });

    await attachProfileInfo(actors);

    const actorMap = actors.reduce((acc, user) => {
      acc[user.id] = user;
      return acc;
    }, {});

    const enrichedNotifications = notifications.map(n => ({
      ...n.toJSON(),
      actor: actorMap[n.actor_id] || { username: 'Unknown' }
    }));

    res.status(200).json(enrichedNotifications);
  } catch (error) {
    console.error('Error fetching notifications:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// 未読通知数取征E
app.get('/api/notifications/unread-count', authenticateToken, async (req, res) => {
  try {
    const count = await db.Notification.count({
      where: { user_id: req.user.id, is_read: false }
    });
    res.status(200).json({ count });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error' });
  }
});

// 通知を既読にする
app.post('/api/notifications/:id/read', authenticateToken, async (req, res) => {
  try {
    const notification = await db.Notification.findOne({
      where: { id: req.params.id, user_id: req.user.id }
    });
    if (!notification) return res.status(404).json({ message: 'Notification not found' });

    await notification.update({ is_read: true });
    res.status(200).json({ message: 'Notification marked as read' });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error' });
  }
});

// 全ての通知を既読にする
app.post('/api/notifications/read-all', authenticateToken, async (req, res) => {
  try {
    await db.Notification.update(
      { is_read: true },
      { where: { user_id: req.user.id, is_read: false } }
    );
    res.status(200).json({ message: 'All notifications marked as read' });
  } catch (error) {
    res.status(500).json({ message: 'Internal server error' });
  }
});


const allowUploadCors = (req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
};
app.use('/api/uploads', allowUploadCors, express.static(uploadsDir));
app.use('/uploads', allowUploadCors, express.static(uploadsDir));
app.use(express.static(path.join(__dirname, 'frontend/dist')));

// Ensure uploads directory exists at startup
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

app.get('/api/users/me', authenticateToken, async (req, res) => {
  try {
    const user = await db.User.findByPk(req.user.id, {
      attributes: ['id', 'username', 'email', 'role', 'bio', 'social_links', 'createdAt', 'nostr_pubkey', 'miauth_user_id', 'miauth_host'], // createdAtを追加
      include: [{ model: db.Role, as: 'roles', attributes: ['id', 'name', 'color'] }]
    });

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    await attachProfileInfo(user);

    const userJson = user.toJSON();
    userJson.display_name = user.display_name;
    userJson.icon_path = user.icon_path;
    userJson.banner_path = user.banner_path;
    userJson.force_passwordless = user.force_passwordless;
    userJson.notify_comment = user.notify_comment;
    userJson.notify_reply = user.notify_reply;
    userJson.nostr_pubkey = user.nostr_pubkey;
    userJson.miauth_user_id = user.miauth_user_id;
    userJson.miauth_host = user.miauth_host;
    if (db.FediverseAlias) {
      const aliasRecord = await db.FediverseAlias.findOne({ where: { user_id: user.id } });
      userJson.fediverse_alias = aliasRecord?.alias || null;
    }

    res.status(200).json(userJson);
  } catch (error) {
    console.error('Error fetching user:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Mute API (experimental)
app.get('/api/mutes/status/:userId', authenticateToken, async (req, res) => {
  try {
    const targetId = parseInt(req.params.userId, 10);
    if (!targetId) return res.status(400).json({ message: 'Invalid user id' });
    const rows = await muteDbAll('SELECT 1 FROM mutes WHERE user_id = ? AND muted_user_id = ? LIMIT 1', [req.user.id, targetId]);
    res.status(200).json({ muted: rows.length > 0 });
  } catch (error) {
    console.error('Mute status error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.post('/api/mutes', authenticateToken, async (req, res) => {
  try {
    const targetId = parseInt(req.body.muted_user_id, 10);
    if (!targetId) return res.status(400).json({ message: 'Invalid user id' });
    if (targetId === req.user.id) return res.status(400).json({ message: 'Cannot mute yourself' });
    await muteDbRun('INSERT OR IGNORE INTO mutes (user_id, muted_user_id) VALUES (?, ?)', [req.user.id, targetId]);
    res.status(201).json({ message: 'Muted' });
  } catch (error) {
    console.error('Mute create error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.delete('/api/mutes/:userId', authenticateToken, async (req, res) => {
  try {
    const targetId = parseInt(req.params.userId, 10);
    if (!targetId) return res.status(400).json({ message: 'Invalid user id' });
    await muteDbRun('DELETE FROM mutes WHERE user_id = ? AND muted_user_id = ?', [req.user.id, targetId]);
    res.status(200).json({ message: 'Unmuted' });
  } catch (error) {
    console.error('Mute delete error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// ユーザー惁E�E��E�更新API
app.put('/api/users/me', authenticateToken, async (req, res) => {
  const { email, bio, social_links, password, display_name, force_passwordless, notify_comment, notify_reply } = req.body;

  try {
    const user = await db.User.findByPk(req.user.id);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    // usernameの更新処琁E�E��E�削除 (Fediverse識別子として固定するためE
    if (email) user.email = email;
    if (bio !== undefined) user.bio = bio;
    if (social_links) user.social_links = social_links;

    if (password) {
      user.password_hash = await bcrypt.hash(password, 10);
    }

    await user.save();

    // プロフィールの更新は別DB
    if (display_name !== undefined || force_passwordless !== undefined || notify_comment !== undefined || notify_reply !== undefined) {
      const [profile] = await db.UserProfile.findOrCreate({
        where: { user_id: user.id }
      });
      if (display_name !== undefined) profile.display_name = display_name;
      if (force_passwordless !== undefined) profile.force_passwordless = force_passwordless;
      if (notify_comment !== undefined) profile.notify_comment = notify_comment;
      if (notify_reply !== undefined) profile.notify_reply = notify_reply;
      await profile.save();
    }

    // 最新のプロフィール惁E�E��E�を取得して結合
    await attachProfileInfo(user);

    // ロール惁E�E��E�も取得（一貫性のため�E�E�E�E
    const userWithRoles = await db.User.findByPk(user.id, {
      include: [{ model: db.Role, as: 'roles', attributes: ['id', 'name', 'color'] }]
    });
    await attachProfileInfo(userWithRoles);

    const responseUser = {
      ...userWithRoles.toJSON(),
      display_name: userWithRoles.dataValues ? userWithRoles.dataValues.display_name : userWithRoles.display_name,
      icon_path: userWithRoles.dataValues ? userWithRoles.dataValues.icon_path : userWithRoles.icon_path,
      banner_path: userWithRoles.dataValues ? userWithRoles.dataValues.banner_path : userWithRoles.banner_path,
      force_passwordless: userWithRoles.dataValues ? userWithRoles.dataValues.force_passwordless : userWithRoles.force_passwordless,
      notify_comment: userWithRoles.dataValues ? userWithRoles.dataValues.notify_comment : userWithRoles.notify_comment,
      notify_reply: userWithRoles.dataValues ? userWithRoles.dataValues.notify_reply : userWithRoles.notify_reply
    };
    delete responseUser.password_hash; // セキュリチE�E��E�のため削除
    res.status(200).json({ message: 'User updated successfully', user: responseUser });
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ message: 'Username or email already exists' });
    }
    console.error('Error updating user:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Username migration (Fediverse limited)
app.post('/api/users/me/migrate-username', authenticateToken, async (req, res) => {
  const nextUsername = (req.body.username || '').trim();
  const alnumOnly = /^[A-Za-z0-9]+$/;

  if (!nextUsername) {
    return res.status(400).json({ message: 'Username is required' });
  }
  if (!alnumOnly.test(nextUsername)) {
    return res.status(400).json({ message: 'Username must be alphanumeric only' });
  }
  if (nextUsername.toLowerCase() === FEDERATION_RELAY_USERNAME.toLowerCase()) {
    return res.status(400).json({ message: 'Username is reserved' });
  }

  try {
    const existingUser = await db.User.findOne({ where: { username: nextUsername } });
    if (existingUser && existingUser.id !== req.user.id) {
      return res.status(400).json({ message: 'Username has been used before and cannot be used' });
    }
    if (!existingUser) {
      const historyUsed = await isUsernameInHistory(nextUsername);
      if (historyUsed) {
        return res.status(400).json({ message: 'Username has been used before and cannot be used' });
      }
    }
    const user = await db.User.findByPk(req.user.id);
    if (!user) return res.status(404).json({ message: 'User not found' });

    if (alnumOnly.test(user.username)) {
      return res.status(400).json({ message: 'Username migration is not available' });
    }

    const previousUsername = user.username;
    user.username = nextUsername;
    await user.save();
    await recordUsernameHistory(previousUsername, user.id);
    await recordUsernameHistory(nextUsername, user.id);

    const userWithRoles = await db.User.findByPk(user.id, {
      include: [{ model: db.Role, as: 'roles', attributes: ['id', 'name', 'color'] }]
    });
    await attachProfileInfo(userWithRoles);

    const responseUser = {
      ...userWithRoles.toJSON(),
      display_name: userWithRoles.dataValues ? userWithRoles.dataValues.display_name : userWithRoles.display_name,
      icon_path: userWithRoles.dataValues ? userWithRoles.dataValues.icon_path : userWithRoles.icon_path,
      banner_path: userWithRoles.dataValues ? userWithRoles.dataValues.banner_path : userWithRoles.banner_path,
      force_passwordless: userWithRoles.dataValues ? userWithRoles.dataValues.force_passwordless : userWithRoles.force_passwordless,
      notify_comment: userWithRoles.dataValues ? userWithRoles.dataValues.notify_comment : userWithRoles.notify_comment,
      notify_reply: userWithRoles.dataValues ? userWithRoles.dataValues.notify_reply : userWithRoles.notify_reply
    };
    delete responseUser.password_hash;
    res.status(200).json({ message: 'Username migrated', user: responseUser });
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({ message: 'Username or email already exists' });
    }
    console.error('Username migration error:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.delete('/api/posts/:postId', authenticateToken, async (req, res) => {
  const { postId } = req.params;

  try {
    const post = await db.Post.findByPk(postId);
    if (!post) {
      return res.status(404).json({ message: 'Post not found' });
    }

    const requestUser = await db.User.findByPk(req.user.id);
    const isAdmin = requestUser.role === 'admin';

    if (post.user_id !== req.user.id && !isAdmin) {
      return res.status(403).json({ message: 'Unauthorized' });
    }

    // Delete related records from separate DBs first
    await Promise.all([
      db.PortfolioItem.destroy({ where: { post_id: postId } }),
      db.ConstellationItem.destroy({ where: { post_id: postId } }),
      db.Ad.destroy({ where: { post_id: postId } }),
      db.Comment.destroy({ where: { post_id: postId } }),
      db.Reaction.destroy({ where: { post_id: postId } })
    ]);

    if (post.file_path) {
      const fullPath = path.join(__dirname, post.file_path);
      if (fs.existsSync(fullPath)) {
        fs.unlinkSync(fullPath);
      }
    }

    // Fediverse delete
    const user = await db.User.findByPk(post.user_id);
    broadcastDelete(user, `${FEDERATION_ORIGIN}/posts/${post.id}`);

    await post.destroy();
    await emitDeletePost(post.id);
    res.status(200).json({ message: 'Post deleted successfully' });
  } catch (error) {
    console.error('Error deleting post:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// --- News APIs ---

// Get News (Public)
app.get('/api/news', async (req, res) => {
  try {
    const news = await db.News.findAll({
      order: [['createdAt', 'DESC']]
    });
    res.status(200).json(news);
  } catch (error) {
    console.error('Error fetching news:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Create News (Admin Only)
app.post('/api/news', authenticateToken, isAdmin, async (req, res) => {
  try {
    const { title, content, importance } = req.body;
    const news = await db.News.create({
      title,
      content,
      importance: importance || 'normal',
      status: 'active'
    });
    res.status(201).json(news);
  } catch (error) {
    console.error('Error creating news:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Update News (Admin Only - Archive/Edit)
app.put('/api/news/:id', authenticateToken, isAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const now = new Date();
    const { title, content, status, importance } = req.body;

    const news = await db.News.findByPk(id);
    if (!news) {
      return res.status(404).json({ message: 'News not found' });
    }

    if (title !== undefined) news.title = title;
    if (content !== undefined) news.content = content;
    if (status !== undefined) news.status = status;
    if (importance !== undefined) news.importance = importance;

    await news.save();
    res.status(200).json(news);
  } catch (error) {
    console.error('Error updating news:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Delete News (Admin Only)
app.delete('/api/news/:id', authenticateToken, isAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const now = new Date();
    const news = await db.News.findByPk(id);
    if (!news) {
      return res.status(404).json({ message: 'News not found' });
    }
    await news.destroy();
    res.status(200).json({ message: 'News deleted successfully' });
  } catch (error) {
    console.error('Error deleting news:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// --- Reports APIs (Sidebar News) ---

// Get Reports (Public - Active Only)
app.get('/api/reports', async (req, res) => {
  try {
    const limit = Math.min(parseInt(req.query.limit, 10) || 5, 20);
    const reports = await db.Report.findAll({
      where: { status: 'active' },
      order: [['createdAt', 'DESC']],
      limit
    });
    res.status(200).json(reports);
  } catch (error) {
    console.error('Error fetching reports:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get Reports (Admin)
app.get('/api/reports/admin', authenticateToken, isAdmin, async (req, res) => {
  try {
    const reports = await db.Report.findAll({
      order: [['createdAt', 'DESC']]
    });
    res.status(200).json(reports);
  } catch (error) {
    console.error('Error fetching reports (admin):', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Create Report (Admin Only)
app.post('/api/reports', authenticateToken, isAdmin, async (req, res) => {
  try {
    const { title, content, importance } = req.body;
    const report = await db.Report.create({
      title,
      content,
      importance: importance || 'normal',
      status: 'active'
    });
    res.status(201).json(report);
  } catch (error) {
    console.error('Error creating report:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Update Report (Admin Only)
app.put('/api/reports/:id', authenticateToken, isAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const now = new Date();
    const { title, content, status, importance } = req.body;

    const report = await db.Report.findByPk(id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found' });
    }

    if (title !== undefined) report.title = title;
    if (content !== undefined) report.content = content;
    if (status !== undefined) report.status = status;
    if (importance !== undefined) report.importance = importance;

    await report.save();
    res.status(200).json(report);
  } catch (error) {
    console.error('Error updating report:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Delete Report (Admin Only)
app.delete('/api/reports/:id', authenticateToken, isAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const now = new Date();
    const report = await db.Report.findByPk(id);
    if (!report) {
      return res.status(404).json({ message: 'Report not found' });
    }
    await report.destroy();
    res.status(200).json({ message: 'Report deleted successfully' });
  } catch (error) {
    console.error('Error deleting report:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get Report Detail (Public)
app.get('/api/reports/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const now = new Date();
    const report = await db.Report.findByPk(id);
    if (!report || report.status !== 'active') {
      return res.status(404).json({ message: 'Report not found' });
    }
    res.status(200).json(report);
  } catch (error) {
    console.error('Error fetching report detail:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// 全てのルートをフロントエンド�E index.html に向ける！SPA用
// --- TV APIs (HLS only) ---

// Get TV Programs (Public)
app.get('/api/tv/programs', async (req, res) => {
  try {
    const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const programs = await db.TVProgram.findAll({
      where: {
        status: 'active',
        visibility: 'public',
        [db.Sequelize.Op.or]: [
          { schedule_end: null },
          { schedule_end: { [db.Sequelize.Op.gte]: cutoff } }
        ]
      },
      order: [['schedule_start', 'ASC'], ['createdAt', 'DESC']]
    });
    res.status(200).json(programs);
  } catch (error) {
    console.error('Error fetching TV programs:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// TV Programs (Admin)
app.get('/api/tv/programs/admin', authenticateToken, isAdmin, async (req, res) => {
  try {
    const programs = await db.TVProgram.findAll({
      order: [['createdAt', 'DESC']]
    });
    res.status(200).json(programs);
  } catch (error) {
    console.error('Error fetching TV programs (admin):', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get TV Program Detail (Public)
app.get('/api/tv/programs/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const now = new Date();
    const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const program = await db.TVProgram.findByPk(id, {
      include: [{ model: db.TVAsset, as: 'assets' }],
      order: [[{ model: db.TVAsset, as: 'assets' }, 'sort_order', 'ASC']]
    });

    const isReplayAllowed = !program?.schedule_end || new Date(program.schedule_end) >= cutoff;
    if (!program || program.status !== 'active' || program.visibility !== 'public' || !isReplayAllowed) {
      return res.status(404).json({ message: 'Program not found' });
    }

    if (program.schedule_start && new Date(program.schedule_start) > now) {
      const safeProgram = program.toJSON();
      safeProgram.assets = [];
      safeProgram.not_started = true;
      return res.status(200).json(safeProgram);
    }

    res.status(200).json(program);
  } catch (error) {
    console.error('Error fetching TV program detail:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Get Now On Air (Public)
app.get('/api/tv/now', async (req, res) => {
  try {
    const now = new Date();
    const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const program = await db.TVProgram.findOne({
      where: {
        status: 'active',
        visibility: 'public',
        [db.Sequelize.Op.and]: [
          {
            [db.Sequelize.Op.or]: [
              { schedule_start: null },
              { schedule_start: { [db.Sequelize.Op.lte]: now } }
            ]
          },
          {
            [db.Sequelize.Op.or]: [
              { schedule_end: null },
              { schedule_end: { [db.Sequelize.Op.gte]: now } }
            ]
          }
        ]
      },
      include: [{ model: db.TVAsset, as: 'assets' }],
      order: [['schedule_start', 'DESC'], [{ model: db.TVAsset, as: 'assets' }, 'sort_order', 'ASC']]
    });

    if (program) {

      return res.status(200).json(program);
    }
    return res.status(200).json(null);
  } catch (error) {
    console.error('Error fetching now on air:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.post('/api/tv/programs', authenticateToken, isAdmin, async (req, res) => {
  try {
    const {
      title,
      description,
      thumbnail_path,
      category,
      schedule_start,
      schedule_end,
      visibility,
      status
    } = req.body;

    const program = await db.TVProgram.create({
      title,
      description,
      thumbnail_path,
      category,
      schedule_start: schedule_start || null,
      schedule_end: schedule_end || null,
      visibility: visibility || 'public',
      status: status || 'active',
      created_by: req.user.id
    });
    res.status(201).json(program);
  } catch (error) {
    console.error('Error creating TV program:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.put('/api/tv/programs/:id', authenticateToken, isAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const now = new Date();
    const program = await db.TVProgram.findByPk(id);
    if (!program) {
      return res.status(404).json({ message: 'Program not found' });
    }

    const fields = [
      'title',
      'description',
      'thumbnail_path',
      'category',
      'schedule_start',
      'schedule_end',
      'visibility',
      'status'
    ];
    fields.forEach((field) => {
      if (req.body[field] !== undefined) {
        program[field] = req.body[field];
      }
    });

    await program.save();

    res.status(200).json(program);
  } catch (error) {
    console.error('Error updating TV program:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.delete('/api/tv/programs/:id', authenticateToken, isAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const now = new Date();
    const program = await db.TVProgram.findByPk(id);
    if (!program) {
      return res.status(404).json({ message: 'Program not found' });
    }
    await program.destroy();
    res.status(200).json({ message: 'Program deleted successfully' });
  } catch (error) {
    console.error('Error deleting TV program:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// TV Assets (Admin)
app.get('/api/tv/assets/admin', authenticateToken, isAdmin, async (req, res) => {
  try {
    const assets = await db.TVAsset.findAll({
      order: [['createdAt', 'DESC']]
    });
    res.status(200).json(assets);
  } catch (error) {
    console.error('Error fetching TV assets (admin):', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.post('/api/tv/assets/upload', authenticateToken, isAdmin, tvUpload.single('file'), async (req, res) => {
  try {
    const { program_id, asset_type, sort_order } = req.body;
    if (!program_id || !req.file) {
      return res.status(400).json({ message: 'Program ID and file are required' });
    }

    const program = await db.TVProgram.findByPk(program_id);
    if (!program) {
      return res.status(404).json({ message: 'Program not found' });
    }

    const originalPath = `/uploads/${req.file.filename}`;
    const asset = await db.TVAsset.create({
      program_id: Number(program_id),
      asset_type: asset_type || 'video',
      storage_path_or_url: originalPath,
      original_path: originalPath,
      encode_status: 'pending',
      sort_order: sort_order ? Number(sort_order) : 0
    });

    const outputDir = path.join(uploadsDir, 'tv_hls', String(program_id), String(asset.id));
    enqueueTvEncode({
      assetId: asset.id,
      programId: String(program_id),
      inputPath: req.file.path,
      outputDir
    });

    res.status(201).json(asset);
  } catch (error) {
    console.error('Error uploading TV asset:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.post('/api/tv/assets', authenticateToken, isAdmin, async (req, res) => {
  try {
    const {
      program_id,
      asset_type,
      storage_path_or_url,
      duration,
      bitrate,
      sort_order
    } = req.body;

    const asset = await db.TVAsset.create({
      program_id,
      asset_type: asset_type || 'video',
      storage_path_or_url,
      hls_path: storage_path_or_url,
      encode_status: 'ready',
      duration: duration || null,
      bitrate: bitrate || null,
      sort_order: sort_order || 0
    });

    if (duration) {
      await updateProgramEndFromAsset(program_id, duration);
    }
    res.status(201).json(asset);
  } catch (error) {
    console.error('Error creating TV asset:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.put('/api/tv/assets/:id', authenticateToken, isAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const now = new Date();
    const asset = await db.TVAsset.findByPk(id);
    if (!asset) {
      return res.status(404).json({ message: 'Asset not found' });
    }

    const fields = ['program_id', 'asset_type', 'storage_path_or_url', 'duration', 'bitrate', 'sort_order'];
    fields.forEach((field) => {
      if (req.body[field] !== undefined) {
        asset[field] = req.body[field];
      }
    });
    if (req.body.storage_path_or_url !== undefined) {
      asset.hls_path = req.body.storage_path_or_url;
      asset.encode_status = 'ready';
    }

    await asset.save();
    if (req.body.duration) {
      await updateProgramEndFromAsset(asset.program_id, req.body.duration);
    }
    res.status(200).json(asset);
  } catch (error) {
    console.error('Error updating TV asset:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

app.delete('/api/tv/assets/:id', authenticateToken, isAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const now = new Date();
    const asset = await db.TVAsset.findByPk(id);
    if (!asset) {
      return res.status(404).json({ message: 'Asset not found' });
    }
    await asset.destroy();
    res.status(200).json({ message: 'Asset deleted successfully' });
  } catch (error) {
    console.error('Error deleting TV asset:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

// Prevent SPA fallback from swallowing API or well-known endpoints
app.use((req, res, next) => {
  if (req.path.startsWith('/api') || req.path.startsWith('/.well-known')) {
    return res.status(404).json({ error: 'Not found' });
  }
  next();
});

app.get(/.*/, (req, res, next) => {
  const indexPath = path.join(__dirname, 'frontend/dist/index.html');

  // ブラウザ側のキャチE�E��E�ュ強制を無効化する設宁E
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.setHeader('Surrogate-Control', 'content="MD5=xxxx"');

  res.sendFile(indexPath, (err) => {
    if (err) {
      // ファイルがなぁE�E��E�合�E404エラーとして次に回す
      next(err);
    }
  });
});

// --- Error Handling Middleware (Masking Paths) ---
app.use((err, req, res, next) => {
  console.error('[System Error]', err.message);

  // エラーメチE�E��E�ージから絶対パスめE�E��E�ーザー名を含む可能性がある部刁E�E��E�隠蔽
  let safeMessage = err.message || 'Internal Server Error';
  if (typeof safeMessage === 'string') {
    // __dirname (C:\Users\...\space) めE[ROOT]" に置き換える
    const rootPath = __dirname;
    const escapedRoot = rootPath.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); // 正規表現用にエスケーチE
    const re = new RegExp(escapedRoot, 'g');
    safeMessage = safeMessage.replace(re, '[ROOT]');

    // さらに一般皁E�E��E�ユーザートリパターン (C:\Users\username) も念のため隠蔽
    safeMessage = safeMessage.replace(/C:\\Users\\[^\\]+/g, 'C:\\Users\\[USER]');
  }

  res.status(err.status || 500).json({
    message: process.env.NODE_ENV === 'production'
      ? 'An unexpected error occurred'
      : safeMessage
  });
});

// Daily backup: tar all sqlite/db files
cron.schedule('0 0 * * *', () => {
  const backupDir = path.join(__dirname, 'backups');
  if (!fs.existsSync(backupDir)) {
    fs.mkdirSync(backupDir);
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const backupPath = path.join(backupDir, `sqlite_backup_${timestamp}.tar.gz`);
  const ignoreDirs = new Set(['node_modules', 'backups', 'frontend']);

  const collectDbFiles = (dir, rootDir, results) => {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory()) {
        if (ignoreDirs.has(entry.name)) continue;
        collectDbFiles(path.join(dir, entry.name), rootDir, results);
        continue;
      }
      const lower = entry.name.toLowerCase();
      if (lower.endsWith('.sqlite') || lower.endsWith('.db')) {
        const fullPath = path.join(dir, entry.name);
        results.push(path.relative(rootDir, fullPath));
      }
    }
  };

  const dbFiles = [];
  try {
    collectDbFiles(__dirname, __dirname, dbFiles);
    if (dbFiles.length === 0) {
      console.warn('[Backup] No sqlite/db files found to back up.');
      return;
    }
  } catch (err) {
    console.error('[Backup] Failed to collect database files:', err);
    return;
  }

  const tarResult = spawn('tar', ['-czf', backupPath, ...dbFiles], { cwd: __dirname, stdio: 'inherit' });
  tarResult.on('close', (code) => {
    if (code !== 0) {
      console.error(`[Backup] tar exited with code ${code}`);
      return;
    }
    console.log(`[Backup] Databases archived to ${backupPath}`);

    fs.readdir(backupDir, (err, files) => {
      if (err) return;
      const backupFiles = files
        .filter(f => f.startsWith('sqlite_backup_') && f.endsWith('.tar.gz'))
        .sort()
        .reverse();

      if (backupFiles.length > 30) {
        backupFiles.slice(30).forEach(file => {
          fs.unlink(path.join(backupDir, file), (err) => {
            if (err) console.error('Failed to delete old backup:', err);
          });
        });
      }
    });
  });
}, {
  timezone: "Asia/Tokyo"
});

// Revert to force: false as schema should be stable now
// Schema stable, reverting to safe mode
db.sequelize.sync({ force: false })
  .then(async () => {
    // Ensure admin role exists and zensky user has admin role
    try {
      // Check if admin role exists, create if not
      let adminRole = await db.Role.findOne({ where: { name: 'admin' } });

      if (!adminRole) {
        adminRole = await db.Role.create({ name: 'admin', color: '#ef4444' });
        console.log('[Startup] Created admin role');
      }

      // Ensure zensky user has admin role
      const zenskyUser = await db.User.findOne({
        where: { username: 'zensky' },
        include: [{ model: db.Role, as: 'roles' }]
      });

      if (zenskyUser) {
        // Check if user already has admin role
        const hasAdminRole = zenskyUser.roles && zenskyUser.roles.some(r => r.id === adminRole.id);

        if (!hasAdminRole) {
          // Add admin role to zensky user
          await zenskyUser.addRole(adminRole);
          console.log('[Startup] Added admin role to zensky user');
        }
      } else {
        console.log('[Startup] zensky user not found');
      }
    } catch (error) {
      console.error('[Startup] Error ensuring admin role and zensky admin assignment:', error);
    }

    // --- Socket.io Signaling for Lounge (Chat Only) ---
    const loungeUsers = new Map(); // socketId -> user

    io.on('connection', (socket) => {
      console.log('[Socket] User connected:', socket.id);
      socket.emit('live-status', {
        live: liveBroadcastState.isLive,
        startedAt: liveBroadcastState.startedAt
      });

      socket.on('join-room', ({ roomName, user }) => {
        socket.join(roomName);
        socket.data.user = user;
        socket.data.roomName = roomName;

        // 現在の参加老E�E��E�ストを新入生に送る
        const currentParticipants = {};
        loungeUsers.forEach((u, id) => {
          currentParticipants[id] = u;
        });
        socket.emit('current-participants', currentParticipants);

        // 自刁E�E�E管琁E�E��E�ストに追加
        loungeUsers.set(socket.id, user);

        socket.to(roomName).emit('user-joined', { socketId: socket.id, user });
        console.log(`[Socket] User ${user?.username} joined room: ${roomName}`);
      });

      // チャチE�E��E�メチE�E��E�ージの仲仁E
      socket.on('send-chat', ({ roomName, message, user }) => {
        console.log(`[Lounge] Message from ${user?.username} in ${roomName}: ${message}`);
        const chatData = {
          id: crypto.randomUUID(),
          user,
          message,
          timestamp: new Date().toISOString()
        };
        // ルーム全体（送信老E�E��E�む�E�E�E�に配信
        io.to(roomName).emit('receive-chat', chatData);
      });


      // --- Live broadcast signaling (WebRTC) ---
      socket.on('live-start', async ({ token }) => {
        const decoded = getUserFromToken(token);
        if (!decoded?.userId) {
          return socket.emit('live-error', { message: 'Unauthorized' });
        }
        const isAdminUser = await isAdminUserId(decoded.userId);
        if (!isAdminUser) {
          return socket.emit('live-error', { message: 'Forbidden' });
        }

        liveBroadcastState.isLive = true;
        liveBroadcastState.startedAt = new Date().toISOString();
        liveBroadcastState.broadcasterSocketId = socket.id;
        socket.data.liveRole = 'broadcaster';
        console.log('[Live] Broadcast started by', decoded.username);
        io.emit('live-status', { live: true, startedAt: liveBroadcastState.startedAt });
      });

      socket.on('live-stop', () => {
        if (liveBroadcastState.broadcasterSocketId !== socket.id) return;
        liveBroadcastState.isLive = false;
        liveBroadcastState.startedAt = null;
        liveBroadcastState.broadcasterSocketId = null;
        console.log('[Live] Broadcast stopped');
        io.emit('live-status', { live: false });
      });

      socket.on('live-join', () => {
        if (!liveBroadcastState.isLive || !liveBroadcastState.broadcasterSocketId) {
          return socket.emit('live-status', { live: false });
        }
        if (socket.data.liveJoined) return;
        socket.data.liveJoined = true;
        socket.data.liveRole = 'viewer';
        console.log('[Live] Viewer joined', socket.id);
        io.to(liveBroadcastState.broadcasterSocketId).emit('live-viewer-joined', { viewerId: socket.id });
      });

      socket.on('live-offer', ({ viewerId, sdp }) => {
        if (liveBroadcastState.broadcasterSocketId !== socket.id) return;
        if (!viewerId || !sdp) return;
        console.log('[Live] Offer sent to viewer', viewerId);
        io.to(viewerId).emit('live-offer', { sdp, broadcasterId: socket.id });
      });

      socket.on('live-answer', ({ sdp }) => {
        if (!sdp || !liveBroadcastState.broadcasterSocketId) return;
        console.log('[Live] Answer received from viewer', socket.id);
        io.to(liveBroadcastState.broadcasterSocketId).emit('live-answer', { sdp, viewerId: socket.id });
      });

      socket.on('live-ice', ({ targetId, candidate }) => {
        if (!targetId || !candidate) return;
        io.to(targetId).emit('live-ice', { from: socket.id, candidate });

      });

      // --- Experimental Live Typing ---
      socket.on('join-experimental-room', () => {
        socket.join('experimental-live-room');
        // console.log(`[Socket] User ${socket.id} joined experimental-live-room`);
      });

      socket.on('leave-experimental-room', () => {
        socket.leave('experimental-live-room');
        // console.log(`[Socket] User ${socket.id} left experimental-live-room`);
      });

      socket.on('live-typing-update', (payload) => {
        // payload: { user: { id, username, icon_path }, text: "..." }
        // Broadcast to everyone in the room EXCEPT the sender
        socket.to('experimental-live-room').emit('live-typing-update', payload);
      });

      socket.on('disconnect', () => {
        if (liveBroadcastState.broadcasterSocketId === socket.id) {
          liveBroadcastState.isLive = false;
          liveBroadcastState.startedAt = null;
          liveBroadcastState.broadcasterSocketId = null;
          io.emit('live-status', { live: false });
        }
        const { user, roomName } = socket.data;
        loungeUsers.delete(socket.id); // 管琁E�E��E�ストから削除

        if (roomName && user) {
          socket.to(roomName).emit('user-left', { socketId: socket.id, user });
          console.log(`[Socket] User ${user.username} left room: ${roomName}`);
        }
        console.log('[Socket] User disconnected:', socket.id);
      });
    });

    server.listen(port, () => {
      console.log(`Space Server running on port ${port}`);
    });
  })
  .catch(err => {
    console.error('Unable to connect to the database:', err);
  });
