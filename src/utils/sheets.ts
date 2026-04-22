import { SHEETS_CONFIG } from '../constants/credentials';
import {
  getTransactions, getFixedExpenses, getIncomeSources,
  getCreditCards, getConfig, Transaction, FixedExpense,
  IncomeSource, CreditCard, AppConfig,
} from './storage';

const BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

// ── Auth token via JWT ────────────────────────────────
async function getAccessToken(): Promise<string | null> {
  try {
    const { CLIENT_EMAIL, PRIVATE_KEY } = SHEETS_CONFIG;
    if (!CLIENT_EMAIL || CLIENT_EMAIL.includes('PEGA_')) return null;

    const now = Math.floor(Date.now() / 1000);
    const header = btoa(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const payload = btoa(JSON.stringify({
      iss: CLIENT_EMAIL,
      scope: 'https://www.googleapis.com/auth/spreadsheets',
      aud: 'https://oauth2.googleapis.com/token',
      exp: now + 3600,
      iat: now,
    }));

    // Sign with private key
    const keyData = PRIVATE_KEY.replace(/\\n/g, '\n')
      .replace('-----BEGIN PRIVATE KEY-----', '')
      .replace('-----END PRIVATE KEY-----', '')
      .replace(/\s/g, '');

    const binaryKey = Uint8Array.from(atob(keyData), c => c.charCodeAt(0));
    const cryptoKey = await crypto.subtle.importKey(
      'pkcs8', binaryKey,
      { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
      false, ['sign']
    );

    const signingInput = `${header}.${payload}`;
    const signature = await crypto.subtle.sign(
      'RSASSA-PKCS1-v1_5',
      cryptoKey,
      new TextEncoder().encode(signingInput)
    );

    const jwt = `${signingInput}.${btoa(String.fromCharCode(...new Uint8Array(signature)))}`;

    const res = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=${jwt}`,
    });

    const data = await res.json();
    return data.access_token || null;
  } catch (e) {
    console.log('Auth error:', e);
    return null;
  }
}

// ── Write to sheet ────────────────────────────────────
async function writeRange(token: string, range: string, values: any[][]) {
  const { SPREADSHEET_ID } = SHEETS_CONFIG;
  await fetch(`${BASE}/${SPREADSHEET_ID}/values/${range}?valueInputOption=RAW`, {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ values }),
  });
}

// ── Read from sheet ───────────────────────────────────
async function readRange(token: string, range: string): Promise<any[][]> {
  const { SPREADSHEET_ID } = SHEETS_CONFIG;
  const res = await fetch(`${BASE}/${SPREADSHEET_ID}/values/${range}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = await res.json();
  return data.values || [];
}

// ── Ensure headers exist ──────────────────────────────
async function ensureHeaders(token: string) {
  const headers: Record<string, string[]> = {
    'Transacciones!A1:H1': ['ID', 'Fecha', 'Tipo', 'Descripción', 'Monto', 'Categoría', 'Tarjeta', 'Creado'],
    'Fijos!A1:H1':         ['ID', 'Nombre', 'Ícono', 'Budget', 'Pagado', 'Día de pago', 'Tipo pago', 'Ya pagado'],
    'Ingresos!A1:F1':      ['ID', 'Fecha', 'Descripción', 'Monto', 'Tipo', 'Creado'],
    'Tarjetas!A1:H1':      ['ID', 'Nombre', 'Últimos 4', 'Día corte', 'Día pago', 'Deuda actual', 'Gasto mes', 'Color'],
    'Config!A1:B1':        ['Clave', 'Valor'],
  };

  for (const [range, vals] of Object.entries(headers)) {
    const existing = await readRange(token, range);
    if (existing.length === 0) {
      await writeRange(token, range, [vals]);
    }
  }
}

// ── SYNC ALL DATA TO SHEETS ───────────────────────────
export async function syncToSheets(): Promise<boolean> {
  try {
    const token = await getAccessToken();
    if (!token) return false;

    await ensureHeaders(token);

    const [txs, fixed, income, cards, config] = await Promise.all([
      getTransactions(),
      getFixedExpenses(),
      getIncomeSources(),
      getCreditCards(),
      getConfig(),
    ]);

    // Transacciones
    if (txs.length > 0) {
      const rows = txs.map((t: Transaction) => [
        t.id, t.date, t.type, t.description,
        t.amount, t.category, t.cardId || '', new Date().toISOString(),
      ]);
      await writeRange(token, 'Transacciones!A2', rows);
    }

    // Fijos
    if (fixed.length > 0) {
      const rows = fixed.map((f: FixedExpense) => [
        f.id, f.label, f.icon, f.budget,
        f.amount, f.dueDay, f.paymentType, f.paid ? 'Sí' : 'No',
      ]);
      await writeRange(token, 'Fijos!A2', rows);
    }

    // Ingresos
    if (income.length > 0) {
      const rows = income.map((i: IncomeSource) => [
        i.id, i.date, i.label, i.amount, i.type, new Date().toISOString(),
      ]);
      await writeRange(token, 'Ingresos!A2', rows);
    }

    // Tarjetas
    if (cards.length > 0) {
      const rows = cards.map((c: CreditCard) => [
        c.id, c.name, c.lastFour, c.cutDay,
        c.payDay, c.currentDebt, c.monthlySpend || 0, c.color,
      ]);
      await writeRange(token, 'Tarjetas!A2', rows);
    }

    // Config
    await writeRange(token, 'Config!A2', [
      ['userName', config.userName],
      ['currencyCode', config.currencyCode],
      ['currencySymbol', config.currencySymbol],
      ['lastSync', new Date().toISOString()],
    ]);

    return true;
  } catch (e) {
    console.log('Sync error:', e);
    return false;
  }
}

// ── SYNC SINGLE TRANSACTION (llamado al registrar) ────
export async function syncTransaction(tx: Transaction): Promise<void> {
  try {
    const token = await getAccessToken();
    if (!token) return;
    await ensureHeaders(token);
    // Append one row
    const { SPREADSHEET_ID } = SHEETS_CONFIG;
    await fetch(`${BASE}/${SPREADSHEET_ID}/values/Transacciones!A:H:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        values: [[tx.id, tx.date, tx.type, tx.description, tx.amount, tx.category, tx.cardId || '', new Date().toISOString()]],
      }),
    });
  } catch (e) {
    console.log('Single sync error:', e);
  }
}
