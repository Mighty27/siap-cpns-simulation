import { regenerateQuestionsFromDrive } from '../../server/regenerateService';

interface NetlifyEvent {
  httpMethod: string;
  body: string | null;
}

export const handler = async (event: NetlifyEvent) => {
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 204,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
      },
      body: '',
    };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: 'Method Not Allowed. Gunakan POST.' }),
    };
  }

  try {
    const payload = event.body ? JSON.parse(event.body) : {};
    const driveLinks = Array.isArray(payload?.driveLinks) ? payload.driveLinks : [];
    const result = await regenerateQuestionsFromDrive(driveLinks);

    return {
      statusCode: 200,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(result),
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal memproses permintaan Gemini API.';
    const statusCode = message.includes('GEMINI_API_KEY') ? 503 : 400;
    return {
      statusCode,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: message }),
    };
  }
};
