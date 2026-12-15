import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { fonts } from '../theme/typography';
import { factText } from '../services/memory/knowledgeMap';
import type { MemoryProposalChatMessage } from '../hooks/useChatMessages';

interface Props {
  message: MemoryProposalChatMessage;
  onAnswer: (accept: boolean) => void;
  onSetUpMemory: () => void;
}

// The Butler asks before remembering anything (decided 2026-12-13): nothing
// is stored unless the customer taps "Yes, remember".
export function MemoryProposalCard({ message, onAnswer, onSetUpMemory }: Props) {
  const { status, proposal } = message;

  return (
    <View style={styles.row}>
      <View style={styles.card} testID="memory-proposal">
        <View style={styles.header}>
          <Ionicons name="lock-closed" size={14} color={colors.muted} />
          <Text style={styles.headerText}>Shall I remember this?</Text>
        </View>
        <Text style={styles.fact}>{factText(proposal)}</Text>

        {status === 'pending' ? (
          <View style={styles.buttons}>
            <Pressable testID="memory-yes" style={[styles.button, styles.yes]} onPress={() => onAnswer(true)}>
              <Text style={styles.yesText}>Yes, remember</Text>
            </Pressable>
            <Pressable testID="memory-no" style={styles.button} onPress={() => onAnswer(false)}>
              <Text style={styles.noText}>No</Text>
            </Pressable>
          </View>
        ) : null}

        {status === 'saving' ? <ActivityIndicator style={styles.status} color={colors.brandDark} /> : null}
        {status === 'saved' ? (
          <Text style={[styles.status, styles.savedText]}>Remembered. Only you can read it.</Text>
        ) : null}
        {status === 'declined' ? <Text style={[styles.status, styles.mutedText]}>Not saved.</Text> : null}

        {status === 'needs-setup' ? (
          <View>
            <Text style={styles.setupText}>
              I keep what I remember locked with a passphrase only you know. Nobody else, not even Chillmama, can
              read it. Set it up once and I'll save this.
            </Text>
            <View style={styles.buttons}>
              <Pressable testID="memory-setup" style={[styles.button, styles.yes]} onPress={onSetUpMemory}>
                <Text style={styles.yesText}>Set up private memory</Text>
              </Pressable>
              <Pressable style={styles.button} onPress={() => onAnswer(false)}>
                <Text style={styles.noText}>Not now</Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    marginVertical: 4,
    paddingHorizontal: 12,
    alignItems: 'flex-start',
  },
  card: {
    width: '86%',
    backgroundColor: colors.box,
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: 18,
    padding: 14,
    gap: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  headerText: {
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    color: colors.muted,
  },
  fact: {
    fontFamily: fonts.bodyExtraBold,
    fontSize: 15,
    color: colors.line,
  },
  buttons: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
  },
  button: {
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 14,
    backgroundColor: colors.box,
  },
  yes: {
    backgroundColor: colors.brand,
  },
  yesText: {
    fontFamily: fonts.bodyExtraBold,
    fontSize: 13,
    color: colors.line,
  },
  noText: {
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    color: colors.line,
  },
  status: {
    marginTop: 2,
  },
  savedText: {
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    color: colors.brandDark,
  },
  mutedText: {
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    color: colors.muted,
  },
  setupText: {
    fontFamily: fonts.bodyRegular,
    fontSize: 13,
    lineHeight: 18,
    color: colors.muted,
  },
});
