export type Category = 'TIU' | 'TWK' | 'TKP';

export interface DriveInputLink {
  label?: string;
  url: string;
}

export interface DriveSourceDigest {
  label: string;
  url: string;
  resourceType: 'folder' | 'document' | 'file' | 'unknown';
  status: 'fetched' | 'metadata_only' | 'rejected';
  filesFound: string[];
  excerpt: string;
}

export interface GeneratedQuestionOption {
  text: string;
  score: number;
  reason?: string;
}

export interface GeneratedQuestion {
  id: string;
  category: Category;
  topic: string;
  question: string;
  options: GeneratedQuestionOption[];
  correctIndex: number;
  explanation: string;
}

export interface RegenerateResult {
  questions: GeneratedQuestion[];
  sources: DriveSourceDigest[];
  generatedAt: string;
  model: string;
}

const ALLOWED_DRIVE_HOSTS = new Set(['drive.google.com', 'docs.google.com']);
const ID_PATTERN = /^[a-zA-Z0-9_-]{8,120}$/;

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseSafeDriveUrl(rawUrl: string): {
  valid: boolean;
  safeUrl?: string;
  kind?: 'folder' | 'document' | 'file';
  id?: string;
} {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return { valid: false };
    if (!ALLOWED_DRIVE_HOSTS.has(parsed.hostname.toLowerCase())) return { valid: false };

    const folderMatch = parsed.pathname.match(/\/folders\/([a-zA-Z0-9_-]+)/);
    if (folderMatch && ID_PATTERN.test(folderMatch[1])) {
      return {
        valid: true,
        safeUrl: `https://drive.google.com/drive/folders/${folderMatch[1]}`,
        kind: 'folder',
        id: folderMatch[1],
      };
    }

    const docMatch = parsed.pathname.match(/\/document\/d\/([a-zA-Z0-9_-]+)/);
    if (docMatch && ID_PATTERN.test(docMatch[1])) {
      return {
        valid: true,
        safeUrl: `https://docs.google.com/document/d/${docMatch[1]}/edit`,
        kind: 'document',
        id: docMatch[1],
      };
    }

    const fileMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (fileMatch && ID_PATTERN.test(fileMatch[1])) {
      return {
        valid: true,
        safeUrl: `https://drive.google.com/file/d/${fileMatch[1]}/view`,
        kind: 'file',
        id: fileMatch[1],
      };
    }

    const idParam = parsed.searchParams.get('id');
    if (idParam && ID_PATTERN.test(idParam)) {
      return {
        valid: true,
        safeUrl: `https://drive.google.com/file/d/${idParam}/view`,
        kind: 'file',
        id: idParam,
      };
    }

    return { valid: false };
  } catch {
    return { valid: false };
  }
}

async function fetchTextWithTimeout(url: string, timeoutMs = 3000): Promise<string | null> {
  try {
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      signal: AbortSignal.timeout(timeoutMs),
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; SiapCPNS/1.0)',
        Accept: 'text/html,text/plain;q=0.9',
      },
    });
    if (!res.ok) return null;
    // Verify final URL after redirect remains on Google domains
    const finalHost = new URL(res.url).hostname.toLowerCase();
    if (!finalHost.endsWith('.google.com') && finalHost !== 'google.com') {
      return null;
    }
    const text = await res.text();
    return text.slice(0, 120000);
  } catch {
    return null;
  }
}

