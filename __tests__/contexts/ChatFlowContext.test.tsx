import { Text, View } from 'react-native';
import { act, render, screen, waitFor } from '@testing-library/react-native';
import { ChatFlowProvider, useChatFlow } from '../../contexts/ChatFlowContext';
import * as bookingsApi from '../../services/bookingsApi';
import * as butlerApi from '../../services/butlerApi';
import * as vault from '../../services/memory/vault';
import * as knowledgeMap from '../../services/memory/knowledgeMap';
import { formatDateTime } from '../../services/time';

jest.mock('../../contexts/AuthContext', () => ({
  useAuth: () => ({ customer: { id: 'cust_1', name: 'Mary Chan', email: 'mary@example.test' } }),
}));
jest.mock('../../services/bookingsApi');
jest.mock('../../services/helpersApi');
jest.mock('../../services/butlerApi');
jest.mock('../../services/memory/vault', () => ({
  ...jest.requireActual('../../services/memory/vault'),
  getUnlockedKey: jest.fn(),
}));
jest.mock('../../services/memory/knowledgeMap', () => ({
  ...jest.requireActual('../../services/memory/knowledgeMap'),
  loadFacts: jest.fn(),
  saveFact: jest.fn(),
}));

const api = jest.mocked(bookingsApi);
const butler = jest.mocked(butlerApi);
const mockedVault = jest.mocked(vault);
const memory = jest.mocked(knowledgeMap);

const booking = {
  id: 'bk_1',
  serviceId: 'svc_1',
  helperName: 'Maria Santos',
  helperPhotoUrl: null,
  serviceTitle: 'Regular babysitting',
  scheduledAt: '2026-12-15T17:00:00.000Z',
  address: null,
  amountCad: 120,
  status: 'CONFIRMED',
};

let flow: ReturnType<typeof useChatFlow>;
function Probe() {
  flow = useChatFlow();
  return (
    <View>
      {flow.messages.map((m) => (
        <Text key={m.id} testID={`msg-${m.kind}`}>
          {m.kind === 'text' ? m.text : m.kind === 'memory-proposal' ? `memory:${m.status}` : m.kind}
        </Text>
      ))}
    </View>
  );
}

