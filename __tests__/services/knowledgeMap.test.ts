import { factText, isKnown, relevantFacts, type MemoryFact } from '../../services/memory/knowledgeMap';

const fact = (id: string, subject: string, relation: string, value: string, category: MemoryFact['category']): MemoryFact => ({
  id,
  subject,
  relation,
  value,
  category,
  createdAt: `2026-12-1${id.length}T00:00:00Z`,
  source: 'chat',
});

const facts = [
  fact('a', 'customer', 'speaks', 'Cantonese', 'language'),
  fact('bb', 'son Leo', 'is allergic to', 'peanuts', 'diet'),
  fact('ccc', 'son Leo', 'goes to bed at', '8pm', 'schedule'),
  fact('dddd', 'customer', 'likes booking', 'Maria Santos for Regular babysitting', 'helper'),
  fact('eeeee', 'customer', 'owns', 'a vintage car', 'other'),
];

describe('knowledge map', () => {
  it('reads facts naturally', () => {
    expect(factText(facts[0])).toBe('You speaks Cantonese');
    expect(factText(facts[1])).toBe('son Leo is allergic to peanuts');
  });

  it('brings in matching facts and their graph neighbours', () => {
    const picked = relevantFacts(facts, 'Can the babysitter put Leo to bed?').map((f) => f.id);
    // direct matches: Leo's bedtime, the babysitting helper
    expect(picked).toEqual(expect.arrayContaining(['ccc', 'dddd']));
    // neighbour of "son Leo": the allergy
    expect(picked).toContain('bb');
    // unrelated, non-core fact stays private to the phone
    expect(picked).not.toContain('eeeee');
  });

  it('always includes core facts such as language', () => {
    expect(relevantFacts(facts, 'hello').map((f) => f.id)).toContain('a');
  });

  it('caps how many facts are sent', () => {
    const many = Array.from({ length: 40 }, (_, i) => fact(`x${i}`, 'customer', 'speaks', `language ${i}`, 'language'));
    expect(relevantFacts(many, 'hi', 25)).toHaveLength(25);
  });

  it('spots facts it already knows, ignoring case', () => {
    expect(isKnown(facts, { subject: 'Customer', relation: 'speaks', value: 'cantonese' })).toBe(true);
    expect(isKnown(facts, { subject: 'customer', relation: 'speaks', value: 'French' })).toBe(false);
  });
});
