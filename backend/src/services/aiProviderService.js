import { query } from '../config/db.js';
import { env } from '../config/env.js';
import { decryptSecret } from '../utils/crypto.js';
import { recordAiUsage } from './aiUsageService.js';

function getEnvFallbackKey(provider) {
  if (provider === 'gemini') return env.geminiApiKey;
  if (provider === 'claude') return env.anthropicApiKey;
  if (provider === 'openai') return env.openaiApiKey;
  return '';
}

export async function getProviderConfig(providerName = null) {
  let res;
  if (providerName) {
    res = await query(
      'SELECT * FROM ai_provider_configs WHERE provider = $1 LIMIT 1',
      [providerName]
    );
  } else {
    res = await query(
      `SELECT * FROM ai_provider_configs
       WHERE is_enabled = TRUE
       ORDER BY is_default DESC, updated_at DESC
       LIMIT 1`
    );
  }

  if (res.rowCount === 0) {
    throw new Error('No enabled AI provider configured. Please configure one in Admin Dashboard.');
  }

  const row = res.rows[0];
  let apiKey = '';
  if (row.api_key_encrypted) {
    try {
      apiKey = decryptSecret(row.api_key_encrypted) || '';
    } catch {
      apiKey = '';
    }
  }
  if (!apiKey) {
    apiKey = getEnvFallbackKey(row.provider);
  }

  return {
    provider: row.provider,
    is_default: row.is_default,
    is_enabled: row.is_enabled,
    model_basic: row.model_basic,
    model_advanced: row.model_advanced,
    apiKey,
    temperature: Number(row.temperature ?? 0.2),
    maxTokens: Number(row.max_tokens ?? 8192),
    extraConfig: row.extra_config || {},
  };
}

function selectModel(config, quality = 'basic') {
  return quality === 'advanced' ? config.model_advanced : config.model_basic;
}

export async function generateCompletion({
  provider = null,
  quality = 'basic',
  systemPrompt = '',
  messages = [],
  signal,
}) {
  const config = await getProviderConfig(provider);
  if (!config.apiKey) {
    throw new Error(`Missing API key for provider "${config.provider}". Configure it in Admin Dashboard.`);
  }
  const model = selectModel(config, quality);

  if (config.provider === 'gemini') {
    const res = await callGemini({ config, model, systemPrompt, messages, signal });
    return { ...res, provider: config.provider };
  }
  if (config.provider === 'claude') {
    const res = await callClaude({ config, model, systemPrompt, messages, signal });
    return { ...res, provider: config.provider };
  }
  if (config.provider === 'openai') {
    const res = await callOpenAI({ config, model, systemPrompt, messages, signal });
    return { ...res, provider: config.provider };
  }
  throw new Error(`Unsupported provider: ${config.provider}`);
}

export async function streamCompletion({
  provider = null,
  quality = 'basic',
  systemPrompt = '',
  messages = [],
  onChunk,
  signal,
  usageMeta = null,
}) {
  const config = await getProviderConfig(provider);
  if (!config.apiKey) {
    throw new Error(`Missing API key for provider "${config.provider}". Configure it in Admin Dashboard.`);
  }
  const model = selectModel(config, quality);

  let res;
  if (config.provider === 'gemini') {
    res = await streamGemini({ config, model, systemPrompt, messages, onChunk, signal });
  } else if (config.provider === 'claude') {
    res = await streamClaude({ config, model, systemPrompt, messages, onChunk, signal });
  } else if (config.provider === 'openai') {
    res = await streamOpenAI({ config, model, systemPrompt, messages, onChunk, signal });
  } else {
    throw new Error(`Unsupported provider: ${config.provider}`);
  }

  const inputChars = (systemPrompt || '').length + messages.reduce((acc, m) => acc + (m.content || '').length, 0);
  const outputChars = (res.text || '').length;
  const hasRealUsage = Boolean(res.usage && (res.usage.totalTokens > 0 || res.usage.promptTokens > 0));
  const promptTokens = hasRealUsage ? res.usage.promptTokens : Math.ceil(inputChars / 4);
  const completionTokens = hasRealUsage ? res.usage.completionTokens : Math.ceil(outputChars / 4);
  const totalTokens = hasRealUsage ? res.usage.totalTokens : promptTokens + completionTokens;

  await recordAiUsage({
    userId: usageMeta?.userId || null,
    provider: config.provider,
    model: res.model || model,
    feature: usageMeta?.feature || 'chat',
    quality,
    promptTokens,
    completionTokens,
    totalTokens,
    estimated: !hasRealUsage,
  });

  return { ...res, provider: config.provider, usage: { promptTokens, completionTokens, totalTokens, estimated: !hasRealUsage } };
}

