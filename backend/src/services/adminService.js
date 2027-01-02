import bcrypt from 'bcryptjs';
import { pool, query } from '../config/db.js';
import { encryptSecret } from '../utils/crypto.js';

export async function listAiSettings() {
  const res = await query(
    `SELECT id, provider, is_default, is_enabled, model_basic, model_advanced,
            (api_key_encrypted IS NOT NULL AND api_key_encrypted <> '') AS has_api_key,
            temperature, max_tokens, updated_at
     FROM ai_provider_configs
     ORDER BY CASE provider WHEN 'gemini' THEN 1 WHEN 'claude' THEN 2 ELSE 3 END`
  );
  return res.rows.map((r) => ({
    ...r,
    temperature: Number(r.temperature),
    max_tokens: Number(r.max_tokens),
  }));
}

export async function updateAiSetting(provider, data, adminUserId) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    if (data.is_default) {
      await client.query('UPDATE ai_provider_configs SET is_default = FALSE');
    }

    const encryptedKey =
      data.api_key && data.api_key.trim().length > 0
        ? encryptSecret(data.api_key.trim())
        : null;

    const updateRes = await client.query(
      `UPDATE ai_provider_configs
       SET is_default = COALESCE($1, is_default),
           is_enabled = COALESCE($2, is_enabled),
           model_basic = COALESCE($3, model_basic),
           model_advanced = COALESCE($4, model_advanced),
           api_key_encrypted = CASE WHEN $5::text IS NOT NULL THEN $5 ELSE api_key_encrypted END,
           temperature = COALESCE($6, temperature),
           max_tokens = COALESCE($7, max_tokens),
           updated_by = $8,
           updated_at = NOW()
       WHERE provider = $9
       RETURNING id, provider, is_default, is_enabled, model_basic, model_advanced,
                 (api_key_encrypted IS NOT NULL AND api_key_encrypted <> '') AS has_api_key,
                 temperature, max_tokens, updated_at`,
      [
        data.is_default ?? null,
        data.is_enabled ?? null,
        data.model_basic ?? null,
        data.model_advanced ?? null,
        encryptedKey,
        data.temperature ?? null,
        data.max_tokens ?? null,
        adminUserId,
        provider,
      ]
    );

    await client.query('COMMIT');
    if (updateRes.rowCount === 0) {
      const err = new Error('AI provider not found');
      err.status = 404;
      throw err;
    }

    const row = updateRes.rows[0];
    return {
      ...row,
      temperature: Number(row.temperature),
      max_tokens: Number(row.max_tokens),
    };
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

export async function listUsers(actorUser = null) {
  const isSuper = actorUser?.role === 'super';
  const columns = isSuper
    ? 'id, email, name, role, is_active, is_premium, balance_xu, phone, company, position, bio, avatar_url, created_at'
    : 'id, email, name, role, is_active, is_premium, balance_xu, created_at';
  const res = await query(
    `SELECT ${columns}
     FROM users
     ORDER BY created_at DESC`
  );
  return res.rows.map((u) => ({
    ...u,
    balance_xu: Number(u.balance_xu || 0),
  }));
}

export async function createUserByAdmin({ email, password, name, role = 'user' }, actorUser) {
  if (role === 'super' && actorUser.role !== 'super') {
    const err = new Error('Chỉ Super Admin mới có quyền tạo tài khoản Super');
    err.status = 403;
    throw err;
  }

  const normalizedEmail = email.trim().toLowerCase();
  const existing = await query('SELECT id FROM users WHERE email = $1', [normalizedEmail]);
  if (existing.rowCount > 0) {
    const err = new Error('Email đã tồn tại trong hệ thống');
    err.status = 409;
    throw err;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const res = await query(
    `INSERT INTO users (email, password_hash, name, role, is_active)
     VALUES ($1, $2, $3, $4, TRUE)
     RETURNING id, email, name, role, is_active, is_premium, balance_xu, created_at`,
    [normalizedEmail, passwordHash, name.trim(), role]
  );

  return {
    ...res.rows[0],
    balance_xu: Number(res.rows[0].balance_xu || 0),
  };
}

export async function updateUserByAdmin(targetUserId, { role, is_active }, actorUser) {
  if (targetUserId === actorUser.id) {
    const err = new Error('Không thể tự thay đổi quyền hoặc tự khóa tài khoản của chính mình');
    err.status = 400;
    throw err;
  }

  const targetRes = await query('SELECT id, role FROM users WHERE id = $1', [targetUserId]);
  if (targetRes.rowCount === 0) {
    const err = new Error('User not found');
    err.status = 404;
    throw err;
  }

  const targetRole = targetRes.rows[0].role;
  if (actorUser.role !== 'super') {
    if (targetRole === 'super') {
      const err = new Error('Không có quyền thay đổi tài khoản Super Admin');
      err.status = 403;
      throw err;
    }
    if (role === 'super') {
      const err = new Error('Chỉ Super Admin mới có quyền cấp quyền Super');
      err.status = 403;
      throw err;
    }
  }

  const res = await query(
    `UPDATE users
     SET role = COALESCE($1, role),
         is_active = COALESCE($2, is_active),
         updated_at = NOW()
     WHERE id = $3
     RETURNING id, email, name, role, is_active, is_premium, balance_xu, created_at`,
    [role ?? null, is_active ?? null, targetUserId]
  );

  return {
    ...res.rows[0],
    balance_xu: Number(res.rows[0].balance_xu || 0),
  };
}

export async function resetUserPasswordByAdmin(targetUserId, newPassword, actorUser) {
  const targetRes = await query('SELECT id, role, email FROM users WHERE id = $1', [targetUserId]);
  if (targetRes.rowCount === 0) {
    const err = new Error('User not found');
    err.status = 404;
    throw err;
  }

  const targetRole = targetRes.rows[0].role;
  if (actorUser.role !== 'super' && targetRole === 'super') {
    const err = new Error('Không có quyền đặt lại mật khẩu tài khoản Super Admin');
    err.status = 403;
    throw err;
  }

  const passwordHash = await bcrypt.hash(newPassword, 10);
  await query(
    `UPDATE users
     SET password_hash = $1,
         updated_at = NOW()
     WHERE id = $2`,
    [passwordHash, targetUserId]
  );

  return { ok: true, id: targetUserId };
}
