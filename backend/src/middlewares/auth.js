import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { query } from '../config/db.js';

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

    if (!token) {
      return res.status(401).json({ error: 'Authentication required' });
    }

    const payload = jwt.verify(token, env.jwtSecret);
    const result = await query(
      'SELECT id, email, name, role, is_active, is_premium, balance_xu, phone, company, position, bio, avatar_url, created_at FROM users WHERE id = $1',
      [payload.sub]
    );

    if (result.rowCount === 0) {
      return res.status(401).json({ error: 'User not found' });
    }

    const user = result.rows[0];
    if (!user.is_active) {
      return res.status(403).json({ error: 'Account is disabled' });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired token' });
  }
}

export function isAdminRole(role) {
  return role === 'super' || role === 'admin';
}

export async function optionalAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!token) {
      req.user = null;
      return next();
    }
    const payload = jwt.verify(token, env.jwtSecret);
    const result = await query(
      'SELECT id, email, name, role, is_active, is_premium, balance_xu, phone, company, position, bio, avatar_url, created_at FROM users WHERE id = $1',
      [payload.sub]
    );
    if (result.rowCount > 0 && result.rows[0].is_active) {
      req.user = result.rows[0];
    } else {
      req.user = null;
    }
  } catch {
    req.user = null;
  }
  next();
}

export function requireAdmin(req, res, next) {
  if (!req.user || !isAdminRole(req.user.role)) {
    return res.status(403).json({ error: 'Admin permission required' });
  }
  next();
}