export async function listProviderModels(providerName, apiKeyOverride = null) {
  const config = await getProviderConfig(providerName);
  const apiKey = apiKeyOverride?.trim() || config.apiKey;
  if (!apiKey) {
    throw new Error(`Missing API key for provider "${providerName}".`);
  }

  if (providerName === 'gemini') {
    const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(url);
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.message || `Gemini models error (${res.status})`);
    }
    return (data.models || [])
      .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
      .map((m) => ({
        value: String(m.name || '').replace(/^models\//, ''),
        label: m.displayName ? `${m.displayName} (${String(m.name || '').replace(/^models\//, '')})` : String(m.name || '').replace(/^models\//, ''),
      }))
      .filter((m) => m.value);
  }

  if (providerName === 'claude') {
    const res = await fetch('https://api.anthropic.com/v1/models', {
      headers: {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01',
      },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.message || `Claude models error (${res.status})`);
    }
    return (data.data || []).map((m) => ({
      value: m.id,
      label: m.display_name ? `${m.display_name} (${m.id})` : m.id,
    }));
  }

  if (providerName === 'openai') {
    const res = await fetch('https://api.openai.com/v1/models', {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.message || `OpenAI models error (${res.status})`);
    }
    return (data.data || [])
      .map((m) => String(m.id || ''))
      .filter(
        (id) =>
          /^(gpt-|o[1-9]|chatgpt-)/.test(id) &&
          !/(embedding|tts|whisper|dall-e|audio|realtime|transcribe|moderation)/i.test(id)
      )
      .sort()
      .map((id) => ({ value: id, label: id }));
  }

  throw new Error(`Unsupported provider: ${providerName}`);
}

export async function testProviderConnection(providerName, apiKeyOverride = null) {
  const config = await getProviderConfig(providerName);
  const effectiveKey = apiKeyOverride?.trim() || config.apiKey;
  if (!effectiveKey) {
    throw new Error(`Missing API key for provider "${config.provider}".`);
  }

  const effectiveConfig = { ...config, apiKey: effectiveKey };
  const model = selectModel(effectiveConfig, 'basic');
  const systemPrompt = 'You are a health check assistant.';
  const messages = [{ role: 'user', content: 'Reply with OK in one word.' }];

  let result;
  if (effectiveConfig.provider === 'gemini') {
    result = await callGemini({ config: effectiveConfig, model, systemPrompt, messages });
  } else if (effectiveConfig.provider === 'claude') {
    result = await callClaude({ config: effectiveConfig, model, systemPrompt, messages });
  } else if (effectiveConfig.provider === 'openai') {
    result = await callOpenAI({ config: effectiveConfig, model, systemPrompt, messages });
  } else {
    throw new Error(`Unsupported provider: ${effectiveConfig.provider}`);
  }

  const models = await listProviderModels(providerName, effectiveKey).catch(() => []);
  return { ok: true, provider: providerName, sample: result.text.slice(0, 100), models };
}

