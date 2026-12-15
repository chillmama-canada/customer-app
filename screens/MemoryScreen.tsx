import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { fonts } from '../theme/typography';
import { useAuth } from '../contexts/AuthContext';
import {
  MIN_PASSPHRASE_LENGTH,
  VaultError,
  deleteAllMemory,
  fetchVault,
  getUnlockedKey,
  setUpVault,
  unlockVault,
} from '../services/memory/vault';
import {
  CATEGORY_LABELS,
  MEMORY_CATEGORIES,
  deleteFact,
  factText,
  loadFacts,
  type MemoryFact,
} from '../services/memory/knowledgeMap';
import { forgetConversation } from '../services/butlerApi';

type State = 'loading' | 'not-set-up' | 'locked' | 'unlocked' | 'error';

// Private memory (OPEN-QUESTIONS.md, decided 2026-12-13): what the Butler
// remembers, end-to-end encrypted with a passphrase only the customer knows.
// Kept until the customer deletes it; one fact at a time, or everything.
export function MemoryScreen() {
  const { customer } = useAuth();
  const customerId = customer?.id ?? '';
  const [state, setState] = useState<State>('loading');
  const [facts, setFacts] = useState<MemoryFact[]>([]);
  const [passphrase, setPassphrase] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const key = await getUnlockedKey(customerId);
      if (key) {
        setFacts(await loadFacts(key));
        setState('unlocked');
        return;
      }
      setState((await fetchVault()) ? 'locked' : 'not-set-up');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
      setState('error');
    }
  }, [customerId]);

  useEffect(() => {
    load();
  }, [load]);

  const submit = async () => {
    setError('');
    if (state === 'not-set-up') {
      if (passphrase.length < MIN_PASSPHRASE_LENGTH) {
        setError(`Use at least ${MIN_PASSPHRASE_LENGTH} characters.`);
        return;
      }
      if (passphrase !== confirm) {
        setError("The two passphrases don't match.");
        return;
      }
    }
    setBusy(true);
    try {
      if (state === 'not-set-up') await setUpVault(customerId, passphrase);
      else await unlockVault(customerId, passphrase);
      setPassphrase('');
      setConfirm('');
      await load();
    } catch (err) {
      setError(err instanceof VaultError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const forget = (fact: MemoryFact) => {
    Alert.alert('Forget this?', factText(fact), [
      { text: 'Keep', style: 'cancel' },
      {
        text: 'Forget',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteFact(fact.id);
            setFacts((prev) => prev.filter((f) => f.id !== fact.id));
          } catch (err) {
            setError(err instanceof Error ? err.message : "Couldn't delete that.");
          }
        },
      },
    ]);
  };

  const deleteEverything = () => {
    Alert.alert(
      'Delete all memory?',
      'This permanently deletes everything I remember about you and all ChillChat history, on every device. It cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete everything',
          style: 'destructive',
          onPress: async () => {
            setBusy(true);
            try {
              await deleteAllMemory(customerId);
              // Its conversations were deleted too; ChillChat starts a new one.
              await forgetConversation(customerId);
              setFacts([]);
              setState('not-set-up');
            } catch (err) {
              setError(err instanceof Error ? err.message : "Couldn't delete. Please try again.");
            } finally {
              setBusy(false);
            }
          },
        },
      ]
    );
  };

  const grouped = useMemo(
    () =>
      MEMORY_CATEGORIES.map((c) => ({ category: c, items: facts.filter((f) => f.category === c) })).filter(
        (g) => g.items.length > 0
      ),
    [facts]
  );

  if (state === 'loading') {
    return (
      <SafeAreaView style={styles.centered} edges={['bottom']}>
        <ActivityIndicator color={colors.brandDark} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.notice}>
          <Ionicons name="shield-checkmark" size={20} color={colors.brandDark} />
          <Text style={styles.noticeText}>
            Your memory is encrypted on this phone with a passphrase only you know. Chillmama stores it but can't read
            it, and it's never shared or combined with anyone else's.
          </Text>
        </View>

        {state === 'error' ? (
          <>
            <Text style={styles.error}>{error}</Text>
            <Pressable style={styles.primary} onPress={load}>
              <Text style={styles.primaryText}>Try again</Text>
            </Pressable>
          </>
        ) : null}

        {state === 'not-set-up' || state === 'locked' ? (
          <View style={styles.box}>
            <Text style={styles.title}>{state === 'not-set-up' ? 'Set up private memory' : 'Unlock your memory'}</Text>
            <Text style={styles.body}>
              {state === 'not-set-up'
                ? "Choose a passphrase. You'll need it if you reinstall the app or use a new phone. If you forget it, nobody can recover your memory, but you can delete it and start again."
                : 'Enter your memory passphrase to unlock what I remember on this phone.'}
            </Text>
            <TextInput
              testID="memory-passphrase"
              style={styles.input}
              value={passphrase}
              onChangeText={setPassphrase}
              placeholder="Passphrase"
              placeholderTextColor={colors.dim}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              editable={!busy}
            />
            {state === 'not-set-up' ? (
              <TextInput
                testID="memory-passphrase-confirm"
                style={styles.input}
                value={confirm}
                onChangeText={setConfirm}
                placeholder="Type it again"
                placeholderTextColor={colors.dim}
                secureTextEntry
                autoCapitalize="none"
                autoCorrect={false}
                editable={!busy}
              />
            ) : null}
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Pressable
              testID="memory-submit"
              style={[styles.primary, busy && styles.disabled]}
              onPress={submit}
              disabled={busy}
            >
              {busy ? (
                <ActivityIndicator color={colors.line} />
              ) : (
                <Text style={styles.primaryText}>{state === 'not-set-up' ? 'Turn on private memory' : 'Unlock'}</Text>
              )}
            </Pressable>
            {busy ? <Text style={styles.hint}>Securing your key. This takes a few seconds.</Text> : null}
            {state === 'locked' ? (
              <Pressable testID="memory-forgot" onPress={deleteEverything} disabled={busy}>
                <Text style={styles.link}>Forgot it? Delete my memory and start fresh</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {state === 'unlocked' ? (
          <>
            {grouped.length === 0 ? (
              <View style={styles.box}>
                <Text style={styles.title}>Nothing remembered yet</Text>
                <Text style={styles.body}>
                  When you mention a preference in ChillChat, like a language or an allergy, I'll ask before I
                  remember it.
                </Text>
              </View>
            ) : (
              grouped.map((g) => (
                <View key={g.category} style={styles.box}>
                  <Text style={styles.groupTitle}>{CATEGORY_LABELS[g.category]}</Text>
                  {g.items.map((f) => (
                    <View key={f.id} style={styles.factRow} testID={`memory-fact-${f.id}`}>
                      <Text style={styles.factText}>{factText(f)}</Text>
                      <Pressable
                        testID={`memory-forget-${f.id}`}
                        accessibilityLabel={`Forget: ${factText(f)}`}
                        hitSlop={10}
                        onPress={() => forget(f)}
                      >
                        <Ionicons name="trash-outline" size={18} color={colors.muted} />
                      </Pressable>
                    </View>
                  ))}
                </View>
              ))
            )}
            {error ? <Text style={styles.error}>{error}</Text> : null}
            <Pressable testID="memory-delete-all" style={styles.danger} onPress={deleteEverything} disabled={busy}>
              {busy ? (
                <ActivityIndicator color="#c0405a" />
              ) : (
                <Text style={styles.dangerText}>Delete all memory and chat history</Text>
              )}
            </Pressable>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.screenBg },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.screenBg },
  content: { padding: 18, gap: 14, paddingBottom: 110 },
  notice: {
    flexDirection: 'row',
    gap: 10,
    alignItems: 'flex-start',
    backgroundColor: colors.brandLight,
    borderRadius: 16,
    padding: 14,
  },
  noticeText: { flex: 1, fontFamily: fonts.bodySemiBold, fontSize: 13, lineHeight: 18, color: colors.line },
  box: {
    backgroundColor: colors.box,
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: 20,
    padding: 16,
    gap: 10,
  },
  title: { fontFamily: fonts.heading, fontSize: 18, color: colors.line },
  body: { fontFamily: fonts.bodyRegular, fontSize: 13.5, lineHeight: 19, color: colors.muted },
  input: {
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontFamily: fonts.bodyRegular,
    fontSize: 15,
    color: colors.line,
    backgroundColor: '#FFFFFF',
  },
  primary: {
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: 999,
    backgroundColor: colors.brand,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryText: { fontFamily: fonts.bodyExtraBold, fontSize: 15, color: colors.line },
  disabled: { opacity: 0.7 },
  hint: { fontFamily: fonts.bodyRegular, fontSize: 12, color: colors.muted, textAlign: 'center' },
  link: { fontFamily: fonts.bodyBold, fontSize: 13, color: '#c0405a', textAlign: 'center', marginTop: 4 },
  error: { fontFamily: fonts.bodyBold, fontSize: 13, color: '#c0405a' },
  groupTitle: { fontFamily: fonts.bodyExtraBold, fontSize: 12, color: colors.muted, textTransform: 'uppercase' },
  factRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  factText: { flex: 1, fontFamily: fonts.bodySemiBold, fontSize: 14.5, color: colors.line },
  danger: {
    borderWidth: 1.5,
    borderColor: '#c0405a',
    borderRadius: 999,
    paddingVertical: 13,
    alignItems: 'center',
  },
  dangerText: { fontFamily: fonts.bodyExtraBold, fontSize: 14, color: '#c0405a' },
});
