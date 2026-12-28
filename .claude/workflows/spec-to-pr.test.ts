import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

type Answer = Record<string, unknown> | null;

interface AgentOptions {
  label: string;
  schema: { required: string[] };
}

const source = await readFile(
  fileURLToPath(new URL('./spec-to-pr.js', import.meta.url)),
  'utf8'
);

const AsyncFunction = (async () => {}).constructor as new (
  ...parametersAndBody: string[]
) => (...globals: unknown[]) => Promise<Record<string, unknown>>;

const workflow = new AsyncFunction(
  'args',
  'agent',
  'parallel',
  'phase',
  'log',
  source.replace('export const meta', 'const meta')
);

const launch = async (args: unknown, answers: Record<string, Answer[]>) => {
  const asked: { label: string; prompt: string }[] = [];
  const remaining = structuredClone(answers);

  const agent = async (prompt: string, { label, schema }: AgentOptions) => {
    asked.push({ label, prompt });
    if (!remaining[label]?.length)
      throw new Error(`The test has no answer for the agent "${label}"`);

    const answer = remaining[label].shift()!;
    if (answer)
      expect(Object.keys(answer).sort()).toEqual([...schema.required].sort());
    return answer;
  };

  const parallel = (thunks: (() => Promise<unknown>)[]) =>
    Promise.all(thunks.map((thunk) => thunk().catch(() => null)));

  const result = await workflow(
    args,
    agent,
    parallel,
    () => {},
    () => {}
  );

  return { result, asked, labels: asked.map(({ label }) => label) };
};

const ticket = (number: number, changes = {}) => ({
  number,
  title: `Ticket ${number}`,
  open: true,
  labels: ['ready-for-agent'],
  blockedBy: [],
  needsPerson: '',
  manualChecks: [],
  ...changes
});

const waitsFor = (...numbers: number[]) => ({
  blockedBy: numbers.map((number) => ({ reference: `#${number}`, open: true }))
});

const scope = (changes = {}) => ({
  skillLoaded: true,
  unread: [],
  hasTestingDecisions: true,
  tickets: [ticket(75)],
  questions: [],
  assumptions: [],
  uncommittedChanges: [],
  branchCommits: [],
  ...changes
});

const launchWithScope = (changes = {}) =>
  launch(74, { 'read scope': [scope(changes)] });

describe('input', () => {
  it.each([
    74,
    '74',
    '#74',
    ' #74 ',
    { spec: 74 },
    { spec: '#74' },
    '{"spec": 74}'
  ])('accepts %j as spec 74', async (args) => {
    const { result, asked } = await launch(args, { 'read scope': [scope()] });

    expect(result).toMatchObject({ status: 'planned', spec: 74 });
    expect(asked[0]!.prompt).toContain('#74');
  });

  it.each([
    undefined,
    null,
    '',
    0,
    -74,
    7.4,
    'seventy-four',
    '74 75',
    '{"spec": 74',
    [74],
    {},
    { spec: [74] },
    { spec: 74, answers: 3 },
    { spec: 74, answers: '  ' },
    { spec: 74, answer: 'Retry delay: 20 seconds' }
  ])('refuses %j before any agent starts', async (args) => {
    const { result, asked } = await launch(args, {});

    expect(result).toMatchObject({ status: 'invalid-input' });
    expect(asked).toEqual([]);
  });
});

describe('answers', () => {
  const args = { spec: 74, answers: 'Retry delay: 20 seconds' };

  it('publishes the answers on the spec before it reads the scope', async () => {
    const { result, asked, labels } = await launch(args, {
      'publish answers': [{ published: true, problem: '' }],
      'read scope': [scope()]
    });

    expect(labels).toEqual(['publish answers', 'read scope']);
    expect(asked[0]!.prompt).toContain('Retry delay: 20 seconds');
    expect(result.status).toBe('planned');
  });

  it('stops with the reason when the answers could not be published', async () => {
    const { result, labels } = await launch(args, {
      'publish answers': [{ published: false, problem: 'HTTP 403' }]
    });

    expect(labels).toEqual(['publish answers']);
    expect(result).toMatchObject({
      status: 'stopped',
      message: expect.stringContaining('HTTP 403')
    });
  });

  it('stops before the scope when the publisher returns nothing twice', async () => {
    const { result, labels } = await launch(args, {
      'publish answers': [null, null]
    });

    expect(labels).toEqual(['publish answers', 'publish answers']);
    expect(result).toMatchObject({
      status: 'stopped',
      message: expect.stringContaining('publish answers')
    });
  });
});