async function scrapePublicDriveSource(input: DriveInputLink): Promise<DriveSourceDigest> {
  const parsed = parseSafeDriveUrl(input.url);
  const label = (input.label || 'Referensi Google Drive').trim().slice(0, 120);

  if (!parsed.valid || !parsed.id || !parsed.kind || !parsed.safeUrl) {
    return {
      label,
      url: input.url,
      resourceType: 'unknown',
      status: 'rejected',
      filesFound: [],
      excerpt: '',
    };
  }

  if (parsed.kind === 'folder') {
    const embedUrl = `https://drive.google.com/embeddedfolderview?id=${parsed.id}#list`;
    const html = await fetchTextWithTimeout(embedUrl);
    const filesFound: string[] = [];

    if (html) {
      const titleMatches = [...html.matchAll(/class="flip-entry-title"[^>]*>([^<]+)</g)];
      for (const m of titleMatches) {
        const clean = decodeHtmlEntities(m[1]);
        if (clean && !filesFound.includes(clean)) {
          filesFound.push(clean);
        }
      }
      if (filesFound.length === 0) {
        const pageTitle = html.match(/<title>([^<]+)<\/title>/i);
        if (pageTitle?.[1]) {
          filesFound.push(decodeHtmlEntities(pageTitle[1]));
        }
      }
    }

    if (filesFound.length === 0) {
      const folderHtml = await fetchTextWithTimeout(parsed.safeUrl);
      if (folderHtml) {
        const pageTitle = folderHtml.match(/<title>([^<]+)<\/title>/i);
        if (pageTitle?.[1]) {
          filesFound.push(decodeHtmlEntities(pageTitle[1].replace(' - Google Drive', '')));
        }
      }
    }

    return {
      label,
      url: parsed.safeUrl,
      resourceType: 'folder',
      status: filesFound.length > 0 ? 'fetched' : 'metadata_only',
      filesFound: filesFound.slice(0, 25),
      excerpt:
        filesFound.length > 0
          ? `Daftar materi dalam folder: ${filesFound.slice(0, 20).join('; ')}`
          : `Folder referensi ${label} (ID: ${parsed.id})`,
    };
  }

  if (parsed.kind === 'document') {
    const exportUrl = `https://docs.google.com/document/d/${parsed.id}/export?format=txt`;
    const docText = await fetchTextWithTimeout(exportUrl);
    const cleaned = docText ? docText.replace(/\s+/g, ' ').trim().slice(0, 1800) : '';
    return {
      label,
      url: parsed.safeUrl,
      resourceType: 'document',
      status: cleaned ? 'fetched' : 'metadata_only',
      filesFound: [label],
      excerpt: cleaned || `Dokumen Google Docs: ${label}`,
    };
  }

  const fileHtml = await fetchTextWithTimeout(parsed.safeUrl);
  let title = label;
  if (fileHtml) {
    const m = fileHtml.match(/<title>([^<]+)<\/title>/i);
    if (m?.[1]) {
      title = decodeHtmlEntities(m[1].replace(' - Google Drive', ''));
    }
  }
  return {
    label,
    url: parsed.safeUrl,
    resourceType: 'file',
    status: fileHtml ? 'fetched' : 'metadata_only',
    filesFound: [title],
    excerpt: `Berkas referensi: ${title}`,
  };
}

const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';

export function extractJsonPayload(rawText: string): unknown {
  const trimmed = rawText.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/i);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;

  try {
    return JSON.parse(candidate);
  } catch {
    // Try extracting the outermost JSON object or array if model added prose around JSON
    const firstObj = candidate.indexOf('{');
    const lastObj = candidate.lastIndexOf('}');
    const firstArr = candidate.indexOf('[');
    const lastArr = candidate.lastIndexOf(']');

    if (firstObj !== -1 && lastObj > firstObj && (firstArr === -1 || firstObj < firstArr)) {
      return JSON.parse(candidate.slice(firstObj, lastObj + 1));
    }
    if (firstArr !== -1 && lastArr > firstArr) {
      return JSON.parse(candidate.slice(firstArr, lastArr + 1));
    }
    throw new Error('Respons AI tidak mengandung format JSON yang valid.');
  }
}

