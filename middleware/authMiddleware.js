require('dotenv').config();
const jwt = require('jsonwebtoken');
const db = require('../config/database');
const JWT_SECRET = process.env.JWT_SECRET || 'fallback_secret_not_for_prod';

const authenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (token == null) return res.sendStatus(401); // トークンがない場合

  jwt.verify(token, JWT_SECRET, async (err, user) => {
    if (err) return res.sendStatus(403); // トークンが無効な場合

    // Verify Session exists
    if (user.sessionId) {
      const session = await db.UserSession.findByPk(user.sessionId);
      if (!session) {
        return res.status(401).json({ message: 'Session expired or revoked' });
      }

      // Check for 7-day inactivity timeout
      const lastActive = new Date(session.last_active);
      const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

      if (lastActive < sevenDaysAgo) {
        await session.destroy();
        return res.status(401).json({ message: 'Session expired due to inactivity' });
      }

      // Update last active
      session.last_active = new Date();
      await session.save();
      req.sessionId = user.sessionId;
    }

    // ユーザー情報をデータベースから取得してreqに追加
    req.user = await db.User.findByPk(user.userId);
    if (!req.user) return res.sendStatus(403); // ユーザーが存在しない場合

    next();
  });
};

const optionalAuthenticateToken = (req, res, next) => {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    req.user = null;
    return next();
  }

  jwt.verify(token, JWT_SECRET, async (err, user) => {
    if (err) {
      req.user = null;
      return next();
    }
    try {
      if (user.sessionId) {
        const session = await db.UserSession.findByPk(user.sessionId);
        if (!session) {
          req.user = null;
          return next();
        }

        const lastActive = new Date(session.last_active);
        const sevenDaysAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);

        if (lastActive < sevenDaysAgo) {
          await session.destroy();
          req.user = null;
          return next();
        }

        session.last_active = new Date();
        await session.save();
        req.sessionId = user.sessionId;
      }

      req.user = await db.User.findByPk(user.userId);
      if (!req.user) {
        req.user = null;
      }
      return next();
    } catch (e) {
      req.user = null;
      return next();
    }
  });
};

const isAdmin = async (req, res, next) => {
  try {
    if (!req.user) {
      return res.status(403).json({ message: 'Admin access required' });
    }

    // Load user with roles
    const user = await db.User.findByPk(req.user.id, {
      include: [{ model: db.Role, as: 'roles' }]
    });

    // Check if user has admin role
    const hasAdminRole = user && user.roles && user.roles.some(r => r.name === 'admin');
    
    if (hasAdminRole) {
      next();
    } else {
      res.status(403).json({ message: 'Admin access required' });
    }
  } catch (error) {
    console.error('Error checking admin status:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
};

module.exports = { authenticateToken, optionalAuthenticateToken, isAdmin };
