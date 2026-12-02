import { formatAiServiceError, verifyDriveCpnsMaterial } from '../../server/regenerateService';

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
    const url = typeof payload?.url === 'string' ? payload.url : '';
    const label = typeof payload?.label === 'string' ? payload.label : undefined;
    const verification = await verifyDriveCpnsMaterial({ url, label });

    return {
      statusCode: verification.accepted ? 200 : 422,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(verification),
    };
  } catch (err) {
    const { statusCode, message } = formatAiServiceError(err);
    return {
      statusCode,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accepted: false, reason: message, error: message }),
    };
  }
};