function buildCategoryPrompt(
  category: Category,
  contextSummary: string,
  count = 15,
  batchIndex = 1
): string {
  const sharedContext = `Referensi Materi Google Drive CPNS:\n${contextSummary}\n`;
  const tiuFocusByBatch = [
    'Fokus utama: Analogi verbal, silogisme logika, dan penalaran analitis.',
    'Fokus utama: Deret angka/huruf, berhitung cepat, dan pecahan/persentase.',
    'Fokus utama: Perbandingan kuantitatif, aritmatika sosial, dan soal cerita jarak/waktu/kecepatan.',
  ];
  const twkFocusByBatch = [
    'Fokus utama: Pengamalan Pancasila, UUD 1945 (pasal dan amandemen), serta NKRI.',
    'Fokus utama: Nasionalisme, Bela Negara, Integritas ASN, dan Bhinneka Tunggal Ika.',
    'Fokus utama: Bahasa Indonesia baku (EYD V, kalimat efektif) dan tata kelola pemerintahan.',
  ];
  const tkpFocusByBatch = [
    'Fokus utama: Pelayanan Publik dan Profesionalisme kerja ASN.',
    'Fokus utama: Jejaring Kerja dan Sosial Budaya di lingkungan instansi.',
    'Fokus utama: Teknologi Informasi & Komunikasi (TIK) dan Anti Radikalisme.',
  ];
  const focusIdx = Math.max(0, Math.min(2, batchIndex - 1));

  if (category === 'TIU') {
    return `${sharedContext}
Buatlah TEPAT ${count} soal baru Tes Intelegensi Umum (TIU) CPNS SKD standar CAT BKN berdasarkan materi Drive di atas (Paket #${batchIndex}).
${count < 15 ? tiuFocusByBatch[focusIdx] : 'Cakup analogi, silogisme, analitis, deret, perbandingan kuantitatif, dan aritmatika.'}
Aturan ketat:
1. Setiap soal memiliki TEPAT 5 opsi jawaban (indeks 0..4).
2. Tepat 1 opsi benar bernilai score = 5 dan 4 opsi lain bernilai score = 0.
3. correctIndex harus sama dengan indeks opsi yang bernilai 5.
4. Sertakan explanation ringkas namun jelas langkah perhitungannya.
5. Keluarkan HANYA JSON object valid tanpa teks tambahan dengan format persis:
{"questions":[{"topic":"...","question":"...","options":[{"text":"...","score":5},{"text":"...","score":0},{"text":"...","score":0},{"text":"...","score":0},{"text":"...","score":0}],"correctIndex":0,"explanation":"..."}]}`;
  }

  if (category === 'TWK') {
    return `${sharedContext}
Buatlah TEPAT ${count} soal baru Tes Wawasan Kebangsaan (TWK) CPNS SKD standar CAT BKN berdasarkan materi Drive di atas (Paket #${batchIndex}).
${count < 15 ? twkFocusByBatch[focusIdx] : 'Cakup Nasionalisme, Integritas, Bela Negara, Pilar Negara, dan Bahasa Indonesia baku.'}
Aturan ketat:
1. Soal berbentuk studi kasus penalaran kebangsaan (HOTS).
2. Setiap soal memiliki TEPAT 5 opsi jawaban (indeks 0..4).
3. Tepat 1 opsi benar bernilai score = 5 dan 4 opsi lain bernilai score = 0.
4. correctIndex harus sama dengan indeks opsi yang bernilai 5.
5. Sertakan explanation ringkas mengacu pada pasal UUD 1945, sila Pancasila, atau kaidah EYD V.
6. Keluarkan HANYA JSON object valid tanpa teks tambahan dengan format persis:
{"questions":[{"topic":"...","question":"...","options":[{"text":"...","score":5},{"text":"...","score":0},{"text":"...","score":0},{"text":"...","score":0},{"text":"...","score":0}],"correctIndex":0,"explanation":"..."}]}`;
  }

  return `${sharedContext}
Buatlah TEPAT ${count} soal baru Tes Karakteristik Pribadi (TKP) CPNS SKD standar CAT BKN berdasarkan materi Drive di atas (Paket #${batchIndex}).
${count < 15 ? tkpFocusByBatch[focusIdx] : 'Cakup Pelayanan Publik, Jejaring Kerja, Sosial Budaya, TIK, Profesionalisme, dan Anti Radikalisme.'}
Aturan ketat:
1. Soal berupa skenario situasi kerja ASN realistis dan padat.
2. Setiap soal memiliki TEPAT 5 opsi jawaban dengan rentang skor UNIK 5, 4, 3, 2, dan 1 (tidak boleh ada 0 atau skor kembar).
3. WAJIB isi properti "reason" ringkas (maksimal 12 kata) pada setiap opsi A–E sesuai skornya.
4. correctIndex harus menunjuk ke indeks opsi yang memiliki score = 5.
5. Sertakan explanation singkat 1 kalimat prinsip perilaku ASN terbaik.
6. Keluarkan HANYA JSON object valid tanpa teks tambahan dengan format persis:
{"questions":[{"topic":"...","question":"...","options":[{"text":"...","score":5,"reason":"..."},{"text":"...","score":4,"reason":"..."},{"text":"...","score":3,"reason":"..."},{"text":"...","score":2,"reason":"..."},{"text":"...","score":1,"reason":"..."}],"correctIndex":0,"explanation":"..."}]}`;
}

