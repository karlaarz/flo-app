// netlify/functions/sheets.js
// Proxy server-to-server: evita CORS entre la app y Google Apps Script

exports.handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json',
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ ok: false, error: 'Method not allowed' }) };
  }

  let body;
  try {
    body = JSON.parse(event.body);
  } catch (e) {
    return { statusCode: 400, headers, body: JSON.stringify({ ok: false, error: 'JSON invalido: ' + e.message }) };
  }

  const { appsScriptUrl, action, sheet, data } = body;

  if (!appsScriptUrl || appsScriptUrl.includes('PEGA_TU')) {
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ ok: false, error: 'Apps Script URL no configurada' }),
    };
  }

  try {
    const response = await fetch(appsScriptUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, sheet, data }),
      redirect: 'follow',
    });

    const text = await response.text();
    let result;
    try { result = JSON.parse(text); }
    catch { result = { ok: false, raw: text.slice(0, 300) }; }

    return { statusCode: 200, headers, body: JSON.stringify(result) };

  } catch (e) {
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ ok: false, error: e.message }),
    };
  }
};
