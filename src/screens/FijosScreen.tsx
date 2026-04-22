import React, { useCallback, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  Modal, TextInput, Alert, KeyboardAvoidingView, Platform, StatusBar, Switch,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { format, getDaysInMonth } from 'date-fns';
import { es } from 'date-fns/locale';
import { C, R, CATEGORIES } from '../constants/theme';
import {
  getFixedExpenses, saveFixedExpenses, addFixedExpense, updateFixedExpense,
  deleteFixedExpense, getVariableBudgets, saveVariableBudget,
  getTransactions, getConfig, fmt, FixedExpense, daysUntilDay,
} from '../utils/storage';

type Status = 'under' | 'over' | 'exact' | 'pending';
function budgetStatus(amount: number, budget: number, paid: boolean): Status {
  if (!paid) return 'pending';
  if (amount === budget) return 'exact';
  return amount > budget ? 'over' : 'under';
}
function diffLabel(amount: number, budget: number): string {
  const d = Math.abs(amount - budget);
  return amount > budget ? `+$${d.toLocaleString('es-MX')} over` : `-$${d.toLocaleString('es-MX')} under`;
}

const ICONS_LIST = ['house','lightning','credit-card','bus','piggy-bank','shopping-bag','wifi-high','phone','music-note','heart','briefcase','graduation-cap','drop','flame','star'];
const ICON_EMOJI: Record<string, string> = {
  'house':'🏠','lightning':'⚡','credit-card':'💳','bus':'🚌','piggy-bank':'🐷',
  'shopping-bag':'🛍️','wifi-high':'📶','phone':'📱','music-note':'🎵',
  'heart':'❤️','briefcase':'💼','graduation-cap':'🎓','drop':'💧','flame':'🔥','star':'⭐',
};

export default function FijosScreen() {
  const now = new Date();
  const [items, setItems] = useState<FixedExpense[]>([]);
  const [varBudgets, setVarBudgets] = useState<Record<string, { budget: number; spent: number }>>({});
  const [sym, setSym] = useState('$');
  const [addModal, setAddModal] = useState(false);
  const [editItem, setEditItem] = useState<FixedExpense | null>(null);
  // form state
  const [fLabel, setFLabel] = useState('');
  const [fBudget, setFBudget] = useState('');
  const [fAmount, setFAmount] = useState('');
  const [fDueDay, setFDueDay] = useState('1');
  const [fIcon, setFIcon] = useState('house');
  const [fAuto, setFAuto] = useState(false);
  const [fPaid, setFPaid] = useState(false);

  const load = useCallback(async () => {
    const [fx, vb, txs, cfg] = await Promise.all([
      getFixedExpenses(), getVariableBudgets(), getTransactions(), getConfig(),
    ]);
    setItems(fx);
    setSym(cfg.currencySymbol);
    const now2 = new Date();
    const monthTxs = txs.filter(t => {
      const d = new Date(t.date);
      return d.getFullYear() === now2.getFullYear() && d.getMonth() === now2.getMonth() && t.type === 'expense';
    });
    const vbMap: Record<string, { budget: number; spent: number }> = {};
    vb.forEach(v => {
      const spent = monthTxs.filter(t => t.category === v.categoryId).reduce((s, t) => s + t.amount, 0);
      vbMap[v.categoryId] = { budget: v.budget, spent };
    });
    setVarBudgets(vbMap);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const totalBudget = items.reduce((s, i) => s + i.budget, 0);
  const overCount = items.filter(i => i.paid && i.amount > i.budget).length;
  const underCount = items.filter(i => i.paid && i.amount <= i.budget).length;

  // Next upcoming payment
  const upcoming = [...items]
    .filter(i => !i.paid)
    .sort((a, b) => daysUntilDay(a.dueDay) - daysUntilDay(b.dueDay))[0];

  // Calendar
  const daysInMonth = getDaysInMonth(now);
  const firstDow = new Date(now.getFullYear(), now.getMonth(), 1).getDay();
  const markedDays = new Set(items.map(i => i.dueDay));

  const openAdd = () => {
    setEditItem(null);
    setFLabel(''); setFBudget(''); setFAmount(''); setFDueDay('1');
    setFIcon('house'); setFAuto(false); setFPaid(false);
    setAddModal(true);
  };

  const openEdit = (item: FixedExpense) => {
    setEditItem(item);
    setFLabel(item.label); setFBudget(String(item.budget)); setFAmount(String(item.amount));
    setFDueDay(String(item.dueDay)); setFIcon(item.icon);
    setFAuto(item.paymentType === 'auto'); setFPaid(item.paid);
    setAddModal(true);
  };

  const handleSave = async () => {
    if (!fLabel.trim()) { Alert.alert('Nombre requerido'); return; }
    const budget = parseFloat(fBudget.replace(',', '.')) || 0;
    const amount = parseFloat(fAmount.replace(',', '.')) || 0;
    const dueDay = Math.min(31, Math.max(1, parseInt(fDueDay) || 1));
    const data = { label: fLabel.trim(), icon: fIcon, budget, amount, dueDay, paymentType: fAuto ? 'auto' as const : 'manual' as const, paid: fPaid };
    if (editItem) {
      await updateFixedExpense(editItem.id, data);
    } else {
      await addFixedExpense(data);
    }
    setAddModal(false);
    load();
  };

  const handleDelete = (id: string, name: string) => {
    Alert.alert('Eliminar', `¿Eliminar "${name}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: async () => { await deleteFixedExpense(id); load(); } },
    ]);
  };

  const togglePaid = async (item: FixedExpense) => {
    await updateFixedExpense(item.id, { paid: !item.paid });
    load();
  };

  const statusColor = (st: Status) => ({ under: C.successLight, over: C.dangerLight, exact: C.purplePastel, pending: C.bg }[st]);
  const borderColor = (st: Status) => ({ under: C.aquaMid, over: C.dangerMid, exact: C.purpleMid, pending: C.border }[st]);

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" backgroundColor={C.aqua} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>

        {/* Header */}
        <View style={s.header}>
          <Text style={s.title}>Presupuesto</Text>
          <Text style={s.totalL}>Total comprometido</Text>
          <Text style={s.total}>{fmt(totalBudget, sym)}</Text>
        </View>

        {/* Budget overview */}
        <View style={s.overviewRow}>
          <View style={[s.overviewCard, { backgroundColor: C.successLight, borderColor: C.aquaMid }]}>
            <Text style={[s.ovLabel, { color: C.aquaDeep }]}>✅ Under budget</Text>
            <Text style={[s.ovVal, { color: C.aquaDark }]}>{underCount} gastos</Text>
          </View>
          <View style={[s.overviewCard, { backgroundColor: C.dangerLight, borderColor: C.dangerMid }]}>
            <Text style={[s.ovLabel, { color: '#791F1F' }]}>⚠️ Over budget</Text>
            <Text style={[s.ovVal, { color: C.danger }]}>{overCount} gastos</Text>
          </View>
        </View>

        {/* Calendar */}
        <View style={s.calWrap}>
          <View style={s.calCard}>
            <View style={s.calHeader}>
              <Text style={s.calMonth}>{format(now, 'MMMM yyyy', { locale: es })}</Text>
              <Text style={s.calCount}>{items.length} compromisos</Text>
            </View>
            <View style={s.calGrid}>
              {['L','M','M','J','V','S','D'].map((d, i) => (
                <Text key={i} style={s.calDn}>{d}</Text>
              ))}
              {Array.from({ length: (firstDow === 0 ? 6 : firstDow - 1) }).map((_, i) => (
                <View key={`e${i}`} style={s.calD} />
              ))}
              {Array.from({ length: daysInMonth }).map((_, i) => {
                const day = i + 1;
                const isToday = day === now.getDate();
                const isMarked = markedDays.has(day);
                return (
                  <View key={day} style={[s.calD, isMarked && s.calDMarked, isToday && s.calDToday]}>
                    <Text style={[s.calDText, isMarked && s.calDMarkedText, isToday && s.calDTodayText]}>
                      {day}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        </View>

        {/* Próximo pago */}
        {upcoming && (
          <View style={s.proxCard}>
            <Text style={s.proxLabel}>Próximo pago</Text>
            <View style={s.proxRow}>
              <View style={s.proxIco}><Text style={{ fontSize: 18 }}>{ICON_EMOJI[upcoming.icon] || '📋'}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={s.proxName}>{upcoming.label}</Text>
                <Text style={s.proxDate}>Día {upcoming.dueDay} · {upcoming.paymentType === 'auto' ? 'Débito automático' : 'Lo pago yo'}</Text>
              </View>
              <View style={{ alignItems: 'flex-end' }}>
                <Text style={s.proxNum}>{daysUntilDay(upcoming.dueDay)}</Text>
                <Text style={s.proxDias}>días</Text>
              </View>
            </View>
          </View>
        )}

        {/* Gastos fijos */}
        <View style={s.section}>
          <Text style={s.secTtl}>Gastos fijos</Text>
          {items.map(item => {
            const st = budgetStatus(item.amount, item.budget, item.paid);
            const fillPct = item.budget > 0 ? Math.min(1, item.amount / item.budget) : 0;
            return (
              <TouchableOpacity key={item.id} style={[s.fijItem, { backgroundColor: statusColor(st), borderColor: borderColor(st) }]}
                onPress={() => openEdit(item)} onLongPress={() => handleDelete(item.id, item.label)} activeOpacity={0.8}>
                <View style={s.fijTopRow}>
                  <TouchableOpacity style={[s.chk, item.paid ? s.chkDone : s.chkPend]} onPress={() => togglePaid(item)}>
                    {item.paid && <Text style={{ fontSize: 12, color: C.aquaDark }}>✓</Text>}
                  </TouchableOpacity>
                  <View style={s.fijIco}><Text style={{ fontSize: 17 }}>{ICON_EMOJI[item.icon] || '📋'}</Text></View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.fijName}>{item.label}</Text>
                    <Text style={s.fijFecha}>Fecha de pago: día {item.dueDay}</Text>
                    <View style={[s.badge, item.paymentType === 'auto' ? s.badgeAuto : s.badgeYo]}>
                      <Text style={[s.badgeText, item.paymentType === 'auto' ? s.badgeAutoText : s.badgeYoText]}>
                        {item.paymentType === 'auto' ? 'Débito automático' : 'Lo pago yo'}
                      </Text>
                    </View>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={[s.fijAmt, st === 'over' && { color: C.danger }]}>
                      {fmt(item.amount || item.budget, sym)}
                    </Text>
                  </View>
                </View>
                {/* Budget bar */}
                <View style={s.budgetRow}>
                  <Text style={s.budgetLabel}>Budget {fmt(item.budget, sym)}</Text>
                  <View style={s.budgetTrack}>
                    <View style={[s.budgetFill, { width: `${fillPct * 100}%`, backgroundColor: st === 'over' ? C.danger : C.aqua }]} />
                  </View>
                  <View style={[s.budgetTag, st === 'over' ? s.tagOver : st === 'under' ? s.tagUnder : st === 'exact' ? s.tagExact : s.tagPending]}>
                    <Text style={[s.budgetTagText, st === 'over' ? { color: '#791F1F' } : st === 'under' ? { color: C.aquaDeep } : st === 'exact' ? { color: C.purpleDark } : { color: C.textMuted }]}>
                      {st === 'pending' ? 'Pendiente' : st === 'exact' ? 'Exacto' : diffLabel(item.amount, item.budget)}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Gastos variables */}
        {Object.keys(varBudgets).length > 0 && (
          <View style={s.section}>
            <Text style={s.secTtl}>Gastos variables</Text>
            {CATEGORIES.filter(cat => varBudgets[cat.id]).map(cat => {
              const vb = varBudgets[cat.id];
              const st: Status = vb.spent > vb.budget ? 'over' : vb.spent === vb.budget ? 'exact' : 'under';
              const fillPct = vb.budget > 0 ? Math.min(1, vb.spent / vb.budget) : 0;
              return (
                <View key={cat.id} style={[s.fijItem, { backgroundColor: statusColor(st), borderColor: borderColor(st) }]}>
                  <View style={s.fijTopRow}>
                    <View style={[s.fijIco, { backgroundColor: cat.color }]}>
                      <Text style={{ fontSize: 17 }}>
                        {cat.id === 'despensa' ? '🛒' : cat.id === 'comida' ? '🍔' : cat.id === 'transporte' ? '🚗' : cat.id === 'ocio' ? '🎉' : '📦'}
                      </Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={s.fijName}>{cat.label}</Text>
                      <Text style={s.fijFecha}>Categoría · este mes</Text>
                    </View>
                    <Text style={[s.fijAmt, st === 'over' && { color: C.danger }]}>{fmt(vb.spent, sym)}</Text>
                  </View>
                  <View style={s.budgetRow}>
                    <Text style={s.budgetLabel}>Budget {fmt(vb.budget, sym)}</Text>
                    <View style={s.budgetTrack}>
                      <View style={[s.budgetFill, { width: `${fillPct * 100}%`, backgroundColor: st === 'over' ? C.danger : C.aqua }]} />
                    </View>
                    <View style={[s.budgetTag, st === 'over' ? s.tagOver : st === 'under' ? s.tagUnder : s.tagExact]}>
                      <Text style={[s.budgetTagText, st === 'over' ? { color: '#791F1F' } : st === 'under' ? { color: C.aquaDeep } : { color: C.purpleDark }]}>
                        {st === 'exact' ? 'Exacto' : diffLabel(vb.spent, vb.budget)}
                      </Text>
                    </View>
                  </View>
                </View>
              );
            })}
          </View>
        )}

        <TouchableOpacity style={s.addBtn} onPress={openAdd}>
          <Text style={s.addBtnText}>+ Agregar gasto fijo</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Add/Edit Modal */}
      <Modal visible={addModal} transparent animationType="slide" onRequestClose={() => setAddModal(false)}>
        <KeyboardAvoidingView style={s.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={() => setAddModal(false)} />
          <View style={s.sheet}>
            <View style={s.handle} />
            <Text style={s.sheetTitle}>{editItem ? 'Editar gasto fijo' : 'Nuevo gasto fijo'}</Text>

            <Text style={s.fieldLabel}>ÍCONO</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14 }}>
              {ICONS_LIST.map(ic => (
                <TouchableOpacity key={ic} style={[s.iconChip, fIcon === ic && s.iconChipOn]} onPress={() => setFIcon(ic)}>
                  <Text style={{ fontSize: 20 }}>{ICON_EMOJI[ic]}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <Text style={s.fieldLabel}>NOMBRE</Text>
            <TextInput style={[s.input, { marginBottom: 12 }]} value={fLabel} onChangeText={setFLabel} placeholder="Ej: Internet, Netflix..." placeholderTextColor={C.textMuted} />

            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={s.fieldLabel}>BUDGET</Text>
                <TextInput style={s.input} value={fBudget} onChangeText={setFBudget} keyboardType="decimal-pad" placeholder="$0" placeholderTextColor={C.textMuted} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.fieldLabel}>PAGADO</Text>
                <TextInput style={s.input} value={fAmount} onChangeText={setFAmount} keyboardType="decimal-pad" placeholder="$0" placeholderTextColor={C.textMuted} />
              </View>
            </View>

            <Text style={s.fieldLabel}>DÍA DE PAGO</Text>
            <TextInput style={[s.input, { marginBottom: 14 }]} value={fDueDay} onChangeText={setFDueDay} keyboardType="number-pad" placeholder="1" placeholderTextColor={C.textMuted} />

            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <Text style={s.fieldLabel}>DÉBITO AUTOMÁTICO</Text>
              <Switch value={fAuto} onValueChange={setFAuto} trackColor={{ true: C.aqua }} />
            </View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
              <Text style={s.fieldLabel}>YA PAGADO ESTE MES</Text>
              <Switch value={fPaid} onValueChange={setFPaid} trackColor={{ true: C.aqua }} />
            </View>

            <TouchableOpacity style={s.saveBtn} onPress={handleSave}>
              <Text style={s.saveBtnText}>Guardar</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },
  scroll: { paddingBottom: 40 },
  header: { backgroundColor: C.aqua, paddingHorizontal: 24, paddingTop: 56, paddingBottom: 22 },
  title: { fontSize: 36, fontWeight: '300', color: '#fff' },
  totalL: { fontSize: 9, color: 'rgba(255,255,255,0.6)', textTransform: 'uppercase', letterSpacing: 1, marginTop: 5 },
  total: { fontSize: 30, fontWeight: '300', color: '#fff', marginTop: 2 },
  overviewRow: { flexDirection: 'row', gap: 10, marginHorizontal: 24, marginTop: 14 },
  overviewCard: { flex: 1, borderRadius: R.lg, borderWidth: 1, padding: 12 },
  ovLabel: { fontSize: 10, fontWeight: '700', marginBottom: 4 },
  ovVal: { fontSize: 18, fontWeight: '700' },
  calWrap: { marginHorizontal: 24, marginTop: 14 },
  calCard: { backgroundColor: C.white, borderRadius: R.lg, padding: 16, borderWidth: 1, borderColor: C.border },
  calHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  calMonth: { fontSize: 16, fontWeight: '600', color: C.text, textTransform: 'capitalize' },
  calCount: { fontSize: 10, color: C.textMuted },
  calGrid: { flexDirection: 'row', flexWrap: 'wrap' },
  calDn: { width: '14.28%', fontSize: 8, fontWeight: '700', color: C.textHint, textAlign: 'center', paddingBottom: 4 },
  calD: { width: '14.28%', aspectRatio: 1, justifyContent: 'center', alignItems: 'center', borderRadius: 100 },
  calDText: { fontSize: 10, color: C.textSec },
  calDMarked: { backgroundColor: C.aqua },
  calDMarkedText: { color: '#fff', fontWeight: '700' },
  calDToday: { borderWidth: 2, borderColor: C.purple },
  calDTodayText: { color: C.purpleDark, fontWeight: '700' },
  proxCard: { marginHorizontal: 24, marginTop: 10, backgroundColor: C.aquaLight, borderRadius: R.lg, padding: 14, borderWidth: 1, borderColor: C.aquaMid },
  proxLabel: { fontSize: 9, fontWeight: '700', color: C.aquaDeep, letterSpacing: 1, textTransform: 'uppercase', marginBottom: 8 },
  proxRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  proxIco: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#fff', justifyContent: 'center', alignItems: 'center' },
  proxName: { fontSize: 14, fontWeight: '700', color: C.aquaDeep },
  proxDate: { fontSize: 10, color: C.aquaDark, marginTop: 2 },
  proxNum: { fontSize: 28, fontWeight: '300', color: C.aquaDeep },
  proxDias: { fontSize: 9, color: C.aquaDark },
  section: { marginHorizontal: 24, marginTop: 16 },
  secTtl: { fontSize: 9, fontWeight: '700', color: C.textMuted, letterSpacing: 1.4, textTransform: 'uppercase', marginBottom: 10 },
  fijItem: { borderRadius: R.lg, borderWidth: 1, padding: 13, marginBottom: 8 },
  fijTopRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  chk: { width: 26, height: 26, borderRadius: 13, justifyContent: 'center', alignItems: 'center', flexShrink: 0 },
  chkDone: { backgroundColor: C.aquaLight },
  chkPend: { backgroundColor: C.bgSecondary, borderWidth: 1.5, borderColor: C.purpleMid },
  fijIco: { width: 34, height: 34, borderRadius: 10, backgroundColor: C.bg, justifyContent: 'center', alignItems: 'center', flexShrink: 0 },
  fijName: { fontSize: 13, fontWeight: '700', color: C.text },
  fijFecha: { fontSize: 10, color: C.textMuted, marginTop: 1 },
  badge: { alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 2, borderRadius: R.full, marginTop: 4 },
  badgeYo: { backgroundColor: C.yellowLight }, badgeYoText: { color: C.yellowDark },
  badgeAuto: { backgroundColor: C.purplePastel }, badgeAutoText: { color: C.purpleDark },
  badgeText: { fontSize: 9, fontWeight: '700' },
  fijAmt: { fontSize: 18, fontWeight: '300', color: C.text },
  budgetRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 10, paddingTop: 10, borderTopWidth: 1, borderTopColor: 'rgba(0,0,0,0.05)' },
  budgetLabel: { fontSize: 9, color: C.textMuted, width: 72, flexShrink: 0 },
  budgetTrack: { flex: 1, height: 5, backgroundColor: 'rgba(0,0,0,0.07)', borderRadius: 3, overflow: 'hidden' },
  budgetFill: { height: '100%', borderRadius: 3 },
  budgetTag: { paddingHorizontal: 7, paddingVertical: 2, borderRadius: R.full },
  tagOver: { backgroundColor: C.dangerLight }, tagUnder: { backgroundColor: C.successLight },
  tagExact: { backgroundColor: C.purplePastel }, tagPending: { backgroundColor: C.bgSecondary },
  budgetTagText: { fontSize: 9, fontWeight: '700' },
  addBtn: { marginHorizontal: 24, marginTop: 8, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.purpleMid, borderRadius: R.lg, padding: 14, alignItems: 'center', backgroundColor: C.purplePastel },
  addBtnText: { fontSize: 13, fontWeight: '700', color: C.purpleDark },
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { backgroundColor: C.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 44 },
  handle: { width: 36, height: 4, backgroundColor: C.purpleMid, borderRadius: 2, alignSelf: 'center', marginBottom: 20 },
  sheetTitle: { fontSize: 22, fontWeight: '300', color: C.text, marginBottom: 20 },
  fieldLabel: { fontSize: 10, fontWeight: '700', color: C.textMuted, letterSpacing: 1, marginBottom: 6 },
  input: { backgroundColor: C.white, borderWidth: 1.5, borderColor: C.border, borderRadius: R.md, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: C.text },
  iconChip: { width: 46, height: 46, borderRadius: 13, borderWidth: 1.5, borderColor: C.border, backgroundColor: C.white, justifyContent: 'center', alignItems: 'center', marginRight: 8 },
  iconChipOn: { borderColor: C.aqua, backgroundColor: C.aquaLight },
  saveBtn: { backgroundColor: C.aqua, borderRadius: R.lg, paddingVertical: 16, alignItems: 'center' },
  saveBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
});