async function openChat() {
  await render(
    <ChatFlowProvider>
      <Probe />
    </ChatFlowProvider>
  );
  await screen.findByText(/I'm your Chillmama assistant/);
}

const lastQuickReplyId = () => {
  const qr = [...flow.messages].reverse().find((m) => m.kind === 'quick-replies');
  return qr as Extract<(typeof flow.messages)[number], { kind: 'quick-replies' }>;
};

beforeEach(() => {
  jest.clearAllMocks();
  butler.getOrCreateConversation.mockResolvedValue('conv_1');
  butler.getNotices.mockResolvedValue([]);
  butler.markNoticesRead.mockResolvedValue();
  butler.loadHistory.mockResolvedValue([]);
  butler.appendHistory.mockResolvedValue();
  mockedVault.getUnlockedKey.mockResolvedValue(null);
  memory.loadFacts.mockResolvedValue([]);
  api.getUpcomingBookings.mockResolvedValue([booking]);
});

describe('ChatFlow — managing a booking', () => {
  it('explains the refund tier and cancels only after confirmation', async () => {
    api.getCancellationQuote.mockResolvedValue({
      tier: 'SERVICE_CREDIT',
      hoursBeforeStart: 10,
      refundAmountCad: 0,
      creditCad: 120,
      summary: 'Less than 24 hours ahead, so instead of a refund you get a $120.00 credit.',
    });
    api.cancelBooking.mockResolvedValue({
      bookingId: 'bk_1',
      tier: 'SERVICE_CREDIT',
      hoursBeforeStart: 10,
      refundAmountCad: 0,
      creditCad: 120,
      summary: '',
    });
    await openChat();

    await act(async () => flow.manageBooking('bk_1', 'cancel'));
    expect(await screen.findByText(/\$120\.00 credit\. Shall I cancel it\?/)).toBeTruthy();
    expect(api.cancelBooking).not.toHaveBeenCalled();

    const confirm = lastQuickReplyId();
    await act(async () => flow.selectQuickReply(confirm.id, 'cancel-confirm:bk_1'));
    expect(await screen.findByText(/that booking is cancelled\. You have a \$120\.00 credit/)).toBeTruthy();
    expect(api.cancelBooking).toHaveBeenCalledWith('bk_1');
  });

  it('offers new times for a reschedule and moves the booking', async () => {
    api.getCancellationQuote.mockResolvedValue({
      tier: 'FULL_REFUND',
      hoursBeforeStart: 72,
      refundAmountCad: 120,
      creditCad: 0,
      summary: '',
    });
    api.getSlots.mockResolvedValue({
      serviceId: 'svc_1',
      serviceTitle: 'Regular babysitting',
      helperId: 'h1',
      helperName: 'Maria Santos',
      durationMinutes: 120,
      slots: ['2026-12-18T17:00:00.000Z'],
      offset: 0,
      hasMore: false,
    });
    api.rescheduleBooking.mockResolvedValue({
      previousBookingId: 'bk_1',
      quote: { tier: 'FULL_REFUND', hoursBeforeStart: 72, refundAmountCad: 120, creditCad: 0, summary: '' },
      booking: {
        id: 'bk_2',
        helperName: 'Maria Santos',
        serviceTitle: 'Regular babysitting',
        scheduledAt: '2026-12-18T17:00:00.000Z',
        endsAt: null,
        amountCad: 120,
        status: 'CONFIRMED',
      },
    });
    await openChat();

    await act(async () => flow.manageBooking('bk_1', 'reschedule'));
    expect(await screen.findByText(/more than 48 hours away, so moving it costs nothing/)).toBeTruthy();
    const picker = flow.messages.find((m) => m.kind === 'slot-picker');
    await act(async () => flow.selectSlot(picker!.id, '2026-12-18T17:00:00.000Z'));
    // Shown in Vancouver time (whatever the test machine's zone or tz-data version)
    expect(await screen.findByText(`Done! Your Regular babysitting with Maria Santos is now on ${formatDateTime('2026-12-18T17:00:00.000Z')}. Anything else?`)).toBeTruthy();
    expect(api.rescheduleBooking).toHaveBeenCalledWith('bk_1', '2026-12-18T17:00:00.000Z');
  });
});

describe('ChatFlow — free text and memory', () => {
  it('falls back to the scripted Butler while the AI server is offline', async () => {
    butler.chatReply.mockResolvedValue(null);
    await openChat();
    await act(async () => flow.sendFreeText('What should I cook tonight?'));
    expect(await screen.findByText(/can't chat freely just yet/)).toBeTruthy();
    expect(lastQuickReplyId().options.map((o) => o.id)).toEqual(['menu:book', 'menu:bookings']);
  });

  it('shows the AI reply and asks before remembering; needs memory set up first', async () => {
    butler.chatReply.mockResolvedValue({
      reply: 'Lovely, I can arrange a Cantonese-speaking helper.',
      memoryProposals: [{ subject: 'customer', relation: 'prefers', value: 'Cantonese-speaking helpers', category: 'language' }],
    });
    await openChat();
    await act(async () => flow.sendFreeText('We speak Cantonese at home'));
    expect(await screen.findByText('Lovely, I can arrange a Cantonese-speaking helper.')).toBeTruthy();
    expect(screen.getByText('memory:pending')).toBeTruthy();
    expect(butler.chatReply).toHaveBeenCalledWith(
      expect.objectContaining({ conversationId: 'conv_1', message: 'We speak Cantonese at home' })
    );

    const proposal = flow.messages.find((m) => m.kind === 'memory-proposal')!;
    await act(async () => flow.respondToMemoryProposal(proposal.id, true));
    expect(screen.getByText('memory:needs-setup')).toBeTruthy();
    expect(memory.saveFact).not.toHaveBeenCalled();
  });

  it('saves an accepted memory once unlocked, and sends relevant memories with messages', async () => {
    const key = new Uint8Array(32).fill(9);
    mockedVault.getUnlockedKey.mockResolvedValue(key);
    memory.loadFacts.mockResolvedValue([
      { id: 'm1', subject: 'son Leo', relation: 'is allergic to', value: 'peanuts', category: 'diet', createdAt: '2026-12-01', source: 'chat' },
    ]);
    memory.saveFact.mockImplementation(async (_k, f) => ({ ...f, id: 'm2', createdAt: 'now', source: 'chat' }) as never);
    butler.chatReply.mockResolvedValue({
      reply: 'Noted.',
      memoryProposals: [{ subject: 'customer', relation: 'prefers', value: 'mornings', category: 'schedule' }],
    });
    await openChat();

    await act(async () => flow.sendFreeText('Can you make Leo a snack?'));
    await screen.findByText('Noted.');
    expect(butler.chatReply.mock.calls[0][0].memory).toContain('son Leo is allergic to peanuts');

    const proposal = flow.messages.find((m) => m.kind === 'memory-proposal')!;
    await act(async () => flow.respondToMemoryProposal(proposal.id, true));
    await waitFor(() => expect(screen.getByText('memory:saved')).toBeTruthy());
    expect(memory.saveFact).toHaveBeenCalledWith(key, expect.objectContaining({ value: 'mornings' }));
    // text messages are saved encrypted to this conversation
    expect(butler.appendHistory).toHaveBeenCalledWith(key, 'conv_1', expect.any(Array));
  });

  it('shows reminders the server wrote, once', async () => {
    butler.getNotices.mockResolvedValue([
      { id: 'n1', kind: 'BOOKING_REMINDER', bookingId: 'bk_1', text: 'Just a reminder: Maria Santos is coming.', createdAt: 'now' },
    ]);
    await openChat();
    expect(await screen.findByText('Just a reminder: Maria Santos is coming.')).toBeTruthy();
    await act(async () => flow.refresh());
    expect(screen.getAllByText('Just a reminder: Maria Santos is coming.')).toHaveLength(1);
    expect(butler.markNoticesRead).toHaveBeenCalledWith(['n1']);
  });
});
