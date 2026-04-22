import AsyncStorage from '@react-native-async-storage/async-storage';

// ── Types ─────────────────────────────────────────────
export interface AppConfig {
  userName: string;
  currencyCode: string;
  currencySymbol: string;
}

export interface Transaction {
  id: string;
  type: 'expense' | 'income';
  amount: number;
  description: string;
  category: string;
  cardId?: string;       // which card was used
  date: string;
}

export interface FixedExpense {
  id: string;
  label: string;
  icon: string;
  amount: number;        // actual paid this month
  budget: number;        // budgeted amount
  dueDay: number;
  paymentType: 'manual' | 'auto';
  paid: boolean;
}

export interface VariableBudget {
  id: string;
  categoryId: string;
  budget: number;
}

export interface IncomeSource {
  id: string;
  label: string;
  amount: number;
  type: 'salary' | 'extra';
  date: string;
}

export interface CreditCard {
  id: string;
  name: string;
  lastFour: string;
  color: string;         // hex
  cutDay: number;        // día de corte
  payDay: number;        // día de pago
  currentDebt: number;   // saldo total a pagar
  monthlySpend: number;  // gastado este mes (auto-calc)
}

// ── Keys ──────────────────────────────────────────────
const K = {
  config:    'flo_config',
  txs:       'flo_transactions',
  fixed:     'flo_fixed_expenses',
  varBudget: 'flo_variable_budgets',
  income:    'flo_income_sources',
  cards:     'flo_credit_cards',
};

// ── Helpers ───────────────────────────────────────────
export function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

async function get<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch { return fallback; }
}