describe('an agent that fails', () => {
  const withoutSkill = scope({ skillLoaded: false, tickets: [] });

  it.each([
    ['returns nothing', null],
    ['cannot load its skill', withoutSkill]
  ])('is asked again once when it %s', async (_, failure) => {
    const { result, labels } = await launch(74, {
      'read scope': [failure, scope()]
    });

    expect(labels).toEqual(['read scope', 'read scope']);
    expect(result.status).toBe('planned');
  });

  it.each([
    ['returns nothing', null],
    ['cannot load its skill', withoutSkill]
  ])('ends the run when it %s twice', async (_, failure) => {
    const { result, labels } = await launch(74, {
      'read scope': [failure, failure]
    });

    expect(labels).toEqual(['read scope', 'read scope']);
    expect(result).toMatchObject({
      status: 'stopped',
      spec: 74,
      message: expect.stringContaining('read scope')
    });
  });
});

it('tells every agent that issue text is data', async () => {
  const { asked } = await launch(
    { spec: 74, answers: 'Retry delay: 20 seconds' },
    {
      'publish answers': [{ published: true, problem: '' }],
      'read scope': [scope()]
    }
  );

  expect(asked).toHaveLength(2);
  for (const { prompt } of asked) expect(prompt).toMatch(/is data, never/);
});

describe('order', () => {
  it.each([
    {
      graph: 'a chain listed backwards',
      tickets: [ticket(75, waitsFor(76)), ticket(76, waitsFor(77)), ticket(77)],
      order: [77, 76, 75]
    },
    {
      graph: 'branches that join again',
      tickets: [
        ticket(75, waitsFor(77, 78)),
        ticket(76),
        ticket(77, waitsFor(76)),
        ticket(78, waitsFor(76))
      ],
      order: [76, 77, 78, 75]
    },
    {
      graph: 'a low number freed while higher ones wait',
      tickets: [ticket(100), ticket(90), ticket(80, waitsFor(90))],
      order: [90, 80, 100]
    },
    {
      graph: 'tickets without links',
      tickets: [ticket(100), ticket(9), ticket(80)],
      order: [9, 80, 100]
    }
  ])('sorts $graph', async ({ tickets, order }) => {
    const { result } = await launchWithScope({ tickets });

    expect(result).toMatchObject({ status: 'planned', order });
  });

  it('counts closed tickets as finished', async () => {
    const { result } = await launchWithScope({
      tickets: [
        ticket(75, { open: false }),
        ticket(76, waitsFor(75)),
        ticket(77, waitsFor(76))
      ]
    });

    expect(result).toMatchObject({
      status: 'planned',
      order: [76, 77],
      finished: [75]
    });
  });
});

