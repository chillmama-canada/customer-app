import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuth } from './AuthContext';
import {
  getCategories,
  getUpcomingBookings,
  getSlots,
  createBooking,
  getCancellationQuote,
  cancelBooking as cancelBookingApi,
  rescheduleBooking,
  type Category,
  type CancellationQuote,
  type UpcomingBooking,
} from '../services/bookingsApi';
import {
  getRecommendedHelpers,
  getPreviousHelpers,
  likeHelperService,
  type HelperRecommendation,
} from '../services/helpersApi';
import {
  nextMessageId,
  type ChatMessage,
  type QuickReplyOption,
} from '../hooks/useChatMessages';
import { formatDateTime } from '../services/time';
import { queryClient } from '../services/queryClient';

// Bookings tab, Home rail and Perks credit reflect a change right away.
function refreshBookingData() {
  queryClient.invalidateQueries({ queryKey: ['bookings'] }).catch(() => {});
  queryClient.invalidateQueries({ queryKey: ['credits'] }).catch(() => {});
}
import { getUnlockedKey } from '../services/memory/vault';
import {
  factForAi,
  isKnown,
  loadFacts,
  relevantFacts,
  saveFact,
  type MemoryFact,
  type NewFact,
} from '../services/memory/knowledgeMap';
import {
  appendHistory,
  chatReply,
  getNotices,
  getOrCreateConversation,
  loadHistory,
  markNoticesRead,
  type StoredChatLine,
} from '../services/butlerApi';

// The scripted Butler routine (greeting -> upcoming bookings -> new service
// -> category -> rebook-or-recommend -> swipe -> book -> confirm) runs once
// per login. Free text goes to the AI server on the user's GPU machine
// (POST /api/mobile/chat/reply) with this conversation's recent turns and the
// customer's relevant memories, decrypted on the phone; while that server is
// offline the scripted routine answers instead.
//
// Each login has its own conversation (concurrent logins never mix). Text
// messages are saved end-to-end encrypted once the customer has set up
// private memory, and shown again when the chat reopens.
const RESPONSE_DELAY_MS = 550;
const BOOKING_INTENT_PATTERN = /\b(clean(?:ing)?|book(?:ing)?|helpers?|nann(?:y|ies)|babysit(?:ter|ting)?|sitter)\b/i;
const MANAGE_INTENT_PATTERN = /\b(cancel(?:l?ing)?|reschedul(?:e|ing)|move my|change my booking)\b/i;
const HISTORY_TURNS_FOR_AI = 20;

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}


interface StartBookingParams {
  serviceId: string;
  helperName: string;
  serviceTitle: string;
}

interface ChatFlowContextValue {
  messages: ChatMessage[];
  sendFreeText: (text: string) => void;
  selectQuickReply: (messageId: string, optionId: string) => void;
  selectBooking: (messageId: string, bookingId: string) => void;
  selectSlot: (messageId: string, slotIso: string) => void;
  requestMoreSlots: (messageId: string) => void;
  startBookingForService: (params: StartBookingParams) => void;
  likeHelper: (helper: HelperRecommendation) => void;
  // From the Bookings tab's Reschedule / Cancel buttons.
  manageBooking: (bookingId: string, action: 'reschedule' | 'cancel') => void;
  respondToMemoryProposal: (messageId: string, accept: boolean) => void;
  // Called when ChillChat regains focus: new reminders, and memory that was
  // just set up or unlocked in Profile.
  refresh: () => void;
}

const ChatFlowContext = createContext<ChatFlowContextValue | undefined>(undefined);