function normalizeBatchQuestions(
  rawPayload: unknown,
  category: Category,
  expectedCount = 15,
  batchIndex = 1
): GeneratedQuestion[] {
  const rawList = Array.isArray(rawPayload)
    ? rawPayload
    : rawPayload && typeof rawPayload === 'object' && Array.isArray((rawPayload as any).questions)
      ? (rawPayload as any).questions
      : rawPayload && typeof rawPayload === 'object' && Array.isArray((rawPayload as any).items)
        ? (rawPayload as any).items
        : null;

  if (!Array.isArray(rawList)) {
    throw new Error(`Respons OpenRouter untuk kategori ${category} tidak berisi daftar soal JSON.`);
  }

  const nonce = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;

  return rawList.slice(0, expectedCount).map((item: any, idx: number) => {
    const rawOptions = Array.isArray(item?.options) ? item.options.slice(0, 5) : [];
    while (rawOptions.length < 5) {
      rawOptions.push({ text: `Pilihan ${rawOptions.length + 1}`, score: category === 'TKP' ? 1 : 0 });
    }

    let options: GeneratedQuestionOption[];
    let correctIndex: number;

    if (category === 'TKP') {
      const used = new Set<number>();
      const fallbackScores = [5, 4, 3, 2, 1];
      options = rawOptions.map((o: any, oIdx: number) => {
        let s = Number(o?.score);
        if (!Number.isInteger(s) || s < 1 || s > 5 || used.has(s)) {
          s = fallbackScores.find((fs) => !used.has(fs)) ?? 1;
        }
        used.add(s);
        return {
          text: String(o?.text || `Opsi ${oIdx + 1}`).trim(),
          score: s,
          reason: String(o?.reason || `Skor ${s}: Evaluasi kesesuaian sikap dengan nilai dasar ASN.`).trim(),
        };
      });
      correctIndex = options.reduce((best, o, i, arr) => (o.score > arr[best].score ? i : best), 0);
    } else {
      let cIdx = Number(item?.correctIndex);
      if (!Number.isInteger(cIdx) || cIdx < 0 || cIdx >= 5) {
        cIdx = rawOptions.findIndex((o: any) => Number(o?.score) === 5);
        if (cIdx < 0) cIdx = 0;
      }
      correctIndex = cIdx;
      options = rawOptions.map((o: any, oIdx: number) => ({
        text: String(o?.text || `Opsi ${oIdx + 1}`).trim(),
        score: oIdx === correctIndex ? 5 : 0,
      }));
    }

    return {
      id: `${category.toLowerCase()}-ai-${nonce}-b${batchIndex}-${idx + 1}`,
      category,
      topic: String(item?.topic || category).trim(),
      question: String(item?.question || `Soal ${category} #${idx + 1}`).trim(),
      options,
      correctIndex,
      explanation: String(item?.explanation || 'Pembahasan sesuai kisi-kisi resmi SKD CAT BKN.').trim(),
    };
  });
}

export function getCandidateModels(): string[] {
  const envModel = process.env.OPENROUTER_MODEL?.trim();
  const defaults = [
    'google/gemini-3.5-flash-lite',
    'google/gemini-2.5-flash-lite',
    'openai/gpt-4o-mini',
    'openrouter/free',
  ];
  const list = envModel ? [envModel, ...defaults] : defaults;
  return [...new Set(list)];
}

export function formatAiServiceError(err: unknown): { statusCode: number; message: string } {
  const statusFromErr = Number((err as { statusCode?: number })?.statusCode ?? 0);
  const raw = err instanceof Error ? err.message : String(err);

  if (
    raw.includes('OPENROUTER_API_KEY') ||
    statusFromErr === 401 ||
    raw.includes('No auth credentials') ||
    raw.includes('User not found')
  ) {
    return {
      statusCode: 503,
      message:
        'OPENROUTER_API_KEY belum terpasang atau tidak valid di server. Tambahkan API key dari openrouter.ai/keys ke Environment Variables.',
    };
  }
  if (statusFromErr === 402 || raw.includes('insufficient credits') || raw.includes('Payment Required')) {
    return {
      statusCode: 402,
      message:
        'Saldo kredit OpenRouter tidak mencukupi dan model gratis sedang sibuk. Atur OPENROUTER_MODEL=openrouter/free atau isi kredit di openrouter.ai.',
    };
  }
  if (statusFromErr === 429 || raw.includes('429') || raw.includes('rate limit') || raw.includes('Rate limit')) {
    return {
      statusCode: 429,
      message:
        'Batas permintaan sementara OpenRouter API (429) tercapai. Tunggu beberapa saat lalu coba klik Generate Soal lagi.',
    };
  }
  if (
    statusFromErr === 502 ||
    statusFromErr === 503 ||
    statusFromErr === 504 ||
    raw.includes('TimeoutError') ||
    raw.includes('aborted')
  ) {
    return {
      statusCode: 503,
      message:
        'Server OpenRouter API sedang sibuk sementara. Silakan klik Generate Soal kembali beberapa saat lagi.',
    };
  }
  return {
    statusCode: statusFromErr >= 400 && statusFromErr < 500 ? statusFromErr : 400,
    message: raw.length > 260 ? `${raw.slice(0, 260)}...` : raw,
  };
}