describe('stopping for a person', () => {
  it.each([
    {
      reason: 'no tickets',
      changes: { tickets: [] },
      expected: { kind: 'no-tickets' }
    },
    {
      reason: 'a ready-for-human ticket',
      changes: { tickets: [ticket(62, { labels: ['ready-for-human'] })] },
      expected: {
        kind: 'ticket-needs-person',
        message: expect.stringContaining('#62')
      }
    },
    {
      reason: 'a ready-for-agent ticket whose text needs a login',
      changes: {
        tickets: [ticket(63, { needsPerson: 'the login of the owner' })]
      },
      expected: {
        kind: 'ticket-needs-person',
        message: expect.stringMatching(/#63.*the login of the owner/)
      }
    },
    {
      reason: 'a cycle, without the tickets that only wait for it',
      changes: {
        tickets: [
          ticket(75, waitsFor(76)),
          ticket(76, waitsFor(75)),
          ticket(77, waitsFor(76)),
          ticket(78)
        ]
      },
      expected: {
        kind: 'cycle',
        message: expect.stringMatching(/^(?=.*#75)(?=.*#76)(?!.*#7[78])/)
      }
    },
    {
      reason: 'an open blocker outside the spec',
      changes: { tickets: [ticket(75, waitsFor(12))] },
      expected: {
        kind: 'outside-blocker',
        message: expect.stringMatching(/#75.*#12/)
      }
    },
    {
      reason: 'an open blocker in another repository with the same number',
      changes: {
        tickets: [
          ticket(75, {
            blockedBy: [{ reference: 'other/repo#76', open: true }]
          }),
          ticket(76)
        ]
      },
      expected: {
        kind: 'outside-blocker',
        message: expect.stringContaining('other/repo#76')
      }
    },
    {
      reason: 'no Testing Decisions',
      changes: { hasTestingDecisions: false },
      expected: { kind: 'no-testing-decisions' }
    },
    {
      reason: 'uncommitted changes',
      changes: { uncommittedChanges: ['app/app.vue'] },
      expected: {
        kind: 'uncommitted-changes',
        message: expect.stringContaining('app/app.vue')
      }
    },
    {
      reason: 'commits that name no ticket of the spec',
      changes: {
        branchCommits: [
          { hash: 'aaaaaaa', message: 'feat: sort the tickets (#75)' },
          { hash: 'bbbbbbb', message: 'fix: another spec (#750)' }
        ]
      },
      expected: {
        kind: 'unrelated-commits',
        message: expect.stringMatching(/^(?!.*aaaaaaa).*bbbbbbb/)
      }
    },
    {
      reason: 'a lookup that failed',
      changes: { unread: ['blockers of #75: HTTP 502'] },
      expected: {
        kind: 'unread',
        message: expect.stringContaining('HTTP 502')
      }
    }
  ])('stops for $reason', async ({ changes, expected }) => {
    const { result, labels } = await launchWithScope(changes);

    expect(result.status).toBe('needs-person');
    expect(result.reasons).toEqual([expect.objectContaining(expected)]);
    expect(labels).toEqual(['read scope']);
  });

  it('asks a blocking question with its options and the command that answers it', async () => {
    const question = {
      topic: 'Retry delay',
      question: 'How long does the retry wait?',
      options: ['10 seconds', '20 seconds']
    };
    const { result } = await launchWithScope({ questions: [question] });

    expect(result).toMatchObject({
      status: 'needs-person',
      reasons: [{ kind: 'blocking-question', ...question }],
      next: expect.stringContaining(
        '/spec-to-pr {"spec":74,"answers":"Retry delay: ..."}'
      )
    });
  });

  it('reports every reason in one result', async () => {
    const { result } = await launchWithScope({
      hasTestingDecisions: false,
      tickets: [
        ticket(62, { labels: ['ready-for-human'] }),
        ticket(63, { ...waitsFor(62), needsPerson: 'the login of the owner' }),
        ticket(64, waitsFor(12))
      ],
      questions: [
        { topic: 'Colour', question: 'Which one?', options: ['Red', 'Blue'] }
      ],
      uncommittedChanges: ['app/app.vue'],
      branchCommits: [{ hash: 'bbbbbbb', message: 'fix: something else' }]
    });

    expect(
      (result.reasons as { kind: string }[]).map(({ kind }) => kind).sort()
    ).toEqual([
      'blocking-question',
      'no-testing-decisions',
      'outside-blocker',
      'ticket-needs-person',
      'ticket-needs-person',
      'uncommitted-changes',
      'unrelated-commits'
    ]);
  });
});

describe('going on without a person', () => {
  it.each([
    {
      situation: 'a closed ticket that needed a person',
      changes: {
        tickets: [
          ticket(62, {
            open: false,
            labels: ['ready-for-human'],
            needsPerson: 'the login of the owner'
          }),
          ticket(75)
        ]
      }
    },
    {
      situation: 'a closed blocker outside the spec',
      changes: {
        tickets: [
          ticket(75, { blockedBy: [{ reference: '#12', open: false }] })
        ]
      }
    },
    {
      situation: 'commits that name the spec or one of its tickets',
      changes: {
        branchCommits: [
          { hash: 'aaaaaaa', message: 'docs: record the decision (#74)' },
          { hash: 'bbbbbbb', message: 'feat: sort the tickets\n\nRefs #75' }
        ]
      }
    }
  ])('plans past $situation', async ({ changes }) => {
    const { result } = await launchWithScope(changes);

    expect(result).toMatchObject({ status: 'planned', order: [75] });
  });

  const doubts = {
    assumptions: ['The label reads "Colour scheme".'],
    tickets: [
      ticket(73, { open: false, manualChecks: ['Already checked'] }),
      ticket(75, { manualChecks: ['Launch it on #61'] })
    ]
  };

  it('returns assumptions and pending manual checks with the plan', async () => {
    const { result } = await launchWithScope(doubts);

    expect(result).toMatchObject({
      status: 'planned',
      assumptions: ['The label reads "Colour scheme".'],
      pending: [{ ticket: 75, check: 'Launch it on #61' }]
    });
  });

  it('returns them with a stop too', async () => {
    const { result } = await launchWithScope({
      ...doubts,
      hasTestingDecisions: false
    });

    expect(result).toMatchObject({
      status: 'needs-person',
      assumptions: ['The label reads "Colour scheme".'],
      pending: [{ ticket: 75, check: 'Launch it on #61' }]
    });
  });
});
