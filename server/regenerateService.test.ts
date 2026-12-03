import test from 'node:test';
import assert from 'node:assert/strict';
import {
  extractJsonPayload,
  formatAiServiceError,
  getCandidateModels,
  parseSafeDriveUrl,
} from './regenerateService';

test('extractJsonPayload parses plain JSON objects and arrays', () => {
  assert.deepEqual(extractJsonPayload('{"questions":[{"topic":"TIU"}]}'), {
    questions: [{ topic: 'TIU' }],
  });
  assert.deepEqual(extractJsonPayload('[{"topic":"TWK"}]'), [{ topic: 'TWK' }]);
});

test('extractJsonPayload strips markdown fences and surrounding prose', () => {
  const fenced = 'Berikut soalnya:\n```json\n{"isCpnsMaterial":true,"confidence":95}\n```\nSemoga membantu.';
  assert.deepEqual(extractJsonPayload(fenced), {
    isCpnsMaterial: true,
    confidence: 95,
  });

  const proseWrapped = 'Hasil analisis: {"questions":[{"topic":"TKP"}]} selesai.';
  assert.deepEqual(extractJsonPayload(proseWrapped), {
    questions: [{ topic: 'TKP' }],
  });

  assert.throws(() => extractJsonPayload('Tidak ada JSON sama sekali di sini'), {
    message: /JSON yang valid/,
  });
});

test('formatAiServiceError maps OpenRouter auth, credit, rate limit, and timeout errors cleanly', () => {
  const missingKey = formatAiServiceError(new Error('OPENROUTER_API_KEY belum tersedia'));
  assert.equal(missingKey.statusCode, 503);
  assert.match(missingKey.message, /OPENROUTER_API_KEY/);

  const authErr = Object.assign(new Error('No auth credentials found'), { statusCode: 401 });
  assert.equal(formatAiServiceError(authErr).statusCode, 503);

  const creditErr = Object.assign(new Error('Payment Required'), { statusCode: 402 });
  assert.equal(formatAiServiceError(creditErr).statusCode, 402);
  assert.match(formatAiServiceError(creditErr).message, /openrouter\/free/);

  const rateLimitErr = Object.assign(new Error('Rate limit exceeded'), { statusCode: 429 });
  assert.equal(formatAiServiceError(rateLimitErr).statusCode, 429);
  assert.match(formatAiServiceError(rateLimitErr).message, /OpenRouter API/);

  const timeoutErr = Object.assign(new Error('The operation was aborted due to timeout'), {
    name: 'TimeoutError',
  });
  assert.equal(formatAiServiceError(timeoutErr).statusCode, 503);
});

test('getCandidateModels prioritizes OPENROUTER_MODEL env without duplicates and keeps fallback', () => {
  const original = process.env.OPENROUTER_MODEL;
  const slug = (p: string, m: string) => `${p}/${m}`;
  try {
    delete process.env.OPENROUTER_MODEL;
    const defaultList = getCandidateModels();
    assert.deepEqual(defaultList, [
      slug('google', 'gemini-3.5-flash-lite'),
      slug('google', 'gemini-2.5-flash-lite'),
      slug('openai', 'gpt-4o-mini'),
      slug('openrouter', 'free'),
    ]);

    process.env.OPENROUTER_MODEL = slug('meta-llama', 'llama-3.3-70b-instruct:free');
    const customList = getCandidateModels();
    assert.equal(customList[0], slug('meta-llama', 'llama-3.3-70b-instruct:free'));
    assert.ok(customList.includes(slug('openrouter', 'free')));

    process.env.OPENROUTER_MODEL = slug('openrouter', 'free');
    const deduped = getCandidateModels();
    assert.equal(deduped.filter((m) => m === slug('openrouter', 'free')).length, 1);
  } finally {
    if (original === undefined) {
      delete process.env.OPENROUTER_MODEL;
    } else {
      process.env.OPENROUTER_MODEL = original;
    }
  }
});

test('parseSafeDriveUrl validates Drive and Docs links strictly', () => {
  assert.deepEqual(
    parseSafeDriveUrl('https://drive.google.com/drive/folders/17_2EWyscMd9lukFe8NbIICBFgxDynhai'),
    {
      valid: true,
      safeUrl: 'https://drive.google.com/drive/folders/17_2EWyscMd9lukFe8NbIICBFgxDynhai',
      kind: 'folder',
      id: '17_2EWyscMd9lukFe8NbIICBFgxDynhai',
    }
  );
  assert.equal(parseSafeDriveUrl('http://drive.google.com/drive/folders/12345678').valid, false);
  assert.equal(parseSafeDriveUrl('https://evil.example.com/drive/folders/12345678').valid, false);
});