function isModelFallbackError(err: unknown): { shouldRetry: boolean; delayMs: number } {
  const statusCode = Number((err as { statusCode?: number })?.statusCode ?? 0);
  const msg = err instanceof Error ? err.message : String(err);
  if (statusCode === 402 || statusCode === 404 || msg.includes('No endpoints found')) {
    return { shouldRetry: true, delayMs: 0 };
  }
  if (
    statusCode === 429 ||
    statusCode === 502 ||
    statusCode === 503 ||
    statusCode === 504 ||
    msg.includes('TimeoutError') ||
    msg.includes('aborted')
  ) {
    return { shouldRetry: true, delayMs: 250 };
  }
  return { shouldRetry: false, delayMs: 0 };
}

function getOpenRouterApiKey(): string {
  const apiKey = process.env.OPENROUTER_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      'OPENROUTER_API_KEY belum tersedia di environment server. Tambahkan secret OPENROUTER_API_KEY dari openrouter.ai/keys.'
    );
  }
  return apiKey;
}

async function callRewindDirectChat(params: {
  apiKey: string;
  model: string;
  systemInstruction: string;
  userPrompt: string;
  useJsonFormat?: boolean;
}): Promise<string> {
  const rewindUrl = process.env.REWIND_API_URL || 'https://api.rewind.ai/v1/chat/completions';
  const body: Record<string, unknown> = {
    model: params.model || 'rewind-chat',
    messages: [
      { role: 'system', content: params.systemInstruction },
      { role: 'user', content: params.userPrompt },
    ],
    temperature: 0.4,
  };
  if (params.useJsonFormat) {
    body.response_format = { type: 'json_object' };
  }

  const res = await fetch(rewindUrl, {
    method: 'POST',
    signal: AbortSignal.timeout(9000),
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    const err = new Error(errText || `Rewind AI API error (${res.status})`) as Error & { statusCode?: number };
    err.statusCode = res.status;
    throw err;
  }

  const data = (await res.json()) as any;
  if (data?.error) {
    const err = new Error(data.error.message || 'Rewind AI API error') as Error & { statusCode?: number };
    err.statusCode = Number(data.error.code) || 502;
    throw err;
  }
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('Rewind AI mengembalikan respons kosong.');
  }
  return content;
}

async function callQwenDirectChat(params: {
  apiKey: string;
  model: string;
  systemInstruction: string;
  userPrompt: string;
  useJsonFormat?: boolean;
}): Promise<string> {
  const qwenUrl = process.env.QWEN_API_URL || 'https://dashscope-intl.aliyuncs.com/compatible-mode/v1/chat/completions';
  const body: Record<string, unknown> = {
    model: params.model || 'qwen-turbo',
    messages: [
      { role: 'system', content: params.systemInstruction },
      { role: 'user', content: params.userPrompt },
    ],
    temperature: 0.4,
  };
  if (params.useJsonFormat) {
    body.response_format = { type: 'json_object' };
  }

  const res = await fetch(qwenUrl, {
    method: 'POST',
    signal: AbortSignal.timeout(9000),
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    const err = new Error(errText || `Qwen API error (${res.status})`) as Error & { statusCode?: number };
    err.statusCode = res.status;
    throw err;
  }

  const data = (await res.json()) as any;
  if (data?.error) {
    const err = new Error(data.error.message || 'Qwen API error') as Error & { statusCode?: number };
    err.statusCode = Number(data.error.code) || 502;
    throw err;
  }
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('Qwen AI mengembalikan respons kosong.');
  }
  return content;
}

