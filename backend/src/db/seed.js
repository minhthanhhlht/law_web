import bcrypt from 'bcryptjs';
import { fileURLToPath } from 'node:url';
import { pool } from '../config/db.js';
import { env } from '../config/env.js';
import { ingestLawDocument } from '../services/lawRagService.js';

const DEFAULT_AI_PROVIDERS = [
  {
    provider: 'gemini',
    is_default: true,
    is_enabled: true,
    model_basic: 'gemini-2.5-flash',
    model_advanced: 'gemini-2.5-pro',
    temperature: 0.2,
    max_tokens: 8192,
  },
  {
    provider: 'claude',
    is_default: false,
    is_enabled: false,
    model_basic: 'claude-3-5-haiku-latest',
    model_advanced: 'claude-3-7-sonnet-latest',
    temperature: 0.2,
    max_tokens: 8192,
  },
  {
    provider: 'openai',
    is_default: false,
    is_enabled: false,
    model_basic: 'gpt-4o-mini',
    model_advanced: 'gpt-4o',
    temperature: 0.2,
    max_tokens: 8192,
  },
];

export async function runSeed() {
  const client = await pool.connect();
  try {
    const passwordHash = await bcrypt.hash(env.adminPassword, 10);
    await client.query(
      `INSERT INTO users (email, password_hash, name, role, is_active, is_premium)
       VALUES ($1, $2, $3, 'super', TRUE, TRUE)
       ON CONFLICT (email) DO UPDATE
       SET role = 'super', is_active = TRUE, updated_at = NOW()`,
      [env.adminEmail.toLowerCase(), passwordHash, env.adminName]
    );

    for (const cfg of DEFAULT_AI_PROVIDERS) {
      await client.query(
        `INSERT INTO ai_provider_configs
          (provider, is_default, is_enabled, model_basic, model_advanced, temperature, max_tokens)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (provider) DO NOTHING`,
        [
          cfg.provider,
          cfg.is_default,
          cfg.is_enabled,
          cfg.model_basic,
          cfg.model_advanced,
          cfg.temperature,
          cfg.max_tokens,
        ]
      );
    }

    console.log(`[Seed] Admin (${env.adminEmail}) and AI provider defaults ensured.`);

    const sampleLaws = [
      {
        ref: '91-2015-qh13',
        number: '91/2015/QH13',
        title: 'Bộ luật Dân sự 2015',
        type: 'Bộ luật',
        agency: 'Quốc hội',
        eff_status: 1,
        effective_from: '2017-01-01',
        content_text: `Điều 385. Khái niệm hợp đồng
Hợp đồng là sự thỏa thuận giữa các bên về việc xác lập, thay đổi hoặc chấm dứt quyền, nghĩa vụ dân sự.
Điều 418. Thỏa thuận phạt vi phạm
1. Phạt vi phạm là sự thỏa thuận giữa các bên trong hợp đồng, theo đó bên vi phạm nghĩa vụ phải nộp một khoản tiền cho bên bị vi phạm.
2. Mức phạt vi phạm do các bên thỏa thuận, trừ trường hợp luật liên quan có quy định khác.`,
      },
      {
        ref: '36-2005-qh11',
        number: '36/2005/QH11',
        title: 'Luật Thương mại 2005',
        type: 'Luật',
        agency: 'Quốc hội',
        eff_status: 1,
        effective_from: '2006-01-01',
        content_text: `Điều 301. Mức phạt vi phạm
Mức phạt đối với vi phạm nghĩa vụ hợp đồng hoặc tổng mức phạt đối với nhiều vi phạm do các bên thoả thuận trong hợp đồng, nhưng không quá 8% giá trị phần nghĩa vụ hợp đồng bị vi phạm, trừ trường hợp quy định tại Điều 266 của Luật này.
Điều 302. Bồi thường thiệt hại
1. Bồi thường thiệt hại là việc bên vi phạm bồi thường những tổn thất do hành vi vi phạm hợp đồng gây ra cho bên bị vi phạm.`,
      },
      {
        ref: '68-2014-qh13',
        number: '68/2014/QH13',
        title: 'Luật Doanh nghiệp 2014 (Đã hết hiệu lực)',
        type: 'Luật',
        agency: 'Quốc hội',
        eff_status: 0,
        effective_from: '2015-07-01',
        content_text: `Điều 1. Phạm vi điều chỉnh
Văn bản này đã hết hiệu lực và được thay thế bởi Luật Doanh nghiệp số 59/2020/QH14.`,
      },
      {
        ref: '59-2020-qh14',
        number: '59/2020/QH14',
        title: 'Luật Doanh nghiệp 2020',
        type: 'Luật',
        agency: 'Quốc hội',
        eff_status: 1,
        effective_from: '2021-01-01',
        content_text: `Điều 1. Phạm vi điều chỉnh
Luật này quy định về việc thành lập, tổ chức quản lý, tổ chức lại, giải thể và hoạt động có liên quan của doanh nghiệp.
Điều 12. Người đại diện theo pháp luật của doanh nghiệp
1. Người đại diện theo pháp luật của doanh nghiệp là cá nhân đại diện cho doanh nghiệp thực hiện các quyền và nghĩa vụ phát sinh từ giao dịch của doanh nghiệp.`,
      },
    ];

    const insertedDocs = {};
    for (const law of sampleLaws) {
      const doc = await ingestLawDocument(law);
      insertedDocs[law.number] = doc;
    }

    // Seed sample consolidated_html, relation (59/2020/QH14 replaces 68/2014/QH13), and form
    if (insertedDocs['59/2020/QH14'] && insertedDocs['68/2014/QH13']) {
      await client.query(
        `UPDATE law_documents
         SET consolidated_html = COALESCE(NULLIF(consolidated_html, ''), html_content)
         WHERE id = $1`,
        [insertedDocs['59/2020/QH14'].id]
      );

      const relExists = await client.query(
        `SELECT 1 FROM law_relations WHERE source_doc_id = $1 AND target_doc_id = $2`,
        [insertedDocs['59/2020/QH14'].id, insertedDocs['68/2014/QH13'].id]
      );
      if (relExists.rowCount === 0) {
        await client.query(
          `INSERT INTO law_relations (source_doc_id, target_doc_id, kind, whole, effective_from)
           VALUES ($1, $2, 'replaces', TRUE, '2021-01-01')`,
          [insertedDocs['59/2020/QH14'].id, insertedDocs['68/2014/QH13'].id]
        );
      }

      const formExists = await client.query(
        `SELECT 1 FROM law_forms WHERE document_id = $1`,
        [insertedDocs['59/2020/QH14'].id]
      );
      if (formExists.rowCount === 0) {
        await client.query(
          `INSERT INTO law_forms (document_id, form_key, code, title, file_url)
           VALUES ($1, 'dn-01', 'Mẫu PL-01', 'Giấy đề nghị đăng ký doanh nghiệp', '')`,
          [insertedDocs['59/2020/QH14'].id]
        );
      }
    }
    console.log('[Seed] Sample law documents, relations & forms ensured.');
  } finally {
    client.release();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runSeed()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Seed] Failed:', err);
      process.exit(1);
    });
}
