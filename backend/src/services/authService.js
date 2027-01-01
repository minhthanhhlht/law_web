import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';
import { env } from '../config/env.js';

function signToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, role: user.role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

function sanitizeUser(row) {
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    role: row.role,
    is_active: row.is_active,
    is_premium: row.is_premium,
    balance_xu: Number(row.balance_xu || 0),
    phone: row.phone || '',
    company: row.company || '',
    position: row.position || '',
    bio: row.bio || '',
    avatar_url: row.avatar_url || '',
    created_at: row.created_at,
  };
}

export async function registerUser({ email, password, name }) {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
  if (existing.rowCount > 0) {
    const err = new Error('Email already registered');
    err.status = 409;
    throw err;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const result = await query(
    `INSERT INTO users (email, password_hash, name, role)
     VALUES ($1, $2, $3, 'user')
     RETURNING id, email, name, role, is_active, is_premium, balance_xu, created_at`,
    [normalizedEmail, passwordHash, name.trim()]
  );

  const user = sanitizeUser(result.rows[0]);
  return { user, token: signToken(user) };
}

export async function loginUser({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();
  const result = await query(
    `SELECT id, email, password_hash, name, role, is_active, is_premium, balance_xu, phone, company, position, bio, avatar_url, created_at
     FROM users
     WHERE email = $1`,
    [normalizedEmail]
  );

  if (result.rowCount === 0) {
    const err = new Error('Invalid email or password');
    err.status = 401;
    throw err;
  }

  const row = result.rows[0];
  if (!row.is_active) {
    const err = new Error('Account is disabled');
    err.status = 403;
    throw err;
  }

  const isMatch = await bcrypt.compare(password, row.password_hash);
  if (!isMatch) {
    const err = new Error('Invalid email or password');
    err.status = 401;
    throw err;
  }

  const user = sanitizeUser(row);
  return { user, token: signToken(user) };
}

export async function updateUserProfile(
  userId,
  { name, phone, company, position, bio, current_password, new_password }
) {
  const existing = await query(
    `SELECT id, email, password_hash, name, role, is_active, is_premium, balance_xu, phone, company, position, bio, avatar_url, created_at
     FROM users WHERE id = $1`,
    [userId]
  );
  if (existing.rowCount === 0) {
    const err = new Error('Không tìm thấy tài khoản');
    err.status = 404;
    throw err;
  }

  const row = existing.rows[0];
  let nextPasswordHash = row.password_hash;

  if (new_password) {
    if (!current_password) {
      const err = new Error('Vui lòng nhập mật khẩu hiện tại');
      err.status = 400;
      throw err;
    }
    const ok = await bcrypt.compare(current_password, row.password_hash);
    if (!ok) {
      const err = new Error('Mật khẩu hiện tại không chính xác');
      err.status = 400;
      throw err;
    }
    nextPasswordHash = await bcrypt.hash(new_password, 10);
  }

  const nextName = name !== undefined ? name.trim() : row.name;
  const nextPhone = phone !== undefined ? phone.trim() : row.phone || '';
  const nextCompany = company !== undefined ? company.trim() : row.company || '';
  const nextPosition = position !== undefined ? position.trim() : row.position || '';
  const nextBio = bio !== undefined ? bio.trim() : row.bio || '';

  const updated = await query(
    `UPDATE users
     SET name = $1, phone = $2, company = $3, position = $4, bio = $5, password_hash = $6
     WHERE id = $7
     RETURNING id, email, name, role, is_active, is_premium, balance_xu, phone, company, position, bio, avatar_url, created_at`,
    [nextName, nextPhone, nextCompany, nextPosition, nextBio, nextPasswordHash, userId]
  );

  return { user: sanitizeUser(updated.rows[0]) };
}

export async function updateUserAvatar(userId, avatarUrl) {
  const prevRes = await query('SELECT avatar_url FROM users WHERE id = $1', [userId]);
  const prevUrl = prevRes.rows[0]?.avatar_url || '';

  const updated = await query(
    `UPDATE users
     SET avatar_url = $1
     WHERE id = $2
     RETURNING id, email, name, role, is_active, is_premium, balance_xu, phone, company, position, bio, avatar_url, created_at`,
    [avatarUrl, userId]
  );
  if (updated.rowCount === 0) {
    const err = new Error('Không tìm thấy tài khoản');
    err.status = 404;
    throw err;
  }

  return { user: sanitizeUser(updated.rows[0]), prevUrl };
}
