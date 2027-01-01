import { query } from '../config/db.js';

export async function recordAiUsage({
  userId = null,
  provider,
  model,
  feature = 'chat',
  quality = 'basic',
  promptTokens = 0,
  completionTokens = 0,
  totalTokens = 0,
  estimated = false,
}) {
  try {
    const pTok = Math.max(0, Math.round(Number(promptTokens) || 0));
    const cTok = Math.max(0, Math.round(Number(completionTokens) || 0));
    const tTok = Math.max(pTok + cTok, Math.round(Number(totalTokens) || 0));
    await query(
      `INSERT INTO ai_usage_logs
        (user_id, provider, model, feature, quality, prompt_tokens, completion_tokens, total_tokens, estimated)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [userId || null, provider, model, feature, quality, pTok, cTok, tTok, Boolean(estimated)]
    );
  } catch (err) {
    console.warn('[aiUsageService] Failed to record usage:', err.message);
  }
}

export async function getAiUsageAnalytics({ days = 30, provider = '', page = 1, pageSize = 20 }) {
  const safeDays = Math.min(365, Math.max(1, Number(days) || 30));
  const safePage = Math.max(1, Number(page) || 1);
  const safeSize = Math.min(100, Math.max(5, Number(pageSize) || 20));
  const offset = (safePage - 1) * safeSize;

  const params = [safeDays];
  let providerWhere = '';
  let todayProviderWhere = '';
  let todayParams = [];
  if (provider && provider !== 'all') {
    params.push(provider);
    providerWhere = `AND l.provider = $${params.length}::text`;
    todayProviderWhere = 'AND l.provider = $1::text';
    todayParams = [provider];
  }

  const baseWhere = `WHERE l.created_at >= NOW() - MAKE_INTERVAL(days => $1::int) ${providerWhere}`;

  const [summaryRes, todayRes, byModelRes, byFeatureRes, byDayRes, countRes, logsRes] = await Promise.all([
    query(
      `SELECT COUNT(*)::int AS total_requests,
              COALESCE(SUM(l.prompt_tokens), 0)::bigint AS total_prompt_tokens,
              COALESCE(SUM(l.completion_tokens), 0)::bigint AS total_completion_tokens,
              COALESCE(SUM(l.total_tokens), 0)::bigint AS total_tokens
       FROM ai_usage_logs l
       ${baseWhere}`,
      params
    ),
    query(
      `SELECT COALESCE(SUM(l.total_tokens), 0)::bigint AS today_tokens,
              COUNT(*)::int AS today_requests
       FROM ai_usage_logs l
       WHERE l.created_at >= DATE_TRUNC('day', NOW()) ${todayProviderWhere}`,
      todayParams
    ),
    query(
      `SELECT l.provider, l.model,
              COUNT(*)::int AS requests,
              COALESCE(SUM(l.prompt_tokens), 0)::bigint AS prompt_tokens,
              COALESCE(SUM(l.completion_tokens), 0)::bigint AS completion_tokens,
              COALESCE(SUM(l.total_tokens), 0)::bigint AS total_tokens
       FROM ai_usage_logs l
       ${baseWhere}
       GROUP BY l.provider, l.model
       ORDER BY total_tokens DESC`,
      params
    ),
    query(
      `SELECT l.feature,
              COUNT(*)::int AS requests,
              COALESCE(SUM(l.total_tokens), 0)::bigint AS total_tokens
       FROM ai_usage_logs l
       ${baseWhere}
       GROUP BY l.feature
       ORDER BY total_tokens DESC`,
      params
    ),
    query(
      `SELECT TO_CHAR(DATE_TRUNC('day', l.created_at), 'YYYY-MM-DD') AS day,
              COUNT(*)::int AS requests,
              COALESCE(SUM(l.prompt_tokens), 0)::bigint AS prompt_tokens,
              COALESCE(SUM(l.completion_tokens), 0)::bigint AS completion_tokens,
              COALESCE(SUM(l.total_tokens), 0)::bigint AS total_tokens
       FROM ai_usage_logs l
       ${baseWhere}
       GROUP BY DATE_TRUNC('day', l.created_at)
       ORDER BY day ASC`,
      params
    ),
    query(`SELECT COUNT(*)::int AS total FROM ai_usage_logs l ${baseWhere}`, params),
    query(
      `SELECT l.id, l.provider, l.model, l.feature, l.quality,
              l.prompt_tokens, l.completion_tokens, l.total_tokens, l.estimated, l.created_at,
              u.email AS user_email, u.name AS user_name
       FROM ai_usage_logs l
       LEFT JOIN users u ON u.id = l.user_id
       ${baseWhere}
       ORDER BY l.created_at DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, safeSize, offset]
    ),
  ]);

  return {
    summary: {
      total_requests: Number(summaryRes.rows[0]?.total_requests || 0),
      total_prompt_tokens: Number(summaryRes.rows[0]?.total_prompt_tokens || 0),
      total_completion_tokens: Number(summaryRes.rows[0]?.total_completion_tokens || 0),
      total_tokens: Number(summaryRes.rows[0]?.total_tokens || 0),
      today_tokens: Number(todayRes.rows[0]?.today_tokens || 0),
      today_requests: Number(todayRes.rows[0]?.today_requests || 0),
    },
    byModel: byModelRes.rows.map((r) => ({
      ...r,
      prompt_tokens: Number(r.prompt_tokens),
      completion_tokens: Number(r.completion_tokens),
      total_tokens: Number(r.total_tokens),
    })),
    byFeature: byFeatureRes.rows.map((r) => ({
      ...r,
      total_tokens: Number(r.total_tokens),
    })),
    byDay: byDayRes.rows.map((r) => ({
      ...r,
      prompt_tokens: Number(r.prompt_tokens),
      completion_tokens: Number(r.completion_tokens),
      total_tokens: Number(r.total_tokens),
    })),
    logs: logsRes.rows,
    pagination: {
      page: safePage,
      pageSize: safeSize,
      total: Number(countRes.rows[0]?.total || 0),
    },
  };
}
