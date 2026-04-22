import React, { useCallback, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  Modal, TextInput, Alert, KeyboardAvoidingView, Platform, StatusBar,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { C, R } from '../constants/theme';
import { getCreditCards, addCreditCard, updateCreditCard, deleteCreditCard, getConfig, fmt, CreditCard, daysUntilDay } from '../utils/storage';

const CARD_COLORS = [
  { bg: '#534AB7', label: 'Morado' },
  { bg: '#2C2C2A', label: 'Negro' },
  { bg: '#1D9E75', label: 'Verde' },
  { bg: '#D4537E', label: 'Rosa' },
  { bg: '#BA7517', label: 'Dorado' },
  { bg: '#185FA5', label: 'Azul' },
];

export default function TarjetasScreen() {
  const [cards, setCards] = useState<CreditCard[]>([]);
  const [sym, setSym] = useState('$');
  const [modal, setModal] = useState(false);
  const [editCard, setEditCard] = useState<CreditCard | null>(null);
  const [fName, setFName] = useState('');
  const [fLast, setFLast] = useState('');
  const [fColor, setFColor] = useState(CARD_COLORS[0].bg);
  const [fCutDay, setFCutDay] = useState('1');
  const [fPayDay, setFPayDay] = useState('20');
  const [fDebt, setFDebt] = useState('');

  const load = useCallback(async () => {
    const [cs, cfg] = await Promise.all([getCreditCards(), getConfig()]);
    setCards(cs);
    setSym(cfg.currencySymbol);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const openAdd = () => {
    setEditCard(null);
    setFName(''); setFLast(''); setFColor(CARD_COLORS[0].bg);
    setFCutDay('1'); setFPayDay('20'); setFDebt('');
    setModal(true);
  };

  const openEdit = (card: CreditCard) => {
    setEditCard(card);
    setFName(card.name); setFLast(card.lastFour); setFColor(card.color);
    setFCutDay(String(card.cutDay)); setFPayDay(String(card.payDay)); setFDebt(String(card.currentDebt));
    setModal(true);
  };

  const handleSave = async () => {
    if (!fName.trim()) { Alert.alert('Nombre requerido'); return; }
    const data = {
      name: fName.trim(),
      lastFour: fLast.slice(-4) || '0000',
      color: fColor,
      cutDay: Math.min(31, Math.max(1, parseInt(fCutDay) || 1)),
      payDay: Math.min(31, Math.max(1, parseInt(fPayDay) || 1)),
      currentDebt: parseFloat(fDebt.replace(',', '.')) || 0,
    };
    if (editCard) {
      await updateCreditCard(editCard.id, data);
    } else {
      await addCreditCard(data);
    }
    setModal(false);
    load();
  };

  const handleDelete = (id: string, name: string) => {
    Alert.alert('Eliminar', `¿Eliminar tarjeta "${name}"?`, [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: async () => { await deleteCreditCard(id); load(); } },
    ]);
  };

  const totalDebt = cards.reduce((s, c) => s + c.currentDebt, 0);

  return (
    <View style={s.root}>
      <StatusBar barStyle="light-content" backgroundColor={C.purpleLight} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>

        {/* Header */}
        <View style={s.header}>
          <Text style={s.title}>Mis Tarjetas</Text>
          <Text style={s.sub}>{cards.length} tarjeta{cards.length !== 1 ? 's' : ''} activa{cards.length !== 1 ? 's' : ''}</Text>
          {cards.length > 0 && (
            <View style={s.totalDebtBadge}>
              <Text style={s.totalDebtLabel}>Deuda total</Text>
              <Text style={s.totalDebtVal}>{fmt(totalDebt, sym)}</Text>
            </View>
          )}
        </View>

        {cards.length === 0 && (
          <View style={s.empty}>
            <Text style={{ fontSize: 40, marginBottom: 12 }}>💳</Text>
            <Text style={s.emptyText}>Sin tarjetas registradas</Text>
            <Text style={s.emptySub}>Toca el botón de abajo para agregar tu primera tarjeta</Text>
          </View>
        )}

        {cards.map(card => {
          const daysCut = daysUntilDay(card.cutDay);
          return (
            <View key={card.id} style={s.cardWrap}>
              {/* Plastic card */}
              <TouchableOpacity style={[s.plastic, { backgroundColor: card.color }]} onPress={() => openEdit(card)} onLongPress={() => handleDelete(card.id, card.name)} activeOpacity={0.85}>
                <View style={s.plasticTop}>
                  <Text style={s.plasticName}>{card.name}</Text>
                  <Text style={s.plasticWifi}>〰</Text>
                </View>
                <Text style={s.plasticNum}>•••• •••• •••• {card.lastFour || '0000'}</Text>
                <View style={s.plasticBottom}>
                  <View>
                    <Text style={s.plasticDebtL}>Saldo a pagar</Text>
                    <Text style={s.plasticDebt}>{fmt(card.currentDebt, sym)}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={s.plasticDebtL}>Gastado este mes</Text>
                    <Text style={s.plasticMes}>{fmt(card.monthlySpend || 0, sym)}</Text>
                  </View>
                </View>
              </TouchableOpacity>

              {/* Countdown */}
              <View style={s.counter}>
                <View style={s.counterIco}><Text style={{ fontSize: 16 }}>⏱️</Text></View>
                <Text style={s.counterTxt}>
                  Faltan <Text style={{ fontWeight: '700' }}>{daysCut} días</Text> para que corte la {card.name.split(' ')[0]}
                </Text>
                <Text style={s.counterNum}>{daysCut}</Text>
              </View>

              {/* Info rows */}
              <View style={s.infoCard}>
                {[
                  { label: '✂️  Fecha de corte',      val: `Día ${card.cutDay} de cada mes`, accent: true },
                  { label: '📅  Fecha de pago',        val: `Día ${card.payDay} de cada mes`, accent: false },
                  { label: '📈  Gastado este mes',     val: fmt(card.monthlySpend || 0, sym), accent: false },
                  { label: '⚠️  Saldo total a pagar',  val: fmt(card.currentDebt, sym), danger: true },
                ].map((row, i) => (
                  <View key={i} style={[s.infoRow, i === 3 && { borderBottomWidth: 0 }]}>
                    <Text style={s.infoLabel}>{row.label}</Text>
                    <Text style={[s.infoVal, row.accent && { color: C.purpleDark }, (row as any).danger && { color: C.danger }]}>
                      {row.val}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          );
        })}

        <TouchableOpacity style={s.addBtn} onPress={openAdd}>
          <Text style={s.addBtnText}>+ Agregar tarjeta</Text>
        </TouchableOpacity>
      </ScrollView>

      {/* Modal */}
      <Modal visible={modal} transparent animationType="slide" onRequestClose={() => setModal(false)}>
        <KeyboardAvoidingView style={s.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={() => setModal(false)} />
          <View style={s.sheet}>
            <View style={s.handle} />
            <Text style={s.sheetTitle}>{editCard ? 'Editar tarjeta' : 'Nueva tarjeta'}</Text>

            <Text style={s.fieldLabel}>COLOR</Text>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 14 }}>
              {CARD_COLORS.map(col => (
                <TouchableOpacity key={col.bg} onPress={() => setFColor(col.bg)}
                  style={[s.colorDot, { backgroundColor: col.bg }, fColor === col.bg && s.colorDotOn]} />
              ))}
            </View>

            <Text style={s.fieldLabel}>NOMBRE DE LA TARJETA</Text>
            <TextInput style={[s.input, { marginBottom: 12 }]} value={fName} onChangeText={setFName} placeholder="Ej: Amex Gold, Visa Banamex..." placeholderTextColor={C.textMuted} />

            <Text style={s.fieldLabel}>ÚLTIMOS 4 DÍGITOS</Text>
            <TextInput style={[s.input, { marginBottom: 12 }]} value={fLast} onChangeText={setFLast} keyboardType="number-pad" placeholder="0000" maxLength={4} placeholderTextColor={C.textMuted} />

            <View style={{ flexDirection: 'row', gap: 10, marginBottom: 12 }}>
              <View style={{ flex: 1 }}>
                <Text style={s.fieldLabel}>DÍA DE CORTE</Text>
                <TextInput style={s.input} value={fCutDay} onChangeText={setFCutDay} keyboardType="number-pad" placeholder="1" placeholderTextColor={C.textMuted} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.fieldLabel}>DÍA DE PAGO</Text>
                <TextInput style={s.input} value={fPayDay} onChangeText={setFPayDay} keyboardType="number-pad" placeholder="20" placeholderTextColor={C.textMuted} />
              </View>
            </View>

            <Text style={s.fieldLabel}>SALDO ACTUAL A PAGAR</Text>
            <TextInput style={[s.input, { marginBottom: 20 }]} value={fDebt} onChangeText={setFDebt} keyboardType="decimal-pad" placeholder="$0.00" placeholderTextColor={C.textMuted} />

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
  header: { backgroundColor: C.purpleLight, paddingHorizontal: 24, paddingTop: 56, paddingBottom: 24 },
  title: { fontSize: 36, fontWeight: '300', color: '#fff' },
  sub: { fontSize: 12, color: 'rgba(255,255,255,0.6)', marginTop: 4 },
  totalDebtBadge: { marginTop: 14, backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: R.lg, padding: 14 },
  totalDebtLabel: { fontSize: 9, color: 'rgba(255,255,255,0.6)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 3 },
  totalDebtVal: { fontSize: 28, fontWeight: '300', color: '#fff' },
  cardWrap: { marginHorizontal: 24, marginTop: 20 },
  plastic: { borderRadius: 20, padding: 22, marginBottom: 12 },
  plasticTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  plasticName: { fontSize: 20, fontWeight: '300', color: 'rgba(255,255,255,0.92)' },
  plasticWifi: { fontSize: 18, color: 'rgba(255,255,255,0.35)', transform: [{ rotate: '90deg' }] },
  plasticNum: { fontSize: 11, color: 'rgba(255,255,255,0.4)', letterSpacing: 2.5, marginBottom: 16 },
  plasticBottom: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  plasticDebtL: { fontSize: 8, color: 'rgba(255,255,255,0.45)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 3 },
  plasticDebt: { fontSize: 24, fontWeight: '300', color: '#fff' },
  plasticMes: { fontSize: 16, fontWeight: '300', color: 'rgba(255,255,255,0.75)' },
  counter: { backgroundColor: C.purplePastel, borderRadius: R.lg, padding: 14, marginBottom: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  counterIco: { width: 34, height: 34, borderRadius: 10, backgroundColor: '#fff', justifyContent: 'center', alignItems: 'center' },
  counterTxt: { flex: 1, fontSize: 12, color: C.purpleDark, lineHeight: 18 },
  counterNum: { fontSize: 28, fontWeight: '300', color: C.purpleDeep },
  infoCard: { backgroundColor: C.white, borderRadius: R.lg, borderWidth: 1, borderColor: C.border, overflow: 'hidden' },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12, borderBottomWidth: 1, borderBottomColor: C.borderLight },
  infoLabel: { fontSize: 12, color: C.textMuted },
  infoVal: { fontSize: 12, fontWeight: '700', color: C.text },
  empty: { alignItems: 'center', paddingVertical: 60 },
  emptyText: { fontSize: 16, fontWeight: '700', color: C.textSec, marginBottom: 8 },
  emptySub: { fontSize: 13, color: C.textMuted, textAlign: 'center', paddingHorizontal: 40 },
  addBtn: { marginHorizontal: 24, marginTop: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.purpleMid, borderRadius: R.lg, padding: 15, alignItems: 'center', backgroundColor: C.purplePastel },
  addBtnText: { fontSize: 14, fontWeight: '700', color: C.purpleDark },
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { backgroundColor: C.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 44 },
  handle: { width: 36, height: 4, backgroundColor: C.purpleMid, borderRadius: 2, alignSelf: 'center', marginBottom: 20 },
  sheetTitle: { fontSize: 22, fontWeight: '300', color: C.text, marginBottom: 20 },
  fieldLabel: { fontSize: 10, fontWeight: '700', color: C.textMuted, letterSpacing: 1, marginBottom: 8 },
  input: { backgroundColor: C.white, borderWidth: 1.5, borderColor: C.border, borderRadius: R.md, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: C.text },
  colorDot: { width: 36, height: 36, borderRadius: 18 },
  colorDotOn: { borderWidth: 3, borderColor: C.purple },
  saveBtn: { backgroundColor: C.purpleDark, borderRadius: R.lg, paddingVertical: 16, alignItems: 'center' },
  saveBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
});