async function callOpenRouterChat(params: {
  apiKey: string;
  model: string;
  systemInstruction: string;
  userPrompt: string;
  useJsonFormat?: boolean;
}): Promise<string> {
  const referer = process.env.URL || process.env.APP_URL || 'https://siapcpns.netlify.app';
  const body: Record<string, unknown> = {
    model: params.model,
    messages: [
      { role: 'system', content: params.systemInstruction },
      { role: 'user', content: params.userPrompt },
    ],
    temperature: 0.4,
  };

  if (params.useJsonFormat) {
    body.response_format = { type: 'json_object' };
  }

  const res = await fetch(OPENROUTER_API_URL, {
    method: 'POST',
    signal: AbortSignal.timeout(8500),
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      'Content-Type': 'application/json',
      'HTTP-Referer': referer,
      'X-Title': 'SiapCPNS',
    },
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    // Some OpenRouter models return 400 when response_format is unsupported; retry same model once without it
    if (res.status === 400 && params.useJsonFormat && /response_format|json_object/i.test(errText)) {
      return callOpenRouterChat({ ...params, useJsonFormat: false });
    }
    const err = new Error(errText || `OpenRouter API error (${res.status})`) as Error & {
      statusCode?: number;
    };
    err.statusCode = res.status;
    throw err;
  }

  const data = (await res.json()) as any;
  if (data?.error) {
    const err = new Error(data.error.message || 'OpenRouter API error') as Error & {
      statusCode?: number;
    };
    err.statusCode = Number(data.error.code) || 502;
    throw err;
  }
  const content = data?.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('OpenRouter mengembalikan respons kosong.');
  }
  return content;
}

export async function digestDriveSources(driveLinks: DriveInputLink[]): Promise<{
  sources: DriveSourceDigest[];
  contextSummary: string;
}> {
  const validInputs = Array.isArray(driveLinks) ? driveLinks.slice(0, 12) : [];
  const sources = await Promise.all(validInputs.map((link) => scrapePublicDriveSource(link)));
  const acceptedSources = sources.filter((s) => s.status !== 'rejected');

  if (acceptedSources.length === 0) {
    throw new Error('Tidak ada tautan Google Drive yang valid untuk diproses.');
  }

  const contextSummary = acceptedSources
    .map((s, idx) => `${idx + 1}. ${s.label} (${s.url})\n   Ringkasan: ${s.excerpt}`)
    .join('\n')
    .slice(0, 6000);

  return { sources, contextSummary };
}