export function ChatFlowProvider({ children }: { children: ReactNode }) {
  const { customer } = useAuth();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  // Mirrors `messages` for handlers that need a synchronous, always-current
  // read (e.g. "find the message this tap belongs to") without performing
  // side effects inside a setState updater — React may invoke updater
  // callbacks more than once (notably under Strict Mode in dev), so any
  // side effect (API call, appending another message) placed inside one
  // could double-fire, which is a real bug for e.g. booking creation.
  const messagesRef = useRef<ChatMessage[]>([]);
  useEffect(() => {
    messagesRef.current = messages;
  }, [messages]);

  const selectedCategoryRef = useRef<{ id: string; name: string } | null>(null);
  const greetedRef = useRef(false);
  const conversationIdRef = useRef<string | null>(null);
  const memoryKeyRef = useRef<Uint8Array | null>(null);
  const factsRef = useRef<MemoryFact[]>([]);
  const shownNoticeIdsRef = useRef(new Set<string>());

  // Saves text messages to this login's encrypted history. Only possible
  // once private memory is set up (the key encrypts them); best-effort.
  const persist = useCallback((newMessages: ChatMessage[]) => {
    const key = memoryKeyRef.current;
    const conversationId = conversationIdRef.current;
    if (!key || !conversationId) return;
    const at = new Date().toISOString();
    const lines: StoredChatLine[] = newMessages
      .filter((m): m is Extract<ChatMessage, { kind: 'text' }> => m.kind === 'text' && !m.fromHistory)
      .map((m) => ({ role: m.role, text: m.text, at }));
    appendHistory(key, conversationId, lines).catch(() => {});
  }, []);

  const appendMessages = useCallback(
    (newMessages: ChatMessage[]) => {
      setMessages((prev) => [...prev, ...newMessages]);
      persist(newMessages);
    },
    [persist]
  );

  const removeMessage = useCallback((messageId: string) => {
    setMessages((prev) => prev.filter((m) => m.id !== messageId));
  }, []);

  const patchMessage = useCallback((messageId: string, patch: Partial<ChatMessage>) => {
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? ({ ...m, ...patch } as ChatMessage) : m))
    );
  }, []);

  const assistantTurn = useCallback(
    async (build: () => ChatMessage[] | Promise<ChatMessage[]>) => {
      await wait(RESPONSE_DELAY_MS);
      const built = await build();
      if (built.length > 0) appendMessages(built);
    },
    [appendMessages]
  );

  const text = useCallback(
    (body: string): ChatMessage => ({ id: nextMessageId('text'), kind: 'text', role: 'assistant', text: body }),
    []
  );

  const quickReplies = useCallback(
    (options: QuickReplyOption[]): ChatMessage => ({
      id: nextMessageId('qr'),
      kind: 'quick-replies',
      role: 'assistant',
      options,
    }),
    []
  );

  // ── Step F: swipe-deck recommendations ──────────────────────────
  const showRecommendations = useCallback(
    async (categoryId?: string) => {
      await assistantTurn(async () => {
        let helpers: HelperRecommendation[];
        try {
          helpers = await getRecommendedHelpers(categoryId);
        } catch {
          return [text("I couldn't load helper recommendations just now — please try again shortly.")];
        }
        if (helpers.length === 0) {
          return [text('I couldn’t find any helpers for that right now — please try again shortly.')];
        }
        return [
          text('Here are some helpers — swipe through, or tap a photo to see more.'),
          { id: nextMessageId('cards'), kind: 'helper-cards', role: 'assistant', helpers },
        ];
      });
    },
    [assistantTurn, text]
  );

  // ── Step E: recommend vs. rebook a previous helper ──────────────
  const checkPreviousHelper = useCallback(
    async (categoryId: string, categoryName: string) => {
      let previous: HelperRecommendation[] = [];
      try {
        previous = await getPreviousHelpers(categoryId);
      } catch {
        // fall through to recommendations if this lookup fails
      }

      if (previous.length === 0) {
        await showRecommendations(categoryId);
        return;
      }

      const priorHelper = previous[0];
      await assistantTurn(() => [
        text(
          `Would you like me to recommend new helpers for ${categoryName}, or rebook ${priorHelper.name}, who you've used before?`
        ),
        quickReplies([
          { id: `rebook:${priorHelper.id}`, label: `Rebook ${priorHelper.name}` },
          { id: 'recommend', label: 'Show me recommendations' },
        ]),
      ]);
    },
    [assistantTurn, showRecommendations, text, quickReplies]
  );

  // ── Step D: category picker ──────────────────────────────────────
  const askCategory = useCallback(async () => {
    await assistantTurn(async () => {
      let categories: Category[];
      try {
        categories = await getCategories();
      } catch {
        return [text("I couldn't load service categories just now — please try again shortly.")];
      }
      return [
        text('What kind of help do you need?'),
        quickReplies(
          categories.map((c) => ({ id: `category:${c.id}:${c.name}`, label: c.name, iconUrl: c.iconUrl }))
        ),
      ];
    });
  }, [assistantTurn, text, quickReplies]);

  // ── Step C: ask about a new service ───────────────────────────────
  // `hasNoBookings` distinguishes "you genuinely have zero upcoming
  // bookings" (step B's own fall-through) from "you have some, but chose
  // not to review them right now" (declining the booking-list's "Not right
  // now" option) — those need different wording, not the same claim that
  // you have nothing upcoming.
  const askNewService = useCallback(
    async (hasNoBookings: boolean) => {
      await assistantTurn(() => [
        text(
          hasNoBookings
            ? "You don't have any upcoming bookings. Would you like to book a new service?"
            : 'No problem. Would you like to book another service?'
        ),
        quickReplies([
          { id: 'new-service:yes', label: 'Yes, please' },
          { id: 'new-service:no', label: 'Not right now' },
        ]),
      ]);
    },
    [assistantTurn, text, quickReplies]
  );

  // ── Step B: check upcoming bookings ──────────────────────────────
  const checkUpcomingBookings = useCallback(async () => {
    let bookings: UpcomingBooking[] = [];
    let fetchFailed = false;

    await assistantTurn(async () => {
      try {
        bookings = await getUpcomingBookings();
      } catch {
        fetchFailed = true;
        return [text("I couldn't load your bookings just now — please try again shortly.")];
      }

      if (bookings.length === 0) return [];

      const plural = bookings.length > 1;
      return [
        text(
          plural
            ? `You have ${bookings.length} upcoming bookings. Want help with one of them?`
            : 'You have an upcoming booking. Want help with it?'
        ),
        { id: nextMessageId('bookings'), kind: 'booking-list', role: 'assistant', bookings },
        quickReplies([{ id: 'bookings:none', label: 'Not right now' }]),
      ];
    });

    if (!fetchFailed && bookings.length === 0) {
      await askNewService(true);
    }
  }, [assistantTurn, text, quickReplies, askNewService]);

  // ── private memory: unlocked key + remembered facts ───────────────
  const loadMemory = useCallback(async (): Promise<boolean> => {
    if (!customer) return false;
    const key = await getUnlockedKey(customer.id);
    const changed = key !== memoryKeyRef.current;
    memoryKeyRef.current = key;
    if (key && changed) {
      // Memory may have been reset (which deletes conversations) — make sure
      // this login still has a live conversation to save into.
      conversationIdRef.current = await getOrCreateConversation(customer.id).catch(() => conversationIdRef.current);
      factsRef.current = await loadFacts(key).catch(() => factsRef.current);
      // Proposals that were waiting for memory to be set up can be answered now.
      setMessages((prev) =>
        prev.map((m) => (m.kind === 'memory-proposal' && m.status === 'needs-setup' ? { ...m, status: 'pending' } : m))
      );
    }
    return changed;
  }, [customer]);

  // ── reminders and other messages the server wrote for this customer ──
  const showNotices = useCallback(async () => {
    let notices;
    try {
      notices = await getNotices();
    } catch {
      return;
    }
    const fresh = notices.filter((n) => !shownNoticeIdsRef.current.has(n.id));
    if (fresh.length === 0) return;
    fresh.forEach((n) => shownNoticeIdsRef.current.add(n.id));
    appendMessages(fresh.map((n) => text(n.text)));
    markNoticesRead(fresh.map((n) => n.id)).catch(() => {});
  }, [appendMessages, text]);

  // ── Step 1: on open — earlier conversation, greeting, reminders, bookings ──
  useEffect(() => {
    if (greetedRef.current) return;
    greetedRef.current = true;

    (async () => {
      if (customer) {
        conversationIdRef.current = await getOrCreateConversation(customer.id).catch(() => null);
        await loadMemory().catch(() => false);
        const key = memoryKeyRef.current;
        if (key && conversationIdRef.current) {
          const lines = await loadHistory(key, conversationIdRef.current).catch(() => [] as StoredChatLine[]);
          if (lines.length > 0) {
            setMessages((prev) => [
              { id: nextMessageId('divider'), kind: 'divider', role: 'assistant', label: 'Earlier' },
              ...lines.map(
                (l): ChatMessage => ({ id: nextMessageId('hist'), kind: 'text', role: l.role, text: l.text, fromHistory: true })
              ),
              { id: nextMessageId('divider'), kind: 'divider', role: 'assistant', label: 'Today' },
              ...prev,
            ]);
          }
        }
      }
      await assistantTurn(() => [
        text(`Hi ${customer?.name?.split(' ')[0] ?? 'there'}! I'm your Chillmama assistant.`),
      ]);
      await showNotices();
      await checkUpcomingBookings();
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const refresh = useCallback(() => {
    if (!greetedRef.current) return;
    loadMemory().catch(() => {});
    showNotices();
  }, [loadMemory, showNotices]);

  // ── memory: "Shall I remember that?" ──────────────────────────────
  const proposeMemory = useCallback(
    (proposals: NewFact[]): ChatMessage[] =>
      proposals
        .filter((p) => !isKnown(factsRef.current, p))
        .map((proposal) => ({
          id: nextMessageId('memory'),
          kind: 'memory-proposal' as const,
          role: 'assistant' as const,
          proposal,
          status: 'pending' as const,
        })),
    []
  );

  const respondToMemoryProposal = useCallback(
    (messageId: string, accept: boolean) => {
      const msg = messagesRef.current.find((m) => m.id === messageId);
      if (!msg || msg.kind !== 'memory-proposal' || (msg.status !== 'pending' && msg.status !== 'needs-setup')) return;

      if (!accept) {
        patchMessage(messageId, { status: 'declined' });
        assistantTurn(() => [text("No problem, I won't keep that.")]);
        return;
      }
      const key = memoryKeyRef.current;
      if (!key) {
        patchMessage(messageId, { status: 'needs-setup' });
        return;
      }
      patchMessage(messageId, { status: 'saving' });
      saveFact(key, msg.proposal)
        .then((fact) => {
          factsRef.current = [...factsRef.current, fact];
          patchMessage(messageId, { status: 'saved' });
        })
        .catch(() => {
          patchMessage(messageId, { status: 'pending' });
          assistantTurn(() => [text("I couldn't save that just now. Please try again.")]);
        });
    },
    [patchMessage, assistantTurn, text]
  );

  // ── User interaction handlers ─────────────────────────────────────

  const askAi = useCallback(
    async (message: string) => {
      const typing: ChatMessage = { id: nextMessageId('typing'), kind: 'typing', role: 'assistant' };
      setMessages((prev) => [...prev, typing]);
      const history = messagesRef.current
        .filter((m): m is Extract<ChatMessage, { kind: 'text' }> => m.kind === 'text')
        .slice(-HISTORY_TURNS_FOR_AI - 1, -1)
        .map((m) => ({ role: m.role, content: m.text }));
      let reply = null;
      let failed = false;
      try {
        reply = conversationIdRef.current
          ? await chatReply({
              conversationId: conversationIdRef.current,
              message,
              history,
              // Only this customer's facts that matter here, decrypted on the phone.
              memory: relevantFacts(factsRef.current, message).map(factForAi),
            })
          : null;
      } catch {
        failed = true;
      }
      removeMessage(typing.id);

      if (reply) {
        appendMessages([text(reply.reply), ...proposeMemory(reply.memoryProposals as NewFact[])]);
        return;
      }
      appendMessages([
        text(
          failed
            ? "Sorry, I couldn't reply just now. I can still help you book a helper or manage your bookings."
            : "I can't chat freely just yet, but I can help you book a helper or manage your bookings."
        ),
        quickReplies([
          { id: 'menu:book', label: 'Book a service' },
          { id: 'menu:bookings', label: 'My bookings' },
        ]),
      ]);
    },
    [appendMessages, removeMessage, proposeMemory, text, quickReplies]
  );

  const sendFreeText = useCallback(
    (raw: string) => {
      const trimmed = raw.trim();
      if (!trimmed) return;
      appendMessages([{ id: nextMessageId('user'), kind: 'text', role: 'user', text: trimmed }]);

      if (MANAGE_INTENT_PATTERN.test(trimmed)) {
        checkUpcomingBookings();
      } else if (BOOKING_INTENT_PATTERN.test(trimmed)) {
        showRecommendations();
      } else {
        askAi(trimmed);
      }
    },
    [appendMessages, showRecommendations, checkUpcomingBookings, askAi]
  );

  const selectBooking = useCallback(
    (messageId: string, bookingId: string) => {
      const msg = messagesRef.current.find((m) => m.id === messageId);
      if (!msg || msg.kind !== 'booking-list' || msg.selectedBookingId) return;
      const booking = msg.bookings.find((b) => b.id === bookingId);
      if (!booking) return;

      patchMessage(messageId, { selectedBookingId: bookingId });
      appendMessages([
        { id: nextMessageId('user'), kind: 'text', role: 'user', text: `Tell me about my ${booking.serviceTitle} booking` },
      ]);
      assistantTurn(() => [
        text(
          `Your ${booking.serviceTitle} with ${booking.helperName} is scheduled for ${formatDateTime(
            booking.scheduledAt
          )}${booking.address ? ` at ${booking.address}` : ''}. Fee: ${booking.amountCad.toFixed(0)} CAD. What would you like to do?`
        ),
        quickReplies([
          { id: `manage:reschedule:${booking.id}`, label: 'Reschedule' },
          { id: `manage:cancel:${booking.id}`, label: 'Cancel booking' },
          { id: 'manage:none', label: 'Nothing, thanks' },
        ]),
      ]);
    },
    [patchMessage, appendMessages, assistantTurn, text, quickReplies]
  );

  // ── cancel / reschedule (policy: OPEN-QUESTIONS.md 2026-12-13) ─────
  const findBooking = useCallback(async (bookingId: string): Promise<UpcomingBooking | null> => {
    try {
      return (await getUpcomingBookings()).find((b) => b.id === bookingId) ?? null;
    } catch {
      return null;
    }
  }, []);

  const startCancel = useCallback(
    (bookingId: string) => {
      assistantTurn(async () => {
        let quote: CancellationQuote;
        try {
          quote = await getCancellationQuote(bookingId);
        } catch (err) {
          return [text(err instanceof Error ? err.message : "I couldn't check that booking just now.")];
        }
        return [
          text(`${quote.summary} Shall I cancel it?`),
          quickReplies([
            { id: `cancel-confirm:${bookingId}`, label: 'Yes, cancel it' },
            { id: 'cancel-keep', label: 'No, keep it' },
          ]),
        ];
      });
    },
    [assistantTurn, text, quickReplies]
  );

  const startReschedule = useCallback(
    (bookingId: string) => {
      assistantTurn(async () => {
        const booking = await findBooking(bookingId);
        if (!booking) return [text("I couldn't find that booking. It may have already changed.")];
        let quote: CancellationQuote;
        let slots;
        try {
          [quote, slots] = await Promise.all([getCancellationQuote(bookingId), getSlots(booking.serviceId, 0)]);
        } catch (err) {
          return [text(err instanceof Error ? err.message : "I couldn't check availability just now.")];
        }
        if (slots.slots.length === 0) {
          return [text(`${booking.helperName} has no other open times right now. Please try again later.`)];
        }
        const policy =
          quote.tier === 'FULL_REFUND'
            ? "It's more than 48 hours away, so moving it costs nothing."
            : quote.tier === 'HALF_REFUND'
              ? `It's 24 to 48 hours away, so moving it counts as a cancellation with a 50% refund ($${quote.refundAmountCad.toFixed(2)}) and a new booking at the full price.`
              : "It's less than 24 hours away, so the full amount becomes a credit that pays for the new time.";
        return [
          text(`${policy} Here are other times with ${booking.helperName}:`),
          {
            id: nextMessageId('slots'),
            kind: 'slot-picker',
            role: 'assistant',
            serviceId: booking.serviceId,
            helperName: booking.helperName,
            serviceTitle: booking.serviceTitle,
            slots: slots.slots,
            hasMore: slots.hasMore,
            rescheduleBookingId: bookingId,
          },
        ];
      });
    },
    [assistantTurn, text, findBooking]
  );

  const confirmCancel = useCallback(
    (bookingId: string) => {
      assistantTurn(async () => {
        try {
          const result = await cancelBookingApi(bookingId);
          refreshBookingData();
          const outcome =
            result.tier === 'SERVICE_CREDIT'
              ? `You have a $${result.creditCad.toFixed(2)} credit, which I'll use on your next booking.`
              : `Your refund of $${result.refundAmountCad.toFixed(2)} is recorded.`;
          return [text(`Done, that booking is cancelled. ${outcome} Anything else I can help with?`)];
        } catch (err) {
          return [text(err instanceof Error ? err.message : "That didn't go through. Please try again.")];
        }
      });
    },
    [assistantTurn, text]
  );

  const manageBooking = useCallback(
    (bookingId: string, action: 'reschedule' | 'cancel') => {
      findBooking(bookingId).then((booking) => {
        const label = booking ? `my ${booking.serviceTitle} on ${formatDateTime(booking.scheduledAt)}` : 'my booking';
        appendMessages([
          {
            id: nextMessageId('user'),
            kind: 'text',
            role: 'user',
            text: action === 'cancel' ? `Cancel ${label}` : `Reschedule ${label}`,
          },
        ]);
        if (action === 'cancel') startCancel(bookingId);
        else startReschedule(bookingId);
      });
    },
    [findBooking, appendMessages, startCancel, startReschedule]
  );

  const selectQuickReply = useCallback(
    (messageId: string, optionId: string) => {
      const msg = messagesRef.current.find((m) => m.id === messageId);
      if (!msg || msg.kind !== 'quick-replies' || msg.selectedOptionId) return;
      const option = msg.options.find((o) => o.id === optionId);
      if (!option) return;

      patchMessage(messageId, { selectedOptionId: optionId });
      appendMessages([{ id: nextMessageId('user'), kind: 'text', role: 'user', text: option.label }]);

      if (optionId === 'bookings:none') {
        askNewService(false);
      } else if (optionId === 'new-service:yes') {
        askCategory();
      } else if (optionId === 'new-service:no') {
        assistantTurn(() => [text("No problem — I'm here whenever you need help.")]);
      } else if (optionId.startsWith('category:')) {
        const [, categoryId, categoryName] = optionId.split(':');
        selectedCategoryRef.current = { id: categoryId, name: categoryName };
        checkPreviousHelper(categoryId, categoryName);
      } else if (optionId === 'recommend') {
        showRecommendations(selectedCategoryRef.current?.id);
      } else if (optionId.startsWith('manage:reschedule:')) {
        startReschedule(optionId.slice('manage:reschedule:'.length));
      } else if (optionId.startsWith('manage:cancel:')) {
        startCancel(optionId.slice('manage:cancel:'.length));
      } else if (optionId === 'manage:none') {
        assistantTurn(() => [text("Okay! I'm here whenever you need me.")]);
      } else if (optionId.startsWith('cancel-confirm:')) {
        confirmCancel(optionId.slice('cancel-confirm:'.length));
      } else if (optionId === 'cancel-keep') {
        assistantTurn(() => [text("Good, it's still booked. Anything else?")]);
      } else if (optionId === 'menu:book') {
        askCategory();
      } else if (optionId === 'menu:bookings') {
        checkUpcomingBookings();
      } else if (optionId.startsWith('rebook:')) {
        const helperId = optionId.slice('rebook:'.length);
        assistantTurn(async () => {
          const prev = await getPreviousHelpers(selectedCategoryRef.current?.id ?? '');
          const helper = prev.find((h) => h.id === helperId);
          if (!helper) return [text("I couldn't find that helper's details — please try again.")];
          return [{ id: nextMessageId('prev'), kind: 'previous-helper', role: 'assistant', helper }];
        });
      }
    },
    [
      patchMessage,
      appendMessages,
      askNewService,
      askCategory,
      checkPreviousHelper,
      showRecommendations,
      assistantTurn,
      text,
      startReschedule,
      startCancel,
      confirmCancel,
      checkUpcomingBookings,
    ]
  );

  const startBookingForService = useCallback(
    ({ serviceId, helperName, serviceTitle }: StartBookingParams) => {
      assistantTurn(async () => {
        try {
          const result = await getSlots(serviceId, 0);
          if (result.slots.length === 0) {
            return [text(`I couldn't find any open times for ${helperName} right now — please try again later.`)];
          }
          return [
            text(`Great choice! Here are a few times that work for both you and ${helperName}:`),
            {
              id: nextMessageId('slots'),
              kind: 'slot-picker',
              role: 'assistant',
              serviceId,
              helperName,
              serviceTitle,
              slots: result.slots,
              hasMore: result.hasMore,
            },
          ];
        } catch {
          return [text("I couldn't check availability just now — please try again shortly.")];
        }
      });
    },
    [assistantTurn, text]
  );

  const requestMoreSlots = useCallback(
    (messageId: string) => {
      const msg = messagesRef.current.find((m) => m.id === messageId);
      if (!msg || msg.kind !== 'slot-picker' || msg.resolved) return;

      patchMessage(messageId, { resolved: true });
      const nextOffset = msg.slots.length;

      assistantTurn(async () => {
        try {
          const result = await getSlots(msg.serviceId, nextOffset);
          if (result.slots.length === 0) {
            return [text("That's all the open times I have for now — let me know if you'd like to try a different helper.")];
          }
          return [
            {
              id: nextMessageId('slots'),
              kind: 'slot-picker',
              role: 'assistant',
              serviceId: msg.serviceId,
              helperName: msg.helperName,
              serviceTitle: msg.serviceTitle,
              slots: result.slots,
              hasMore: result.hasMore,
            },
          ];
        } catch {
          return [text("I couldn't check availability just now — please try again shortly.")];
        }
      });
    },
    [patchMessage, assistantTurn, text]
  );

  const selectSlot = useCallback(
    (messageId: string, slotIso: string) => {
      const msg = messagesRef.current.find((m) => m.id === messageId);
      if (!msg || msg.kind !== 'slot-picker' || msg.resolved) return;

      patchMessage(messageId, { resolved: true, selectedSlot: slotIso });
      appendMessages([{ id: nextMessageId('user'), kind: 'text', role: 'user', text: formatDateTime(slotIso) }]);

      assistantTurn(async () => {
        try {
          if (msg.rescheduleBookingId) {
            const { booking, quote } = await rescheduleBooking(msg.rescheduleBookingId, slotIso);
            refreshBookingData();
            const money =
              quote.tier === 'HALF_REFUND'
                ? ` A 50% refund of $${quote.refundAmountCad.toFixed(2)} is recorded for the old time.`
                : '';
            return [
              text(
                `Done! Your ${booking.serviceTitle} with ${booking.helperName} is now on ${formatDateTime(
                  booking.scheduledAt
                )}.${money} Anything else?`
              ),
            ];
          }
          const booking = await createBooking({ serviceId: msg.serviceId, scheduledAt: slotIso });
          refreshBookingData();
          const credit = booking.creditAppliedCad
            ? ` I used $${booking.creditAppliedCad.toFixed(2)} of your credit for it.`
            : '';
          return [
            text(
              `You're all set! Your ${booking.serviceTitle} with ${booking.helperName} is confirmed for ${formatDateTime(
                booking.scheduledAt
              )}.${credit} Let me know if there's anything else I can help with.`
            ),
            ...proposeMemory([
              {
                subject: 'customer',
                relation: 'likes booking',
                value: `${booking.helperName} for ${booking.serviceTitle}`,
                category: 'helper',
                source: 'booking',
              },
            ]),
          ];
        } catch (err) {
          return [
            text(err instanceof Error ? err.message : "That time didn't go through — please try picking another slot."),
          ];
        }
      });
    },
    [patchMessage, appendMessages, assistantTurn, text, proposeMemory]
  );

  // Fire-and-forget on purpose — swiping should stay fluid, not pause for a
  // network round trip or interrupt the deck with a chat message every like.
  // The heart badge/animation is the confirmation; "Liked helpers" (Profile)
  // is where the customer can verify it actually saved.
  const likeHelper = useCallback((helper: HelperRecommendation) => {
    likeHelperService(helper.serviceId).catch(() => {});
  }, []);

  const value: ChatFlowContextValue = {
    messages,
    sendFreeText,
    selectQuickReply,
    selectBooking,
    selectSlot,
    requestMoreSlots,
    startBookingForService,
    likeHelper,
    manageBooking,
    respondToMemoryProposal,
    refresh,
  };

  return <ChatFlowContext.Provider value={value}>{children}</ChatFlowContext.Provider>;
}

export function useChatFlow(): ChatFlowContextValue {
  const context = useContext(ChatFlowContext);
  if (!context) throw new Error('useChatFlow must be used within a ChatFlowProvider');
  return context;
}