async function set(key: string, value: any) {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

// ── Config ─────────────────────────────────────────────
export const DEFAULT_CONFIG: AppConfig = {
  userName: 'Karla',
  currencyCode: 'MXN',
  currencySymbol: '$',
};

export async function getConfig(): Promise<AppConfig> {
  return get(K.config, DEFAULT_CONFIG);
}
export async function saveConfig(c: AppConfig) {
  await set(K.config, c);
}

// ── Transactions ──────────────────────────────────────
export async function getTransactions(): Promise<Transaction[]> {
  return get(K.txs, []);
}
export async function addTransaction(data: Omit<Transaction, 'id' | 'date'>): Promise<Transaction> {
  const tx: Transaction = { ...data, id: uid(), date: new Date().toISOString() };
  const all = await getTransactions();
  await set(K.txs, [tx, ...all]);
  return tx;
}
export async function deleteTransaction(id: string) {
  const all = await getTransactions();
  await set(K.txs, all.filter(t => t.id !== id));
}

// ── Fixed Expenses ────────────────────────────────────
const DEFAULT_FIXED: FixedExpense[] = [
  { id: 'f1', label: 'Renta',             icon: 'house',        amount: 0, budget: 0, dueDay: 1,  paymentType: 'manual', paid: false },
  { id: 'f2', label: 'Servicios',          icon: 'lightning',    amount: 0, budget: 0, dueDay: 10, paymentType: 'auto',   paid: false },
  { id: 'f3', label: 'Tarjeta de crédito', icon: 'credit-card',  amount: 0, budget: 0, dueDay: 20, paymentType: 'manual', paid: false },
  { id: 'f4', label: 'Transporte',         icon: 'bus',          amount: 0, budget: 0, dueDay: 1,  paymentType: 'auto',   paid: false },
  { id: 'f5', label: 'Ahorro',             icon: 'piggy-bank',   amount: 0, budget: 0, dueDay: 5,  paymentType: 'auto',   paid: false },
  { id: 'f6', label: 'Despensa base',      icon: 'shopping-bag', amount: 0, budget: 0, dueDay: 1,  paymentType: 'manual', paid: false },
];

export async function getFixedExpenses(): Promise<FixedExpense[]> {
  const stored = await get<FixedExpense[]>(K.fixed, []);
  if (stored.length === 0) {
    await set(K.fixed, DEFAULT_FIXED);
    return DEFAULT_FIXED;
  }
  return stored;
}
export async function saveFixedExpenses(items: FixedExpense[]) {
  await set(K.fixed, items);
}
export async function addFixedExpense(data: Omit<FixedExpense, 'id'>): Promise<FixedExpense> {
  const item: FixedExpense = { ...data, id: uid() };
  const all = await getFixedExpenses();
  await set(K.fixed, [...all, item]);
  return item;
}
export async function updateFixedExpense(id: string, patch: Partial<FixedExpense>) {
  const all = await getFixedExpenses();
  await set(K.fixed, all.map(f => f.id === id ? { ...f, ...patch } : f));
}
export async function deleteFixedExpense(id: string) {
  const all = await getFixedExpenses();
  await set(K.fixed, all.filter(f => f.id !== id));
}

// ── Variable Budgets ──────────────────────────────────
export async function getVariableBudgets(): Promise<VariableBudget[]> {
  return get(K.varBudget, []);
}
export async function saveVariableBudget(categoryId: string, budget: number) {
  const all = await getVariableBudgets();
  const exists = all.find(v => v.categoryId === categoryId);
  if (exists) {
    await set(K.varBudget, all.map(v => v.categoryId === categoryId ? { ...v, budget } : v));
  } else {
    await set(K.varBudget, [...all, { id: uid(), categoryId, budget }]);
  }
}

// ── Income Sources ────────────────────────────────────
export async function getIncomeSources(): Promise<IncomeSource[]> {
  return get(K.income, []);
}
export async function addIncomeSource(data: Omit<IncomeSource, 'id' | 'date'>): Promise<IncomeSource> {
  const item: IncomeSource = { ...data, id: uid(), date: new Date().toISOString() };
  const all = await getIncomeSources();
  await set(K.income, [item, ...all]);
  return item;
}
export async function updateIncomeSource(id: string, patch: Partial<IncomeSource>) {
  const all = await getIncomeSources();
  await set(K.income, all.map(i => i.id === id ? { ...i, ...patch } : i));
}
export async function deleteIncomeSource(id: string) {
  const all = await getIncomeSources();
  await set(K.income, all.filter(i => i.id !== id));
}

// ── Credit Cards ──────────────────────────────────────
export async function getCreditCards(): Promise<CreditCard[]> {
  return get(K.cards, []);
}
export async function addCreditCard(data: Omit<CreditCard, 'id' | 'monthlySpend'>): Promise<CreditCard> {
  const card: CreditCard = { ...data, id: uid(), monthlySpend: 0 };
  const all = await getCreditCards();
  await set(K.cards, [...all, card]);
  return card;
}
export async function updateCreditCard(id: string, patch: Partial<CreditCard>) {
  const all = await getCreditCards();
  await set(K.cards, all.map(c => c.id === id ? { ...c, ...patch } : c));
}
export async function deleteCreditCard(id: string) {
  const all = await getCreditCards();
  await set(K.cards, all.filter(c => c.id !== id));
}

// ── Summary ───────────────────────────────────────────
export async function getMonthSummary(year: number, month: number) {
  const [txs, fixed, income, varBudgets] = await Promise.all([
    getTransactions(), getFixedExpenses(), getIncomeSources(), getVariableBudgets(),
  ]);

  const inMonth = txs.filter(t => {
    const d = new Date(t.date);
    return d.getFullYear() === year && d.getMonth() === month;
  });

  const totalExpenses = inMonth.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

  const monthIncome = income.filter(i => {
    const d = new Date(i.date);
    return d.getFullYear() === year && d.getMonth() === month;
  });
  const totalIncome = monthIncome.reduce((s, i) => s + i.amount, 0);
  const totalFixed = fixed.reduce((s, f) => s + f.budget, 0);
  const available = totalIncome - totalFixed - totalExpenses;

  // By category
  const byCategory: Record<string, number> = {};
  inMonth.filter(t => t.type === 'expense').forEach(t => {
    byCategory[t.category] = (byCategory[t.category] || 0) + t.amount;
  });

  // Variable budget status
  const varStatus = varBudgets.map(vb => ({
    categoryId: vb.categoryId,
    budget: vb.budget,
    spent: byCategory[vb.categoryId] || 0,
    diff: vb.budget - (byCategory[vb.categoryId] || 0),
  }));

  return { totalIncome, totalExpenses, totalFixed, available, byCategory, transactions: inMonth, varStatus };
}

// ── Format currency ───────────────────────────────────
export function fmt(amount: number, symbol: string = '$'): string {
  return symbol + Math.round(Math.abs(amount)).toLocaleString('es-MX');
}

// ── Days until date ───────────────────────────────────
export function daysUntilDay(day: number): number {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth(), day);
  if (target <= now) target.setMonth(target.getMonth() + 1);
  return Math.ceil((target.getTime() - now.getTime()) / 86400000);
}
