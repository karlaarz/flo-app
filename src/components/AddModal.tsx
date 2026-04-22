import React, { useCallback, useState } from 'react';
import {
  Modal, View, Text, TextInput, TouchableOpacity,
  StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import { C, R, CATEGORIES } from '../constants/theme';
import { addTransaction, addIncomeSource, getCreditCards, updateCreditCard, getConfig, CreditCard } from '../utils/storage';
import { syncTransaction } from '../utils/sheets';

interface Props {
  visible: boolean;
  type: 'expense' | 'income';
  onClose: () => void;
  onSaved: () => void;
}

export default function AddModal({ visible, type, onClose, onSaved }: Props) {
  const [amount, setAmount]     = useState('');
  const [desc, setDesc]         = useState('');
  const [category, setCategory] = useState('despensa');
  const [cardId, setCardId]     = useState<string | null>(null);
  const [cards, setCards]       = useState<CreditCard[]>([]);
  const [sym, setSym]           = useState('$');
  const [saving, setSaving]     = useState(false);

  const load = useCallback(async () => {
    const [cs, cfg] = await Promise.all([getCreditCards(), getConfig()]);
    setCards(cs); setSym(cfg.currencySymbol);
  }, []);

  React.useEffect(() => { if (visible) load(); }, [visible]);

  const reset = () => { setAmount(''); setDesc(''); setCategory('despensa'); setCardId(null); };

  const handleSave = async () => {
    const num = parseFloat(amount.replace(',', '.'));
    if (!num || num <= 0) { Alert.alert('Monto inválido'); return; }
    if (!desc.trim()) { Alert.alert('Descripción requerida'); return; }
    setSaving(true);
    try {
      if (type === 'expense') {
        const tx = await addTransaction({ type: 'expense', amount: num, description: desc.trim(), category, cardId: cardId || undefined });
        if (cardId) {
          const card = cards.find(c => c.id === cardId);
          if (card) await updateCreditCard(cardId, { monthlySpend: (card.monthlySpend || 0) + num });
        }
        syncTransaction(tx).catch(() => {}); // sync en background
      } else {
        await addIncomeSource({ label: desc.trim(), amount: num, type: 'extra' });
        const tx = await addTransaction({ type: 'income', amount: num, description: desc.trim(), category: 'ingreso' });
        syncTransaction(tx).catch(() => {});
      }
      reset(); onSaved();
    } catch { Alert.alert('Error al guardar'); }
    finally { setSaving(false); }
  };

  const isExpense = type === 'expense';

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView style={s.overlay} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <TouchableOpacity style={s.backdrop} activeOpacity={1} onPress={onClose} />
        <View style={s.sheet}>
          <View style={s.handle} />
          <Text style={s.title}>{isExpense ? 'Nuevo gasto' : 'Ingreso extra'}</Text>
          <Text style={s.label}>MONTO</Text>
          <View style={s.amtRow}>
            <Text style={s.amtSym}>{sym}</Text>
            <TextInput style={s.amtInput} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" placeholder="0.00" placeholderTextColor={C.textMuted} autoFocus />
          </View>
          <Text style={[s.label, { marginTop: 14 }]}>DESCRIPCIÓN</Text>
          <TextInput style={s.input} value={desc} onChangeText={setDesc} placeholder={isExpense ? '¿En qué gastaste?' : '¿De dónde viene?'} placeholderTextColor={C.textMuted} />
          {isExpense && (
            <>
              <Text style={[s.label, { marginTop: 14 }]}>CATEGORÍA</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {CATEGORIES.map(cat => (
                  <TouchableOpacity key={cat.id} style={[s.catChip, category === cat.id && s.catChipOn]} onPress={() => setCategory(cat.id)}>
                    <Text style={{ fontSize: 18 }}>{cat.id==='despensa'?'🛒':cat.id==='comida'?'🍔':cat.id==='transporte'?'🚗':cat.id==='salud'?'🏥':cat.id==='ocio'?'🎉':cat.id==='ropa'?'👕':cat.id==='educacion'?'📚':'📦'}</Text>
                    <Text style={[s.catLabel, category === cat.id && { color: C.purpleDark }]}>{cat.label}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </>
          )}
          {isExpense && cards.length > 0 && (
            <>
              <Text style={[s.label, { marginTop: 14 }]}>TARJETA (OPCIONAL)</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <TouchableOpacity style={[s.cardChip, !cardId && s.cardChipOn]} onPress={() => setCardId(null)}>
                  <Text style={[s.cardChipText, !cardId && { color: C.purpleDark }]}>Efectivo / otro</Text>
                </TouchableOpacity>
                {cards.map(card => (
                  <TouchableOpacity key={card.id} style={[s.cardChip, cardId === card.id && s.cardChipOn]} onPress={() => setCardId(card.id)}>
                    <View style={[s.cardDot, { backgroundColor: card.color }]} />
                    <Text style={[s.cardChipText, cardId === card.id && { color: C.purpleDark }]}>{card.name.split(' ')[0]} •{card.lastFour}</Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </>
          )}
          <TouchableOpacity style={[s.saveBtn, { backgroundColor: isExpense ? C.purple : C.aqua }]} onPress={handleSave} disabled={saving}>
            <Text style={s.saveBtnText}>{saving ? 'Guardando...' : 'Guardar'}</Text>
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: { backgroundColor: C.bg, borderTopLeftRadius: 28, borderTopRightRadius: 28, padding: 24, paddingBottom: 44 },
  handle: { width: 36, height: 4, backgroundColor: C.purpleMid, borderRadius: 2, alignSelf: 'center', marginBottom: 20 },
  title: { fontSize: 22, fontWeight: '300', color: C.text, marginBottom: 18 },
  label: { fontSize: 10, fontWeight: '700', color: C.textMuted, letterSpacing: 1, marginBottom: 8 },
  amtRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: C.white, borderWidth: 1.5, borderColor: C.border, borderRadius: R.md, paddingHorizontal: 14 },
  amtSym: { fontSize: 22, color: C.textMuted, marginRight: 4 },
  amtInput: { flex: 1, fontSize: 30, fontWeight: '300', color: C.text, paddingVertical: 12 },
  input: { backgroundColor: C.white, borderWidth: 1.5, borderColor: C.border, borderRadius: R.md, paddingHorizontal: 14, paddingVertical: 12, fontSize: 15, color: C.text },
  catChip: { alignItems: 'center', backgroundColor: C.white, borderWidth: 1.5, borderColor: C.border, borderRadius: R.md, paddingHorizontal: 12, paddingVertical: 9, marginRight: 8, marginTop: 4 },
  catChipOn: { backgroundColor: C.purplePastel, borderColor: C.purple },
  catLabel: { fontSize: 10, fontWeight: '700', color: C.textMuted, marginTop: 4 },
  cardChip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: C.white, borderWidth: 1.5, borderColor: C.border, borderRadius: R.full, paddingHorizontal: 12, paddingVertical: 8, marginRight: 8, marginTop: 4 },
  cardChipOn: { backgroundColor: C.purplePastel, borderColor: C.purple },
  cardChipText: { fontSize: 12, fontWeight: '600', color: C.textSec },
  cardDot: { width: 10, height: 10, borderRadius: 5 },
  saveBtn: { borderRadius: R.lg, paddingVertical: 16, alignItems: 'center', marginTop: 20 },
  saveBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
});