async function callGemini({ config, model, systemPrompt, messages, signal }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(config.apiKey)}`;
  const body = {
    ...(systemPrompt ? { systemInstruction: { parts: [{ text: systemPrompt }] } } : {}),
    contents: messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    })),
    generationConfig: {
      temperature: config.temperature,
      maxOutputTokens: config.maxTokens,
    },
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || `Gemini API error (${res.status})`);
  }
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  return { text, model };
}

async function streamGemini({ config, model, systemPrompt, messages, onChunk, signal }) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(config.apiKey)}`;
  const body = {
    ...(systemPrompt ? { systemInstruction: { parts: [{ text: systemPrompt }] } } : {}),
    contents: messages.map((m) => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }],
    })),
    generationConfig: {
      temperature: config.temperature,
      maxOutputTokens: config.maxTokens,
    },
  };

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini stream error (${res.status}): ${errText.slice(0, 300)}`);
  }

  let fullText = '';
  let usage = null;
  await parseSseStream(res.body, (dataStr) => {
    try {
      const json = JSON.parse(dataStr);
      const delta = json?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
      if (delta) {
        fullText += delta;
        onChunk?.(delta);
      }
      if (json?.usageMetadata) {
        usage = {
          promptTokens: Number(json.usageMetadata.promptTokenCount || 0),
          completionTokens: Number(json.usageMetadata.candidatesTokenCount || 0),
          totalTokens: Number(json.usageMetadata.totalTokenCount || 0),
        };
      }
    } catch {
      // ignore partial non-json frames
    }
  });

  return { text: fullText, model, usage };
}

async function callClaude({ config, model, systemPrompt, messages, signal }) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': config.apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      max_tokens: config.maxTokens,
      temperature: config.temperature,
      ...(systemPrompt ? { system: systemPrompt } : {}),
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
    }),
    signal,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || `Claude API error (${res.status})`);
  }
  const text = data?.content?.map((c) => c.text || '').join('') || '';
  return { text, model };
}

async function streamClaude({ config, model, systemPrompt, messages, onChunk, signal }) {
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': config.apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model,
      stream: true,
      max_tokens: config.maxTokens,
      temperature: config.temperature,
      ...(systemPrompt ? { system: systemPrompt } : {}),
      messages: messages.map((m) => ({ role: m.role, content: m.content })),
    }),
    signal,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Claude stream error (${res.status}): ${errText.slice(0, 300)}`);
  }

  let fullText = '';
  let inputTokens = 0;
  let outputTokens = 0;
  await parseSseStream(res.body, (dataStr) => {
    try {
      const json = JSON.parse(dataStr);
      if (json.type === 'message_start' && json.message?.usage?.input_tokens) {
        inputTokens = Number(json.message.usage.input_tokens);
      }
      if (json.type === 'message_delta' && json.usage?.output_tokens) {
        outputTokens = Number(json.usage.output_tokens);
      }
      if (json.type === 'content_block_delta' && json.delta?.text) {
        fullText += json.delta.text;
        onChunk?.(json.delta.text);
      }
    } catch {
      // ignore
    }
  });

  const usage =
    inputTokens > 0 || outputTokens > 0
      ? { promptTokens: inputTokens, completionTokens: outputTokens, totalTokens: inputTokens + outputTokens }
      : null;

  return { text: fullText, model, usage };
}

async function callOpenAI({ config, model, systemPrompt, messages, signal }) {
  const apiMessages = [
    ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
    ...messages.map((m) => ({ role: m.role, content: m.content })),
  ];

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model,
      temperature: config.temperature,
      max_tokens: config.maxTokens,
      messages: apiMessages,
    }),
    signal,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || `OpenAI API error (${res.status})`);
  }
  const text = data?.choices?.[0]?.message?.content || '';
  return { text, model };
}

async function streamOpenAI({ config, model, systemPrompt, messages, onChunk, signal }) {
  const apiMessages = [
    ...(systemPrompt ? [{ role: 'system', content: systemPrompt }] : []),
    ...messages.map((m) => ({ role: m.role, content: m.content })),
  ];

  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model,
      stream: true,
      stream_options: { include_usage: true },
      temperature: config.temperature,
      max_tokens: config.maxTokens,
      messages: apiMessages,
    }),
    signal,
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`OpenAI stream error (${res.status}): ${errText.slice(0, 300)}`);
  }

  let fullText = '';
  let usage = null;
  await parseSseStream(res.body, (dataStr) => {
    if (dataStr === '[DONE]') return;
    try {
      const json = JSON.parse(dataStr);
      const delta = json?.choices?.[0]?.delta?.content || '';
      if (delta) {
        fullText += delta;
        onChunk?.(delta);
      }
      if (json?.usage) {
        usage = {
          promptTokens: Number(json.usage.prompt_tokens || 0),
          completionTokens: Number(json.usage.completion_tokens || 0),
          totalTokens: Number(json.usage.total_tokens || 0),
        };
      }
    } catch {
      // ignore
    }
  });

  return { text: fullText, model, usage };
}

async function parseSseStream(readableStream, onData) {
  if (!readableStream) return;
  const reader = readableStream.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || '';

    for (const line of lines) {
      if (line.startsWith('data:')) {
        const dataStr = line.slice(5).trim();
        if (dataStr) onData(dataStr);
      }
    }
  }
}