async function generateCategoryWithFallback(
  apiKey: string,
  category: Category,
  contextSummary: string,
  count: number,
  batchIndex: number
): Promise<{ modelUsed: string; items: GeneratedQuestion[] }> {
  const modelsToTry = getCandidateModels();
  let lastErr: unknown;

  for (let attempt = 0; attempt < modelsToTry.length; attempt++) {
    const targetModel = modelsToTry[attempt];
    try {
      const rawText = await callOpenRouterChat({
        apiKey,
        model: targetModel,
        systemInstruction:
          'Anda penyusun soal CAT BKN CPNS SKD profesional. Keluarkan HANYA JSON valid sesuai skema yang diminta.',
        userPrompt: buildCategoryPrompt(category, contextSummary, count, batchIndex),
        useJsonFormat: true,
      });

      const parsed = extractJsonPayload(rawText);
      return {
        modelUsed: targetModel,
        items: normalizeBatchQuestions(parsed, category, count, batchIndex),
      };
    } catch (err) {
      lastErr = err;
      const { shouldRetry, delayMs } = isModelFallbackError(err);
      if (!shouldRetry || attempt === modelsToTry.length - 1) {
        break;
      }
      if (delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }

  // Fallback to direct Qwen API if OpenRouter models fail or are busy
  const qwenKey = process.env.QWEN_API_KEY?.trim() || apiKey;
  const qwenModels = ['qwen-max', 'qwen-plus', 'qwen-turbo'];
  for (const qModel of qwenModels) {
    try {
      const rawText = await callQwenDirectChat({
        apiKey: qwenKey,
        model: qModel,
        systemInstruction:
          'Anda penyusun soal CAT BKN CPNS SKD profesional. Keluarkan HANYA JSON valid sesuai skema yang diminta.',
        userPrompt: buildCategoryPrompt(category, contextSummary, count, batchIndex),
        useJsonFormat: true,
      });
      const parsed = extractJsonPayload(rawText);
      return {
        modelUsed: `qwen-fallback/${qModel}`,
        items: normalizeBatchQuestions(parsed, category, count, batchIndex),
      };
    } catch (qErr) {
      lastErr = qErr;
    }
  }

  // Fallback to Rewind AI if Qwen also fails or is busy
  const rewindKey = process.env.REWIND_API_KEY?.trim() || apiKey;
  const rewindModels = ['rewind-chat', 'rewind-pro'];
  for (const rModel of rewindModels) {
    try {
      const rawText = await callRewindDirectChat({
        apiKey: rewindKey,
        model: rModel,
        systemInstruction:
          'Anda penyusun soal CAT BKN CPNS SKD profesional. Keluarkan HANYA JSON valid sesuai skema yang diminta.',
        userPrompt: buildCategoryPrompt(category, contextSummary, count, batchIndex),
        useJsonFormat: true,
      });
      const parsed = extractJsonPayload(rawText);
      return {
        modelUsed: `rewind-fallback/${rModel}`,
        items: normalizeBatchQuestions(parsed, category, count, batchIndex),
      };
    } catch (rErr) {
      lastErr = rErr;
    }
  }

  throw lastErr;
}

export async function regenerateQuestionBatch(params: {
  driveLinks: DriveInputLink[];
  category: Category;
  count?: number;
  batchIndex?: number;
  contextSummary?: string;
}): Promise<{
  questions: GeneratedQuestion[];
  sources?: DriveSourceDigest[];
  generatedAt: string;
  model: string;
}> {
  const apiKey = getOpenRouterApiKey();
  const safeCount = Math.max(1, Math.min(15, Number(params.count) || 5));
  const safeBatch = Math.max(1, Math.min(5, Number(params.batchIndex) || 1));

  let contextSummary = typeof params.contextSummary === 'string' ? params.contextSummary.trim().slice(0, 6000) : '';
  let sources: DriveSourceDigest[] | undefined;

  if (!contextSummary) {
    const digested = await digestDriveSources(params.driveLinks);
    contextSummary = digested.contextSummary;
    sources = digested.sources;
  }

  const batch = await generateCategoryWithFallback(apiKey, params.category, contextSummary, safeCount, safeBatch);
  return {
    questions: batch.items,
    sources,
    generatedAt: new Date().toISOString(),
    model: batch.modelUsed,
  };
}

export async function regenerateQuestionsFromDrive(
  driveLinks: DriveInputLink[]
): Promise<RegenerateResult> {
  const apiKey = getOpenRouterApiKey();
  const { sources, contextSummary } = await digestDriveSources(driveLinks);
  const categories: Category[] = ['TIU', 'TWK', 'TKP'];

  const batches = await Promise.all(
    categories.map((cat) => generateCategoryWithFallback(apiKey, cat, contextSummary, 15, 1))
  );
  const questions = [...batches[0].items, ...batches[1].items, ...batches[2].items];
  const model = batches[0]?.modelUsed || getCandidateModels()[0];

  return {
    questions,
    sources,
    generatedAt: new Date().toISOString(),
    model,
  };
}

export async function handleRegeneratePayload(payload: any): Promise<unknown> {
  const driveLinks = Array.isArray(payload?.driveLinks) ? payload.driveLinks : [];

  if (payload?.action === 'digest') {
    return digestDriveSources(driveLinks);
  }

  if (payload?.category === 'TIU' || payload?.category === 'TWK' || payload?.category === 'TKP') {
    return regenerateQuestionBatch({
      driveLinks,
      category: payload.category,
      count: payload.count,
      batchIndex: payload.batchIndex,
      contextSummary: payload.contextSummary,
    });
  }

  return regenerateQuestionsFromDrive(driveLinks);
}

export interface DriveVerificationResult {
  accepted: boolean;
  normalizedUrl: string;
  suggestedLabel: string;
  detectedTopics: string[];
  reason: string;
  source: DriveSourceDigest;
}

export async function verifyDriveCpnsMaterial(input: DriveInputLink): Promise<DriveVerificationResult> {
  const parsed = parseSafeDriveUrl(input.url);
  if (!parsed.valid || !parsed.safeUrl) {
    return {
      accepted: false,
      normalizedUrl: input.url.trim(),
      suggestedLabel: input.label?.trim() || 'Referensi Drive',
      detectedTopics: [],
      reason: 'Tautan ditolak: URL harus menggunakan HTTPS dan berasal dari drive.google.com atau docs.google.com.',
      source: {
        label: input.label?.trim() || 'Referensi Drive',
        url: input.url,
        resourceType: 'unknown',
        status: 'rejected',
        filesFound: [],
        excerpt: '',
      },
    };
  }

  const source = await scrapePublicDriveSource({ label: input.label, url: parsed.safeUrl });

  if (source.status !== 'fetched' || (source.filesFound.length === 0 && !source.excerpt)) {
    return {
      accepted: false,
      normalizedUrl: parsed.safeUrl,
      suggestedLabel: input.label?.trim() || 'Referensi Drive',
      detectedTopics: [],
      reason:
        'Tautan ditolak: isi folder atau dokumen Google Drive tidak dapat dibaca secara publik atau kosong. Pastikan izin berbagi disetel ke "Siapa saja yang memiliki tautan".',
      source,
    };
  }

  const apiKey = getOpenRouterApiKey();

  const prompt = `Analisis hasil pemindaian nyata dari tautan Google Drive berikut untuk menentukan apakah benar-benar berisi materi belajar, modul, rangkuman, atau bank soal CPNS / SKD (TIU, TWK, TKP, ASN, Pancasila, UUD 1945, Bela Negara, Silogisme, Deret Angka, Aritmatika, Pelayanan Publik, dsb.):

URL: ${parsed.safeUrl}
Jenis Sumber: ${source.resourceType}
Daftar File Ditemukan: ${source.filesFound.join('; ') || '(tidak ada daftar file)'}
Cuplikan Isi / Judul: ${source.excerpt}

Aturan Penilaian Ketat:
1. Evaluasi berdasarkan NAMA FILE dan CUPLIKAN ISI NYATA di atas (jangan percaya label input pengguna jika isi Drive tidak relevan).
2. Jika isi Drive adalah materi umum non-CPNS (mis. resep masakan, foto pribadi, musik, game, iklan, dokumen acak yang tidak berkaitan dengan tes CPNS/SKD/ASN), wajib set isCpnsMaterial = false.
3. Jika isCpnsMaterial = true, isi detectedTopics dengan 1–6 topik CPNS spesifik yang terlihat dari materi tersebut (contoh: ["TIU", "Aritmatika", "Silogisme"]).
4. Keluarkan HANYA JSON object valid dengan format persis:
{"isCpnsMaterial":true,"confidence":90,"detectedTopics":["TIU"],"suggestedLabel":"Judul Materi","reason":"Penjelasan singkat"}`;

  const modelsToTry = getCandidateModels();
  let parsedVerdict: any = null;
  let lastErr: unknown;

  for (let attempt = 0; attempt < modelsToTry.length; attempt++) {
    try {
      const rawText = await callOpenRouterChat({
        apiKey,
        model: modelsToTry[attempt],
        systemInstruction:
          'Anda adalah kurator materi CPNS BKN yang ketat. Keluarkan HANYA JSON valid untuk memverifikasi relevansi dokumen Google Drive terhadap SKD CPNS.',
        userPrompt: prompt,
        useJsonFormat: true,
      });
      parsedVerdict = extractJsonPayload(rawText);
      break;
    } catch (err) {
      lastErr = err;
      const { shouldRetry, delayMs } = isModelFallbackError(err);
      if (!shouldRetry || attempt === modelsToTry.length - 1) {
        throw err;
      }
      if (delayMs > 0) {
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }

  if (!parsedVerdict) {
    throw lastErr instanceof Error ? lastErr : new Error('Gagal memverifikasi tautan Drive.');
  }

  const isCpns = Boolean(parsedVerdict.isCpnsMaterial) && Number(parsedVerdict.confidence ?? 0) >= 55;
  const topics = Array.isArray(parsedVerdict.detectedTopics)
    ? parsedVerdict.detectedTopics
        .map((t: unknown) => String(t).trim().slice(0, 60))
        .filter(Boolean)
        .slice(0, 6)
    : [];

  return {
    accepted: isCpns,
    normalizedUrl: parsed.safeUrl,
    suggestedLabel:
      input.label?.trim() ||
      String(parsedVerdict.suggestedLabel || source.filesFound[0] || 'Materi CPNS').trim().slice(0, 120),
    detectedTopics: isCpns ? (topics.length > 0 ? topics : ['Materi SKD CPNS']) : [],
    reason: String(
      parsedVerdict.reason ||
        (isCpns
          ? 'Terdeteksi berisi materi relevan SKD CPNS.'
          : 'Tautan ditolak karena konten tidak terdeteksi sebagai materi belajar atau bank soal CPNS.')
    ).trim().slice(0, 300),
    source,
  };
}

