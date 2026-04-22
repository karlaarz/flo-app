import React, { useCallback, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  StatusBar, RefreshControl, Dimensions,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';
import Svg, { Circle, Text as SvgText } from 'react-native-svg';
import { C, R, CATEGORIES } from '../constants/theme';
import { getMonthSummary, getConfig, fmt, Transaction, AppConfig } from '../utils/storage';
import AddModal from '../components/AddModal';

const SIZE = 92;
const R_CIRCLE = 32;
const CIRCUMFERENCE = 2 * Math.PI * R_CIRCLE;

function DonutChart({ byCategory, total }: { byCategory: Record<string, number>; total: number }) {
  const segments = CATEGORIES.map(cat => ({
    ...cat,
    amount: byCategory[cat.id] || 0,
  })).filter(c => c.amount > 0);

  const colors = ['#F4C0D1', '#9FE1CB', '#FAC775', '#CECBF6', '#AFA9EC', '#F0997B', '#5DCAA5', '#EF9F27'];
  let offset = 0;

  return (
    <Svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`}>
      <Circle cx={SIZE / 2} cy={SIZE / 2} r={R_CIRCLE} fill="none"
        stroke="rgba(255,255,255,0.08)" strokeWidth={13} />
      {segments.map((seg, i) => {
        const pct = total > 0 ? seg.amount / total : 0;
        const dash = pct * CIRCUMFERENCE;
        const gap = CIRCUMFERENCE - dash;
        const el = (
          <Circle key={seg.id} cx={SIZE / 2} cy={SIZE / 2} r={R_CIRCLE}
            fill="none" stroke={colors[i % colors.length]} strokeWidth={13}
            strokeDasharray={`${dash} ${gap}`}
            strokeDashoffset={-offset}
            transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`} />
        );
        offset += dash;
        return el;
      })}
      <SvgText x={SIZE / 2} y={SIZE / 2 - 4} textAnchor="middle"
        fontSize={8} fill="rgba(255,255,255,0.45)" fontFamily="System">total</SvgText>
      <SvgText x={SIZE / 2} y={SIZE / 2 + 10} textAnchor="middle"
        fontSize={11} fontWeight="700" fill="#fff" fontFamily="System">
        {total >= 1000 ? `$${Math.round(total / 1000)}K` : `$${Math.round(total)}`}
      </SvgText>
    </Svg>
  );
}

