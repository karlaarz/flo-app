import React, { useCallback, useState } from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet, TextInput, Alert, StatusBar, ActivityIndicator } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { C, R, CURRENCIES, CATEGORIES } from '../constants/theme';
import { getConfig, saveConfig, getVariableBudgets, saveVariableBudget, AppConfig } from '../utils/storage';
import { syncToSheets } from '../utils/sheets';

export default function ConfigScreen() {
  const [config, setConfig] = useState<AppConfig>({ userName: 'Karla', currencyCode: 'MXN', currencySymbol: '$' });
  const [name, setName] = useState('Karla');
  const [varBudgets, setVarBudgets] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle'|'ok'|'error'>('idle');

  const load = useCallback(async () => {
    const [cfg, vb] = await Promise.all([getConfig(), getVariableBudgets()]);
    setConfig(cfg); setName(cfg.userName);
    const map: Record<string, string> = {};
    vb.forEach(v => { map[v.categoryId] = String(v.budget); });
    setVarBudgets(map);
  }, []);

  useFocusEffect(useCallback(() => { load(); }, [load]));

  const saveName = async () => {
    if (!name.trim()) return;
    const c = { ...config, userName: name.trim() };
    await saveConfig(c); setConfig(c);
    setSaved(true); setTimeout(() => setSaved(false), 1500);
  };

  const selectCurrency = async (cur: typeof CURRENCIES[0]) => {
    const c = { ...config, currencyCode: cur.code, currencySymbol: cur.symbol };
    await saveConfig(c); setConfig(c);
  };

  const handleSync = async () => {
    setSyncing(true); setSyncStatus('idle');
    const ok = await syncToSheets();
    setSyncing(false); setSyncStatus(ok ? 'ok' : 'error');
    if (!ok) Alert.alert('Error', 'Verifica credenciales en src/constants/credentials.ts');
    setTimeout(() => setSyncStatus('idle'), 3000);
  };

  const catEmoji: Record<string,string> = { despensa:'🛒',comida:'🍔',transporte:'🚗',salud:'🏥',ocio:'🎉',ropa:'👕',educacion:'📚',otros:'📦' };

  return (
    <View style={s.root}>
      <StatusBar barStyle="dark-content" />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 40 }}>
        <View style={{ paddingHorizontal: 24, paddingTop: 56, paddingBottom: 8 }}>
          <Text style={s.title}>Configuración</Text>
        </View>

        <View style={s.section}>
          <Text style={s.secTtl}>Tu nombre</Text>
          <View style={s.card}>
            <Text style={s.lbl}>CÓMO TE SALUDA LA APP</Text>
            <View style={{ flexDirection:'row', gap:10, alignItems:'center' }}>
              <TextInput style={[s.input,{flex:1}]} value={name} onChangeText={setName} placeholder="Tu nombre" placeholderTextColor={C.textMuted} onSubmitEditing={saveName} returnKeyType="done" />
              <TouchableOpacity style={s.saveBtn} onPress={saveName}>
                <Text style={s.saveBtnTxt}>{saved ? '✓' : 'Guardar'}</Text>
              </TouchableOpacity>
            </View>
            <Text style={{ fontSize:12, color:C.textMuted, marginTop:10 }}>Vista previa: <Text style={{ color:C.pinkMid, fontStyle:'italic' }}>Hola, {name||'Karla'}.</Text></Text>
          </View>
        </View>

        <View style={s.section}>
          <Text style={s.secTtl}>Divisa</Text>
          <View style={s.card}>
            {CURRENCIES.map((cur,i) => (
              <TouchableOpacity key={cur.code} style={[s.row, i===CURRENCIES.length-1&&{borderBottomWidth:0}]} onPress={() => selectCurrency(cur)}>
                <View style={{ flexDirection:'row', alignItems:'center', gap:12 }}>
                  <View style={s.symBox}><Text style={s.symTxt}>{cur.symbol}</Text></View>
                  <View><Text style={s.cCode}>{cur.code}</Text><Text style={s.cName}>{cur.name}</Text></View>
                </View>
                {config.currencyCode === cur.code && <Text style={{ fontSize:16, color:C.purple, fontWeight:'700' }}>✓</Text>}
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={s.section}>
          <Text style={s.secTtl}>Budget mensual por categoría</Text>
          <Text style={{ fontSize:12, color:C.textMuted, marginBottom:12, lineHeight:18 }}>Aparecerá en Fijos con indicador over/under.</Text>
          <View style={s.card}>
            {CATEGORIES.map((cat,i) => (
              <View key={cat.id} style={[s.row, i===CATEGORIES.length-1&&{borderBottomWidth:0}]}>
                <View style={[s.catIco,{backgroundColor:cat.color}]}><Text style={{fontSize:16}}>{catEmoji[cat.id]}</Text></View>
                <Text style={{ flex:1, fontSize:13, fontWeight:'500', color:C.text }}>{cat.label}</Text>
                <View style={s.catInputWrap}>
                  <Text style={{ fontSize:13, color:C.textMuted, marginRight:3 }}>{config.currencySymbol}</Text>
                  <TextInput style={{ fontSize:14, fontWeight:'700', color:C.text, minWidth:60 }}
                    value={varBudgets[cat.id]||''} onChangeText={v => setVarBudgets(p=>({...p,[cat.id]:v}))}
                    onBlur={() => saveVariableBudget(cat.id, parseFloat(varBudgets[cat.id]||'0')||0)}
                    keyboardType="decimal-pad" placeholder="0" placeholderTextColor={C.textMuted} />
                </View>
              </View>
            ))}
          </View>
        </View>

        <View style={s.section}>
          <Text style={s.secTtl}>Google Sheets</Text>
          <View style={s.card}>
            <Text style={{ fontSize:12, color:C.textMuted, lineHeight:18, marginBottom:14 }}>Sincroniza todos tus datos. Ocurre automáticamente al registrar, o manualmente aquí.</Text>
            <TouchableOpacity style={[s.syncBtn, syncStatus==='ok'&&{backgroundColor:C.aqua}, syncStatus==='error'&&{backgroundColor:C.danger}]} onPress={handleSync} disabled={syncing}>
              {syncing ? <ActivityIndicator color="#fff" /> :
                <Text style={{ fontSize:14, fontWeight:'700', color:'#fff' }}>
                  {syncStatus==='ok'?'✓ Sincronizado':syncStatus==='error'?'✗ Error — revisa credenciales':'↑ Sincronizar todo ahora'}
                </Text>}
            </TouchableOpacity>
            <View style={{ backgroundColor:C.purplePastel, borderRadius:R.md, padding:12 }}>
              <Text style={{ fontSize:11, color:C.textMuted, lineHeight:17 }}>
                Para conectar: abre{'\n'}
                <Text style={{ fontWeight:'700', color:C.purpleDark }}>src/constants/credentials.ts</Text>{'\n'}
                y pega tu Spreadsheet ID y credenciales del JSON de Google Cloud.
              </Text>
            </View>
          </View>
        </View>

        <View style={[s.section]}>
          <View style={[s.card,{alignItems:'center',paddingVertical:24}]}>
            <Text style={{fontSize:36,marginBottom:8}}>🌿</Text>
            <Text style={{fontSize:24,fontWeight:'300',color:C.text,marginBottom:4}}>Flo</Text>
            <Text style={{fontSize:12,color:C.textMuted}}>Versión 1.0</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex:1, backgroundColor:C.bg },
  title: { fontSize:36, fontWeight:'300', color:C.text },
  section: { marginHorizontal:24, marginTop:24 },
  secTtl: { fontSize:10, fontWeight:'700', color:C.textMuted, letterSpacing:1, textTransform:'uppercase', marginBottom:10 },
  card: { backgroundColor:C.white, borderRadius:R.xl, borderWidth:1, borderColor:C.border, overflow:'hidden', padding:16 },
  lbl: { fontSize:10, fontWeight:'700', color:C.textMuted, letterSpacing:1, marginBottom:8 },
  input: { backgroundColor:C.bg, borderWidth:1.5, borderColor:C.border, borderRadius:R.md, paddingHorizontal:14, paddingVertical:12, fontSize:15, color:C.text },
  saveBtn: { backgroundColor:C.purple, borderRadius:R.md, paddingHorizontal:16, paddingVertical:12 },
  saveBtnTxt: { fontSize:13, fontWeight:'700', color:'#fff' },
  row: { flexDirection:'row', alignItems:'center', justifyContent:'space-between', paddingVertical:12, borderBottomWidth:1, borderBottomColor:C.borderLight },
  symBox: { width:36, height:36, borderRadius:10, backgroundColor:C.purplePastel, justifyContent:'center', alignItems:'center' },
  symTxt: { fontSize:15, fontWeight:'700', color:C.purpleDark },
  cCode: { fontSize:13, fontWeight:'700', color:C.text },
  cName: { fontSize:11, color:C.textMuted, marginTop:1 },
  catIco: { width:32, height:32, borderRadius:10, justifyContent:'center', alignItems:'center', flexShrink:0 },
  catInputWrap: { flexDirection:'row', alignItems:'center', backgroundColor:C.bg, borderWidth:1, borderColor:C.border, borderRadius:R.md, paddingHorizontal:8, paddingVertical:6, minWidth:90 },
  syncBtn: { backgroundColor:C.purple, borderRadius:R.lg, paddingVertical:14, alignItems:'center', marginBottom:14 },
});
