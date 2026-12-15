import { useCallback, useEffect, useRef } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { ChatStackParamList } from '../navigation/ChatStack';
import { ChatInput } from '../components/ChatInput';
import { MessageBubble } from '../components/MessageBubble';
import { HelperSwipeDeck } from '../components/HelperSwipeDeck';
import { QuickReplies } from '../components/QuickReplies';
import { BookingListCard } from '../components/BookingListCard';
import { PreviousHelperCard } from '../components/PreviousHelperCard';
import { SlotPicker } from '../components/SlotPicker';
import { MemoryProposalCard } from '../components/MemoryProposalCard';
import { colors } from '../theme/colors';
import { fonts } from '../theme/typography';
import { useChatFlow } from '../contexts/ChatFlowContext';
import type { ChatMessage } from '../hooks/useChatMessages';

type Props = NativeStackScreenProps<ChatStackParamList, 'ChatHome'>;

// The scripted Butler routine (greeting -> upcoming bookings -> new
// service -> category -> rebook-or-recommend -> swipe -> book -> confirm)
// lives in ChatFlowContext so HelperDetailScreen can continue the same
// conversation after "Book an appointment." This screen just renders it.
export function ChatScreen({ navigation, route }: Props) {
  const {
    messages,
    sendFreeText,
    selectQuickReply,
    selectBooking,
    selectSlot,
    requestMoreSlots,
    likeHelper,
    manageBooking,
    respondToMemoryProposal,
    refresh,
  } = useChatFlow();
  const listRef = useRef<FlatList<ChatMessage>>(null);

  const goToHelperDetail = (helperId: string) => navigation.navigate('HelperDetail', { helperId });
  const goToMemorySetup = () => navigation.getParent()?.navigate('Profile', { screen: 'Memory' });

  // Coming back to the chat (e.g. from a reminder notification, or after
  // setting up private memory in Profile) picks up what changed meanwhile.
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, [refresh])
  );

  // Reschedule / Cancel tapped on the Bookings tab.
  const handledManageRef = useRef<number | null>(null);
  const manage = route.params?.manage;
  useEffect(() => {
    if (!manage || handledManageRef.current === manage.requestId) return;
    handledManageRef.current = manage.requestId;
    manageBooking(manage.bookingId, manage.action);
  }, [manage, manageBooking]);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
      >
        <FlatList
          ref={listRef}
          style={styles.flex}
          contentContainerStyle={styles.listContent}
          data={messages}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => {
            switch (item.kind) {
              case 'helper-cards':
                return (
                  <View testID="chat-helper-cards-message" style={styles.cardsRow}>
                    <View style={styles.cardsContainer}>
                      <HelperSwipeDeck
                        helpers={item.helpers}
                        onLike={likeHelper}
                        onViewDetail={(helper) => goToHelperDetail(helper.id)}
                      />
                    </View>
                  </View>
                );
              case 'previous-helper':
                return (
                  <PreviousHelperCard helper={item.helper} onPress={() => goToHelperDetail(item.helper.id)} />
                );
              case 'quick-replies':
                return <QuickReplies message={item} onSelect={(optionId) => selectQuickReply(item.id, optionId)} />;
              case 'booking-list':
                return (
                  <BookingListCard message={item} onSelect={(bookingId) => selectBooking(item.id, bookingId)} />
                );
              case 'slot-picker':
                return (
                  <SlotPicker
                    message={item}
                    onSelectSlot={(slot) => selectSlot(item.id, slot)}
                    onRequestMore={() => requestMoreSlots(item.id)}
                  />
                );
              case 'memory-proposal':
                return (
                  <MemoryProposalCard
                    message={item}
                    onAnswer={(accept) => respondToMemoryProposal(item.id, accept)}
                    onSetUpMemory={goToMemorySetup}
                  />
                );
              case 'divider':
                return (
                  <View style={styles.divider}>
                    <View style={styles.dividerLine} />
                    <Text style={styles.dividerText}>{item.label}</Text>
                    <View style={styles.dividerLine} />
                  </View>
                );
              case 'typing':
                return (
                  <View testID="chat-typing" style={styles.typingRow}>
                    <View style={styles.typingBubble}>
                      <Text style={styles.typingText}>…</Text>
                    </View>
                  </View>
                );
              case 'text':
              default:
                return <MessageBubble message={item} />;
            }
          }}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
        />
        <ChatInput onSend={sendFreeText} />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  flex: {
    flex: 1,
  },
  listContent: {
    paddingVertical: 12,
  },
  cardsRow: {
    marginVertical: 4,
    paddingHorizontal: 12,
  },
  cardsContainer: {
    height: 460,
  },
  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 10,
    paddingHorizontal: 24,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: colors.line,
    opacity: 0.15,
  },
  dividerText: {
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    color: colors.muted,
  },
  typingRow: {
    marginVertical: 4,
    paddingHorizontal: 12,
    alignItems: 'flex-start',
  },
  typingBubble: {
    backgroundColor: '#F1F1F4',
    borderRadius: 16,
    borderBottomLeftRadius: 4,
    paddingVertical: 6,
    paddingHorizontal: 16,
  },
  typingText: {
    fontSize: 20,
    color: '#1C1C1E',
  },
});