export default function HomeScreen() {
  const now = new Date();
  const [summary, setSummary] = useState<any>({ totalIncome: 0, totalExpenses: 0, totalFixed: 0, available: 0, byCategory: {}, transactions: [] });
  const [config, setConfig] = useState<AppConfig>({ userName: 'Karla', currencyCode: 'MXN', currencySymbol: '$' });
  const [modal, setModal] = useState<null | 'expense' | 'income'>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    const [s, cfg] = await Promise.all([
      getMonthSummary(now.getFullYear(), now.getMonth()),
      getConfig(),
    ]);
    setSummary(s);
    setConfig(cfg);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const onRefresh = async () => { setRefreshing(true); await load(); setRefreshing(false); };

  const recent: Transaction[] = (summary.transactions || []).slice(0, 5);
  const sym = config.currencySymbol;

  const legendItems = CATEGORIES.map((cat, i) => ({
    ...cat,
    amount: summary.byCategory[cat.id] || 0,
    color: ['#F4C0D1','#9FE1CB','#FAC775','#CECBF6','#AFA9EC','#F0997B','#5DCAA5','#EF9F27'][i],
  })).filter(c => c.amount > 0).slice(0, 5);

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" backgroundColor={C.purple} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#fff" />}
        contentContainerStyle={s.scroll}
      >
        {/* Header */}
        <View style={s.header}>
          <Text style={s.date}>{format(now, "EEEE, d 'de' MMMM · yyyy", { locale: es }).toUpperCase()}</Text>
          <Text style={s.hola}>Hola,{'\n'}<Text style={s.nombre}>{config.userName}.</Text></Text>
          <Text style={s.sub}>¿Qué compraste ahora?</Text>
        </View>

        {/* Mic */}
        <View style={s.micWrap}>
          <View style={s.micRing}>
            <View style={s.micCore}>
              <Text style={s.micEmoji}>🎙️</Text>
            </View>
          </View>
          <Text style={s.micLabel}>Toca para grabar</Text>
          <Text style={s.micSub}>próximamente</Text>
        </View>

        {/* Manual */}
        <TouchableOpacity style={s.manualBtn} onPress={() => setModal('expense')}>
          <Text style={s.manualText}>✏️  Ingresar manualmente</Text>
        </TouchableOpacity>

        {/* Balance card */}
        <View style={s.balCard}>
          <Text style={s.balLabel}>Balance del mes</Text>
          <Text style={s.balAmt}>{fmt(Math.max(0, summary.available), sym)}</Text>
          <Text style={s.balSub}>te sobra este mes</Text>

          <View style={s.chartRow}>
            <DonutChart byCategory={summary.byCategory} total={summary.totalIncome} />
            <View style={s.legend}>
              <View style={s.legItem}>
                <View style={[s.legDot, { backgroundColor: '#F4C0D1' }]} />
                <Text style={s.legName}>Fijos</Text>
                <Text style={s.legVal}>{fmt(summary.totalFixed, sym)}</Text>
              </View>
              {legendItems.map(item => (
                <View key={item.id} style={s.legItem}>
                  <View style={[s.legDot, { backgroundColor: item.color }]} />
                  <Text style={s.legName}>{item.label}</Text>
                  <Text style={s.legVal}>{fmt(item.amount, sym)}</Text>
                </View>
              ))}
              <View style={s.legItem}>
                <View style={[s.legDot, { backgroundColor: 'rgba(255,255,255,0.3)' }]} />
                <Text style={s.legName}>Libre</Text>
                <Text style={s.legVal}>{fmt(Math.max(0, summary.available), sym)}</Text>
              </View>
            </View>
          </View>

          <View style={s.pills}>
            {[
              { label: 'Ingresos', val: summary.totalIncome, color: C.aquaMid },
              { label: 'Fijos',    val: summary.totalFixed,  color: C.pinkMid },
              { label: 'Diarios',  val: summary.totalExpenses, color: C.pinkMid },
            ].map(p => (
              <View key={p.label} style={s.pill}>
                <Text style={s.pillLabel}>{p.label}</Text>
                <Text style={[s.pillVal, { color: p.color }]}>{fmt(p.val, sym)}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* Ingreso extra */}
        <TouchableOpacity style={s.incomeBtn} onPress={() => setModal('income')}>
          <Text style={s.incomeBtnText}>+ Registrar ingreso extra</Text>
        </TouchableOpacity>

        {/* Recientes */}
        {recent.length > 0 && (
          <View style={s.recentSection}>
            <Text style={s.secTtl}>Registros del mes</Text>
            {recent.map(tx => (
              <View key={tx.id} style={s.txRow}>
                <View style={s.txIco}>
                  <Text style={{ fontSize: 15 }}>
                    {tx.type === 'income' ? '💰' : tx.category === 'despensa' ? '🛒' : tx.category === 'comida' ? '🍔' : tx.category === 'transporte' ? '🚗' : '📦'}
                  </Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.txName} numberOfLines={1}>{tx.description.toLowerCase()}</Text>
                  <Text style={s.txDate}>{format(new Date(tx.date), "d MMM", { locale: es })}{tx.cardId ? ' · tarjeta' : ''}</Text>
                </View>
                <Text style={[s.txAmt, { color: tx.type === 'income' ? C.aquaMid : C.pinkMid }]}>
                  {tx.type === 'income' ? '+' : '-'}{fmt(tx.amount, sym)}
                </Text>
              </View>
            ))}
          </View>
        )}

        {recent.length === 0 && (
          <View style={s.empty}>
            <Text style={{ fontSize: 32, marginBottom: 10 }}>✨</Text>
            <Text style={s.emptyText}>Sin registros este mes</Text>
            <Text style={s.emptySub}>Toca el micrófono o ingresa manualmente</Text>
          </View>
        )}
      </ScrollView>

      <AddModal visible={!!modal} type={modal || 'expense'} onClose={() => setModal(null)} onSaved={() => { setModal(null); load(); }} />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.purple },
  scroll: { paddingBottom: 40 },
  header: { paddingHorizontal: 24, paddingTop: 56 },
  date: { fontSize: 9, color: 'rgba(255,255,255,0.5)', letterSpacing: 1.2, marginBottom: 8 },
  hola: { fontSize: 40, color: '#fff', fontWeight: '300', lineHeight: 44 },
  nombre: { color: C.pinkMid, fontStyle: 'italic' },
  sub: { fontSize: 13, color: 'rgba(255,255,255,0.5)', marginTop: 6 },
  micWrap: { alignItems: 'center', paddingVertical: 24 },
  micRing: { width: 128, height: 128, borderRadius: 64, backgroundColor: 'rgba(255,255,255,0.14)', justifyContent: 'center', alignItems: 'center' },
  micCore: { width: 94, height: 94, borderRadius: 47, backgroundColor: '#fff', justifyContent: 'center', alignItems: 'center' },
  micEmoji: { fontSize: 40 },
  micLabel: { fontSize: 13, color: 'rgba(255,255,255,0.6)', marginTop: 12 },
  micSub: { fontSize: 10, color: 'rgba(255,255,255,0.3)', marginTop: 3 },
  manualBtn: { marginHorizontal: 24, marginBottom: 18, backgroundColor: 'rgba(255,255,255,0.14)', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.25)', borderRadius: R.lg, padding: 13, alignItems: 'center' },
  manualText: { fontSize: 13, fontWeight: '700', color: '#fff' },
  balCard: { marginHorizontal: 24, backgroundColor: C.purpleDark, borderRadius: R.xl, padding: 18 },
  balLabel: { fontSize: 9, color: 'rgba(255,255,255,0.5)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4 },
  balAmt: { fontSize: 34, color: '#fff', fontWeight: '300', marginBottom: 2 },
  balSub: { fontSize: 10, color: 'rgba(255,255,255,0.35)', marginBottom: 14 },
  chartRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  legend: { flex: 1, gap: 6 },
  legItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legDot: { width: 7, height: 7, borderRadius: 4 },
  legName: { flex: 1, fontSize: 10, color: 'rgba(255,255,255,0.55)' },
  legVal: { fontSize: 10, fontWeight: '700', color: '#fff' },
  pills: { flexDirection: 'row', gap: 7, marginTop: 14, paddingTop: 14, borderTopWidth: 1, borderTopColor: 'rgba(255,255,255,0.1)' },
  pill: { flex: 1, backgroundColor: 'rgba(255,255,255,0.1)', borderRadius: 10, padding: 8 },
  pillLabel: { fontSize: 8, color: 'rgba(255,255,255,0.42)', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 3 },
  pillVal: { fontSize: 12, fontWeight: '700' },
  incomeBtn: { marginHorizontal: 24, marginTop: 14, backgroundColor: 'rgba(255,255,255,0.1)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.18)', borderRadius: R.lg, padding: 12, alignItems: 'center' },
  incomeBtnText: { fontSize: 13, fontWeight: '700', color: C.aquaMid },
  recentSection: { marginHorizontal: 24, marginTop: 16 },
  secTtl: { fontSize: 9, fontWeight: '700', color: 'rgba(255,255,255,0.42)', letterSpacing: 1.4, textTransform: 'uppercase', marginBottom: 9 },
  txRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: 'rgba(255,255,255,0.12)', borderRadius: R.lg, padding: 11, marginBottom: 7 },
  txIco: { width: 32, height: 32, borderRadius: 10, backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', alignItems: 'center' },
  txName: { fontSize: 13, fontWeight: '500', color: '#fff' },
  txDate: { fontSize: 10, color: 'rgba(255,255,255,0.38)', marginTop: 1 },
  txAmt: { fontSize: 13, fontWeight: '700' },
  empty: { alignItems: 'center', paddingVertical: 40 },
  emptyText: { fontSize: 15, fontWeight: '700', color: 'rgba(255,255,255,0.6)', marginBottom: 4 },
  emptySub: { fontSize: 12, color: 'rgba(255,255,255,0.35)', textAlign: 'center', paddingHorizontal: 40 },
});
