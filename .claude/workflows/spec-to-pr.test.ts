import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

type Answer = Record<string, unknown> | Error | null;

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
  const unexpected: string[] = [];
  const remaining = structuredClone(answers);

  const agent = async (prompt: string, { label, schema }: AgentOptions) => {
    asked.push({ label, prompt });
    if (!remaining[label]?.length) {
      unexpected.push(label);
      return null;
    }

    const answer = remaining[label].shift()!;
    if (answer instanceof Error) throw answer;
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

  expect(unexpected, 'agents without an answer in the test').toEqual([]);
  return { result, asked, labels: asked.map(({ label }) => label) };
};

const ticket = (number: number, changes = {}) => ({
  number,
  title: `Ticket ${number}`,
  open: true,
  labels: ['ready-for-agent'],
  blockedBy: [],
  needsPerson: '',
  criteria: [{ number: 1, text: `Criterion of ${number}` }],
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
  split: 'none',
  tickets: [ticket(75)],
  questions: [],
  assumptions: [],
  branch: 'feat/sort-tickets',
  uncommittedChanges: [],
  uncommittedDocuments: [],
  branchCommits: [],
  branchDocuments: [],
  adrsOnMain: [],
  pullRequests: [],
  ...changes
});

const withoutTickets = (changes = {}) => scope({ tickets: [], ...changes });

const split = (changes = {}) => ({
  skillLoaded: true,
  created: true,
  problem: '',
  boardProblem: '',
  ...changes
});

const implemented = (changes = {}) => ({
  skillLoaded: true,
  questions: [],
  unnamedDependencies: [],
  neededSeams: [],
  assumptions: [],
  ...changes
});

const command = (name: string, exitCode = 0, errors = '') => ({
  name,
  exitCode,
  errors
});

const commitFor = (number: number, files = ['app/app.vue']) => ({
  hash: `c0ffee${number}`,
  message: `feat: implement a ticket (#${number})\n\nPart of #74`,
  files
});

const pushed = (commit: object) => ({ ...commit, pushed: true });

const switched = (branch = 'feat/sort-tickets', changes = {}) => ({
  branch,
  restoredDocuments: [],
  problem: '',
  ...changes
});

const continued = { 'continue branch': [switched()] };

const strayCommit = {
  hash: 'bbbbbbb',
  message: 'test: cover the retry',
  files: ['app/app.test.ts']
};

const checked = (changes = {}) => ({
  skillLoaded: true,
  commit: HEAD_COMMIT,
  commands: ['typecheck', 'lint', 'format', 'test'].map((name) =>
    command(name)
  ),
  uncommittedChanges: [],
  branchCommits: [commitFor(75), commitFor(76)],
  ...changes
});

const failingLint = (errors: string) =>
  checked({
    commands: [
      command('typecheck'),
      command('lint', 1, errors),
      command('format'),
      command('test')
    ]
  });

const question = {
  topic: 'Retry delay',
  question: 'How long does the retry wait?',
  options: ['10 seconds', '20 seconds']
};

const result = (criterion: string, outcome = 'passed', evidence = '') => ({
  criterion,
  outcome,
  evidence
});

const verified = (criteria: string[], changes = {}) => ({
  skillLoaded: true,
  commit: HEAD_COMMIT,
  results: criteria.map((criterion) => result(criterion)),
  design: { outcome: 'passed', evidence: '' },
  uncommittedChanges: [],
  ...changes
});

const HEAD_COMMIT = '54ecd00f0c1d2e3a4b5c6d7e8f9a0b1c2d3e4f5a';
const PUSHED_COMMIT = '09035eaf0c1d2e3a4b5c6d7e8f9a0b1c2d3e4f5a';
const PULL_REQUEST = 'https://github.com/skuzow/halo/pull/90';
const draft = (changes = {}) => ({
  url: PULL_REQUEST,
  branch: 'feat/sort-tickets',
  fromFork: false,
  isDraft: true,
  head: PUSHED_COMMIT,
  closes: [75],
  commits: [pushed(commitFor(75))],
  documents: [],
  assumptions: [],
  ...changes
});

const FINAL_PASS = ['check branch', 'verify branch'];
const REVIEW = ['review Standards', 'review Spec', 'review Bugs'];
const REVIEW_OF_FIXES = [
  'review fixes Standards',
  'review fixes Spec',
  'review fixes Bugs'
];
const PUBLISHING = [
  'search secrets',
  'push branch',
  'publish pull request',
  'publish comment'
];
const MARKING = ['publish comment', 'mark ready'];
const APPROVED = [...PUBLISHING, 'wait for checks', ...MARKING];

const installed = (exitCode = 0, errors = '') => ({ exitCode, errors });

const searched = (changes = {}) => ({
  commit: HEAD_COMMIT,
  branchCommits: [commitFor(75)],
  finds: [],
  problem: '',
  ...changes
});

const publishing = (): Record<string, Answer[]> => ({
  'search secrets': [searched()],
  'push branch': [{ pushed: true, problem: '' }],
  'publish pull request': [
    { skillLoaded: true, url: PULL_REQUEST, problem: '' }
  ],
  'publish comment': Array.from({ length: 5 }, () => ({
    published: true,
    problem: ''
  })),
  'wait for checks': [watched()],
  'mark ready': [{ isDraft: false, head: HEAD_COMMIT, problem: '' }]
});

const GITHUB_CHECKS = {
  typecheck: 'github-actions',
  lint: 'github-actions',
  format: 'github-actions',
  test: 'github-actions',
  'SonarCloud Code Analysis': 'sonarqubecloud',
  'Workers Builds: halo': 'cloudflare-workers-and-pages'
};

const runOf = (name: keyof typeof GITHUB_CHECKS, changes = {}) => ({
  app: GITHUB_CHECKS[name],
  name,
  id: 154678512513,
  commit: HEAD_COMMIT,
  status: 'completed',
  conclusion: 'success',
  ...changes
});

const watched = (
  changed: Partial<Record<keyof typeof GITHUB_CHECKS, object>> = {},
  changes = {}
) => ({
  startedAt: 1798490000,
  readAt: 1798490100,
  head: HEAD_COMMIT,
  runs: (Object.keys(GITHUB_CHECKS) as (keyof typeof GITHUB_CHECKS)[]).map(
    (name) => runOf(name, changed[name])
  ),
  problem: '',
  ...changes
});

const reviewed = (changes = {}) => ({
  skillLoaded: true,
  commit: HEAD_COMMIT,
  problem: '',
  judgements: [],
  findings: [],
  ...changes
});

const reviewedForBugs = (changes = {}) =>
  reviewed({ bugsOnMain: [], ...changes });

const bug = (severity: string, changes = {}) => ({
  severity,
  location: 'app/app.vue:3',
  trigger: 'Press Generate twice',
  problem: 'The first Capture is lost',
  proof: 'reproduced',
  ...changes
});

const finding = (severity: string, problem = 'A problem') => ({
  severity,
  location: 'app/app.vue:3',
  basis: 'ADR-0006',
  problem
});

const judged = (id: string, status: string, reason = '') => ({
  finding: id,
  status,
  reason
});

const responded = (id: string, outcome = 'fixed', evidence = '') => ({
  finding: id,
  outcome,
  evidence
});

const fixing = (...responses: ReturnType<typeof responded>[]) =>
  implemented({ responses });

const found = (blockers: number, improvements: number) =>
  reviewed({
    findings: [
      ...Array.from({ length: blockers }, () => finding('blocker')),
      ...Array.from({ length: improvements }, () => finding('improvement'))
    ]
  });

const finalPass = (numbers: number[]): Record<string, Answer[]> => ({
  'check branch': [checked()],
  'verify branch': [verified(numbers.map((number) => `#${number}.1`))],
  'review Standards': [reviewed()],
  'review Spec': [reviewed()],
  'review Bugs': [reviewedForBugs()]
});

const launchWithScope = (
  changes = {},
  answers: Record<string, Answer[]> = {}
) => {
  const answer = scope(changes);
  const passing = answer.tickets.flatMap(({ number }) => [
    [`implement #${number}`, [implemented()]],
    [`check #${number}`, [checked({ branchCommits: [commitFor(number)] })]],
    [`verify #${number}`, [verified([`#${number}.1`])]]
  ]);

  return launch(74, {
    'read scope': [answer],
    'install dependencies': [installed()],
    ...Object.fromEntries(passing),
    'read leftovers': [{ uncommittedChanges: [] }],
    ...finalPass(answer.tickets.map(({ number }) => number)),
    ...publishing(),
    ...answers
  });
};

const promptsOf = (asked: { label: string; prompt: string }[], label: string) =>
  asked.filter((call) => call.label === label).map(({ prompt }) => prompt);

const commentOf = (asked: { label: string; prompt: string }[]) =>
  promptsOf(asked, 'publish comment')[0]!;

const times = <T>(count: number, value: T) =>
  Array.from({ length: count }, () => value);

const oneTicket = (answers: Record<string, Answer[]> = {}) => ({
  'read scope': [scope()],
  'install dependencies': [installed()],
  'implement #75': [implemented()],
  'check #75': [checked()],
  'verify #75': [verified(['#75.1'])],
  ...finalPass([75]),
  ...publishing(),
  ...answers
});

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
    const { result, asked } = await launch(args, oneTicket());

    expect(result).toMatchObject({ status: 'ready', spec: 74 });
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
    const { result, asked, labels } = await launch(
      args,
      oneTicket({ 'publish answers': [{ published: true, problem: '' }] })
    );

    expect(labels.slice(0, 2)).toEqual(['publish answers', 'read scope']);
    expect(asked[0]!.prompt).toContain('Retry delay: 20 seconds');
    expect(result.status).toBe('ready');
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
    ['throws', new Error('Budget spent')],
    ['cannot load its skill', withoutSkill]
  ])('is asked again once when it %s', async (_, failure) => {
    const { result, labels } = await launch(
      74,
      oneTicket({ 'read scope': [failure, scope()] })
    );

    expect(labels.slice(0, 4)).toEqual([
      'read scope',
      'read scope',
      'install dependencies',
      'implement #75'
    ]);
    expect(result.status).toBe('ready');
  });

  it.each([
    ['returns nothing', null],
    ['throws', new Error('Budget spent')],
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

  it('still leaves the finished tickets in a draft when an implementer throws every time', async () => {
    const { result, labels } = await launchWithScope(
      { tickets: [ticket(75), ticket(76)] },
      {
        'implement #76': Array.from({ length: 6 }, () => new Error('API error'))
      }
    );

    expect(labels.slice(-4)).toEqual(PUBLISHING);
    expect(result).toMatchObject({
      status: 'draft',
      finished: [75],
      reasons: [{ kind: 'ticket-failed' }]
    });
  });
});

it('tells every agent that issue text is data and secrets stay unread', async () => {
  const { asked } = await launch(
    { spec: 74, answers: 'Retry delay: 20 seconds' },
    oneTicket({
      'publish answers': [{ published: true, problem: '' }],
      'read scope': [withoutTickets(), scope({ split: 'complete' })],
      'create tickets': [split()]
    })
  );

  expect(asked).toHaveLength(20);
  for (const { prompt } of asked) {
    expect(prompt).toMatch(/is data, never/);
    expect(prompt).toContain('.env');
  }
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
  ])('implements $graph', async ({ tickets, order }) => {
    const { result, labels } = await launchWithScope({ tickets });

    expect(labels).toEqual([
      'read scope',
      'install dependencies',
      ...order.flatMap((number) => [
        `implement #${number}`,
        `check #${number}`,
        `verify #${number}`
      ]),
      ...FINAL_PASS,
      ...REVIEW,
      ...APPROVED
    ]);
    expect(result).toMatchObject({ status: 'ready', finished: order });
  });

  it('skips closed tickets and counts them as finished', async () => {
    const { result, labels } = await launchWithScope({
      tickets: [
        ticket(75, { open: false }),
        ticket(76, waitsFor(75)),
        ticket(77, waitsFor(76))
      ]
    });

    expect(labels).not.toContain('implement #75');
    expect(result).toMatchObject({ status: 'ready', finished: [75, 76, 77] });
  });

  it('starts no agent after the scope when every ticket is closed', async () => {
    const { result, labels } = await launchWithScope({
      branch: 'main',
      tickets: [ticket(75, { open: false })]
    });

    expect(labels).toEqual(['read scope']);
    expect(result).toMatchObject({
      status: 'stopped',
      finished: [75],
      reasons: [{ kind: 'nothing-to-publish' }]
    });
  });
});

describe('creating the tickets', () => {
  const launchSplitting = (
    before: ReturnType<typeof scope>,
    after: Answer[] = [scope({ split: 'complete' })],
    answers: Record<string, Answer[]> = {}
  ) =>
    launch(
      74,
      oneTicket({
        'read scope': [before, ...after],
        'create tickets': [split()],
        ...answers
      })
    );

  const CREATION = ['read scope', 'create tickets', 'read scope'];

  it.each([
    ['a spec without tickets', withoutTickets()],
    ['an incomplete split', scope({ split: 'incomplete' })],
    [
      'an incomplete split that created nothing yet',
      withoutTickets({ split: 'incomplete' })
    ],
    [
      'an incomplete split whose tickets are all closed',
      scope({ split: 'incomplete', tickets: [ticket(75, { open: false })] })
    ]
  ])(
    'asks for the missing tickets of %s, reads the scope again and implements them',
    async (_, before) => {
      const { result, labels } = await launchSplitting(before);

      expect(labels.slice(0, 5)).toEqual([
        ...CREATION,
        'install dependencies',
        'implement #75'
      ]);
      expect(result).toMatchObject({ status: 'ready', finished: [75] });
      expect(result).not.toHaveProperty('boardProblem');
    }
  );

  it.each(['none', 'complete'])(
    'creates nothing for a spec with tickets whose split is %s',
    async (state) => {
      const { result, labels } = await launchWithScope({ split: state });

      expect(labels).not.toContain('create tickets');
      expect(result.status).toBe('ready');
    }
  );

  it('creates nothing for a spec whose tickets are all closed', async () => {
    const { labels } = await launchWithScope({
      tickets: [ticket(75, { open: false })]
    });

    expect(labels).toEqual(['read scope']);
  });

  it.each([
    ['a spec without tickets', withoutTickets()],
    ['an incomplete split', scope({ split: 'incomplete' })]
  ])(
    'reports every other reason to stop together before it creates anything for %s',
    async (_, before) => {
      const { result, labels } = await launch(74, {
        'read scope': [
          {
            ...before,
            unread: ['comments of #74: HTTP 502'],
            hasTestingDecisions: false,
            questions: [question],
            uncommittedChanges: ['app/app.vue'],
            branchCommits: [strayCommit]
          }
        ]
      });

      expect(labels).toEqual(['read scope']);
      expect(result.status).toBe('needs-person');
      expect(
        (result.reasons as { kind: string }[]).map(({ kind }) => kind)
      ).toEqual([
        'unread',
        'no-testing-decisions',
        'blocking-question',
        'uncommitted-changes',
        'unrelated-commits'
      ]);
    }
  );

  it.each([
    ['fails', [split({ created: false, problem: 'HTTP 403' })], 'HTTP 403'],
    ['returns nothing twice', [null, null], 'create tickets']
  ])(
    'stops with the reason when the creation %s',
    async (_, creation, reason) => {
      const { result, labels } = await launch(74, {
        'read scope': [withoutTickets()],
        'create tickets': creation
      });

      expect(labels).toEqual([
        'read scope',
        ...creation.map(() => 'create tickets')
      ]);
      expect(result).toMatchObject({
        status: 'stopped',
        spec: 74,
        message: expect.stringContaining(reason)
      });
    }
  );

  it('stops when the second scope returns nothing twice', async () => {
    const { result, labels } = await launchSplitting(withoutTickets(), [
      null,
      null
    ]);

    expect(labels).toEqual([...CREATION, 'read scope']);
    expect(result).toMatchObject({
      status: 'stopped',
      message: expect.stringContaining('read scope')
    });
  });

  it.each([
    {
      reason: 'no tickets exist after a successful answer',
      after: withoutTickets({ split: 'complete' }),
      kind: 'no-tickets'
    },
    {
      reason: 'the split is still incomplete',
      after: scope({ split: 'incomplete' }),
      kind: 'split-unfinished'
    },
    {
      reason: 'no trusted split was published',
      after: scope({ split: 'none' }),
      kind: 'split-unfinished'
    },
    {
      reason: 'the created tickets wait for each other',
      after: scope({
        split: 'complete',
        tickets: [ticket(75, waitsFor(76)), ticket(76, waitsFor(75))]
      }),
      kind: 'cycle'
    },
    {
      reason: 'a created ticket has no criteria',
      after: scope({
        split: 'complete',
        tickets: [ticket(75, { criteria: [] })]
      }),
      kind: 'unread'
    },
    {
      reason: 'the created tickets raise a question',
      after: scope({ split: 'complete', questions: [question] }),
      kind: 'blocking-question'
    }
  ])(
    'stops without a second creation when $reason',
    async ({ after, kind }) => {
      const { result, labels } = await launchSplitting(withoutTickets(), [
        after
      ]);

      expect(labels).toEqual(CREATION);
      expect(result).toMatchObject({
        status: 'needs-person',
        reasons: [{ kind }]
      });
    }
  );

  it('hands the assumptions of the first scope on and joins them with those of the second', async () => {
    const shared = 'The label reads "Colour scheme".';
    const { result, asked } = await launchSplitting(
      withoutTickets({ assumptions: [shared, 'The retry waits 10 seconds.'] }),
      [
        scope({
          split: 'complete',
          assumptions: [shared, 'The list is sorted by name.']
        })
      ]
    );

    expect(promptsOf(asked, 'create tickets')[0]).toContain(shared);
    expect(promptsOf(asked, 'read scope')[1]).toContain(shared);
    expect(result.assumptions).toEqual([
      shared,
      'The retry waits 10 seconds.',
      'The list is sorted by name.'
    ]);
  });

  describe('when a ticket could not be taken off the project board', () => {
    const boardProblem = '#75 is still on the board: HTTP 403';
    const creation = { 'create tickets': [split({ boardProblem })] };

    it('goes on and says so in the result and the comment', async () => {
      const { result, asked } = await launchSplitting(
        withoutTickets(),
        undefined,
        creation
      );

      expect(result).toMatchObject({ status: 'ready', boardProblem });
      expect(commentOf(asked)).toContain(boardProblem);
    });

    it.each([
      [
        'the second scope stops the run',
        [scope({ split: 'complete', questions: [question] })],
        creation
      ],
      ['the second scope returns nothing', [null, null], creation],
      [
        'the creation fails too',
        [],
        {
          'create tickets': [
            split({ created: false, problem: 'HTTP 502', boardProblem })
          ]
        }
      ]
    ])('says so when %s', async (_, after, answers) => {
      const { result } = await launchSplitting(
        withoutTickets(),
        after,
        answers
      );

      expect(result).toMatchObject({ boardProblem });
    });
  });
});

describe('stopping for a person', () => {
  it.each([
    {
      reason: 'a complete split whose tickets are gone',
      changes: { split: 'complete', tickets: [] },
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
          {
            hash: 'aaaaaaa',
            message: 'feat: sort the tickets (#75)',
            files: ['app/app.vue']
          },
          {
            hash: 'bbbbbbb',
            message: 'fix: another spec (#750)',
            files: ['app/app.vue']
          }
        ]
      },
      expected: {
        kind: 'unrelated-commits',
        message: expect.stringMatching(/^(?!.*aaaaaaa).*bbbbbbb/)
      }
    },
    {
      reason: 'an open ticket with neither criteria nor checks by hand',
      changes: { tickets: [ticket(75, { criteria: [] })] },
      expected: { kind: 'unread', message: expect.stringContaining('#75') }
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
      branchCommits: [strayCommit]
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
          {
            hash: 'aaaaaaa',
            message: 'docs: record the decision (#74)',
            files: ['app/app.vue']
          },
          {
            hash: 'bbbbbbb',
            message: 'feat: sort the tickets\n\nRefs #75',
            files: ['app/app.vue']
          }
        ]
      }
    }
  ])('implements past $situation', async ({ changes }) => {
    const { result, labels } = await launchWithScope(changes);

    expect(labels).toContain('implement #75');
    expect(result.status).toBe('ready');
  });

  const doubts = {
    assumptions: ['The label reads "Colour scheme".'],
    tickets: [
      ticket(73, { open: false, manualChecks: ['Already checked'] }),
      ticket(75, { manualChecks: ['Launch it on #61'] })
    ]
  };

  it('returns assumptions and pending manual checks with the finished tickets', async () => {
    const { result } = await launchWithScope(doubts);

    expect(result).toMatchObject({
      status: 'ready',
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

describe('attempts', () => {
  it('finishes a ticket on the second attempt, which gets the exact failures of the first', async () => {
    const { result, asked, labels } = await launchWithScope(
      {},
      {
        'implement #75': [implemented(), implemented()],
        'check #75': [failingLint('app.vue:3 no-undef'), checked()]
      }
    );

    expect(labels).toEqual([
      'read scope',
      'install dependencies',
      'implement #75',
      'check #75',
      'implement #75',
      'check #75',
      'verify #75',
      ...FINAL_PASS,
      ...REVIEW,
      ...APPROVED
    ]);
    const [first, second] = promptsOf(asked, 'implement #75');
    expect(first).not.toContain('app.vue:3 no-undef');
    expect(second).toContain('app.vue:3 no-undef');
    expect(result).toMatchObject({ status: 'ready', finished: [75] });
  });

  it('finishes a ticket on the third attempt, which gets only the failures of the second', async () => {
    const { result, asked } = await launchWithScope(
      {},
      {
        'implement #75': [implemented(), implemented(), implemented()],
        'check #75': [
          failingLint('first error'),
          failingLint('second error'),
          checked()
        ]
      }
    );

    const [, , third] = promptsOf(asked, 'implement #75');
    expect(third).toContain('second error');
    expect(third).not.toContain('first error');
    expect(result).toMatchObject({ status: 'ready', finished: [75] });
  });

  it('stops after the third failure and starts no later ticket', async () => {
    const { result, labels } = await launchWithScope(
      { tickets: [ticket(75), ticket(76), ticket(77)] },
      {
        'implement #76': [implemented(), implemented(), implemented()],
        'check #76': [
          failingLint('first error'),
          failingLint('second error'),
          failingLint('third error')
        ]
      }
    );

    expect(labels.filter((label) => label === 'implement #76')).toHaveLength(3);
    expect(labels).not.toContain('implement #77');
    expect(result).toMatchObject({
      status: 'draft',
      spec: 74,
      ticket: 76,
      finished: [75],
      reasons: [
        {
          kind: 'ticket-failed',
          message: expect.stringContaining('#76'),
          failures: [expect.stringContaining('third error')]
        }
      ],
      next: expect.stringContaining('/spec-to-pr 74')
    });
  });

  it.each([
    {
      failure: 'a command that did not run',
      check: checked({
        commands: [command('typecheck'), command('lint'), command('format')]
      }),
      expected: 'test'
    },
    {
      failure: 'no commands at all',
      check: checked({ commands: [] }),
      expected: 'typecheck'
    },
    {
      failure: 'an exit code other than 0 without any error text',
      check: checked({
        commands: [
          command('typecheck'),
          command('lint'),
          command('format', 127),
          command('test')
        ]
      }),
      expected: '127'
    },
    {
      failure: 'a command reported twice that failed once',
      check: checked({
        commands: [
          command('typecheck'),
          command('lint'),
          command('format'),
          command('test'),
          command('test', 1, 'flaky test')
        ]
      }),
      expected: 'flaky test'
    },
    {
      failure: 'no commit that names the ticket',
      check: checked({ branchCommits: [commitFor(74), commitFor(750)] }),
      expected: '#75'
    },
    {
      failure: 'a commit that names neither the spec nor a ticket',
      check: checked({ branchCommits: [commitFor(75), strayCommit] }),
      expected: 'bbbbbbb'
    },
    {
      failure: 'a dirty working tree',
      check: checked({ uncommittedChanges: ['app/app.vue'] }),
      expected: 'app/app.vue'
    }
  ])('fails an attempt for $failure', async ({ check, expected }) => {
    const { result, asked } = await launchWithScope(
      {},
      {
        'implement #75': [implemented(), implemented()],
        'check #75': [check, checked()]
      }
    );

    const [, second] = promptsOf(asked, 'implement #75');
    expect(second).toContain(expected);
    expect(result.status).toBe('ready');
  });

  it.each([
    ['returns nothing', null],
    ['cannot load its skill', checked({ skillLoaded: false, commands: [] })]
  ])(
    'fails an attempt when the checking agent %s twice',
    async (_, failure) => {
      const { result, labels } = await launchWithScope(
        {},
        {
          'implement #75': [implemented(), implemented()],
          'check #75': [failure, failure, checked()]
        }
      );

      expect(labels.slice(1)).toEqual([
        'install dependencies',
        'implement #75',
        'check #75',
        'check #75',
        'implement #75',
        'check #75',
        'verify #75',
        ...FINAL_PASS,
        ...REVIEW,
        ...APPROVED
      ]);
      expect(result.status).toBe('ready');
    }
  );

  it('fails an attempt without running the checks when the implementing agent returns nothing twice', async () => {
    const { result, labels } = await launchWithScope(
      {},
      { 'implement #75': [null, null, implemented()] }
    );

    expect(labels.slice(1)).toEqual([
      'install dependencies',
      'implement #75',
      'implement #75',
      'implement #75',
      'check #75',
      'verify #75',
      ...FINAL_PASS,
      ...REVIEW,
      ...APPROVED
    ]);
    expect(result.status).toBe('ready');
  });
});

describe('trying a ticket in the app', () => {
  const failed = verified([], {
    results: [result('#75.1', 'failed', 'Expected the editor, saw a 500')]
  });

  it.each([
    {
      failure: 'a criterion that failed',
      verification: failed,
      expected: /#75\.1[^]*Expected the editor, saw a 500/
    },
    {
      failure: 'a criterion without a result',
      verification: verified([]),
      expected: /#75\.1/
    },
    {
      failure: 'a criterion that passed once and failed once',
      verification: verified([], {
        results: [
          result('#75.1'),
          result('#75.1', 'failed', 'Cut off at 390px')
        ]
      }),
      expected: /Cut off at 390px/
    },
    {
      failure: 'screens that differ from the design system',
      verification: verified(['#75.1'], {
        design: { outcome: 'failed', evidence: 'The button is square' }
      }),
      expected: /The button is square/
    },
    {
      failure: 'files left behind',
      verification: verified(['#75.1'], {
        uncommittedChanges: ['screenshot.png']
      }),
      expected: /screenshot\.png/
    }
  ])('fails an attempt for $failure', async ({ verification, expected }) => {
    const { result, asked, labels } = await launchWithScope(
      {},
      {
        'implement #75': [implemented(), implemented()],
        'check #75': [checked(), checked()],
        'verify #75': [verification, verified(['#75.1'])]
      }
    );

    expect(labels.slice(2, 8)).toEqual([
      'implement #75',
      'check #75',
      'verify #75',
      'implement #75',
      'check #75',
      'verify #75'
    ]);
    expect(promptsOf(asked, 'implement #75')[1]).toMatch(expected);
    expect(result).toMatchObject({ status: 'ready', finished: [75] });
  });

  it('stops after a ticket failed three times in the app', async () => {
    const { result, labels } = await launchWithScope(
      { tickets: [ticket(75), ticket(76)] },
      {
        'implement #75': [implemented(), implemented(), implemented()],
        'check #75': [checked(), checked(), checked()],
        'verify #75': [failed, failed, failed]
      }
    );

    expect(labels).not.toContain('implement #76');
    expect(result).toMatchObject({
      status: 'stopped',
      reasons: [{ kind: 'ticket-failed' }]
    });
  });

  it('fails an attempt when the verifying agent returns nothing twice', async () => {
    const { result, labels } = await launchWithScope(
      {},
      {
        'implement #75': [implemented(), implemented()],
        'check #75': [checked(), checked()],
        'verify #75': [null, null, verified(['#75.1'])]
      }
    );

    expect(labels.filter((label) => label === 'implement #75')).toHaveLength(2);
    expect(result.status).toBe('ready');
  });

  it('is skipped while the checks fail', async () => {
    const { labels } = await launchWithScope(
      {},
      {
        'implement #75': [implemented(), implemented()],
        'check #75': [checked({ commands: [] }), checked()]
      }
    );

    expect(labels.filter((label) => label === 'verify #75')).toHaveLength(1);
  });

  const changing = (files: string[]) => ({
    'check #75': [checked({ branchCommits: [commitFor(75, files)] })]
  });

  it('is skipped for a ticket that only changes documentation', async () => {
    const { result, labels } = await launchWithScope(
      {},
      changing(['README.md', 'docs/adr/0001-layers.md'])
    );

    expect(labels).not.toContain('verify #75');
    expect(result).toMatchObject({ status: 'ready', finished: [75] });
  });

  it.each([
    ['also changes code', ['README.md', 'app/app.vue']],
    ['changes the text of a legal page', ['app/legal/privacy.en.md']],
    ['changes a text inside a layer', ['layers/base/app/legal/about.md']],
    ['has no files in the report', []]
  ])('is not skipped for a ticket that %s', async (_, files) => {
    const { labels } = await launchWithScope({}, changing(files));

    expect(labels).toContain('verify #75');
  });

  it('is skipped for a ticket whose only criteria are checks by hand', async () => {
    const { result, labels } = await launchWithScope({
      tickets: [
        ticket(75, { criteria: [], manualChecks: ['Launch it on #61'] })
      ]
    });

    expect(labels).not.toContain('verify #75');
    expect(result.status).toBe('ready');
  });
});

describe('stopping inside a ticket', () => {
  it.each([
    {
      need: 'a blocking question',
      implement: implemented({ questions: [question] }),
      expected: { kind: 'blocking-question', ...question },
      next: '/spec-to-pr {"spec":74,"answers":"Retry delay: ..."}'
    },
    {
      need: 'a dependency nobody named',
      implement: implemented({
        unnamedDependencies: [{ package: 'zod', reason: 'parses the form' }]
      }),
      expected: {
        kind: 'unnamed-dependency',
        message: expect.stringMatching(/#76.*zod.*parses the form/)
      },
      next: '/spec-to-pr 74'
    },
    {
      need: 'a seam the spec does not agree on',
      implement: implemented({ neededSeams: ['the storage adapter'] }),
      expected: {
        kind: 'needed-seam',
        message: expect.stringMatching(/#76.*the storage adapter/)
      },
      next: '/spec-to-pr 74'
    }
  ])(
    'stops at once for $need, without checks or later tickets',
    async ({ implement, expected, next }) => {
      const { result, labels } = await launchWithScope(
        { tickets: [ticket(75), ticket(76), ticket(77)] },
        { 'implement #76': [implement] }
      );

      expect(labels).toEqual([
        'read scope',
        'install dependencies',
        'implement #75',
        'check #75',
        'verify #75',
        'implement #76',
        'read leftovers',
        ...PUBLISHING
      ]);
      expect(result).toMatchObject({
        status: 'draft',
        ticket: 76,
        finished: [75],
        reasons: [expected],
        next: expect.stringContaining(next)
      });
    }
  );

  it('reports every need of the ticket in one result', async () => {
    const { result } = await launchWithScope(
      {},
      {
        'implement #75': [
          implemented({
            questions: [question],
            unnamedDependencies: [{ package: 'zod', reason: 'parses' }],
            neededSeams: ['the storage adapter']
          })
        ]
      }
    );

    expect(result.reasons).toHaveLength(3);
  });

  it('stops for a question that appears in a later attempt', async () => {
    const { result } = await launchWithScope(
      {},
      {
        'implement #75': [
          implemented(),
          implemented({ questions: [question] })
        ],
        'check #75': [checked({ uncommittedChanges: ['app/app.vue'] })]
      }
    );

    expect(result).toMatchObject({
      status: 'stopped',
      reasons: [{ kind: 'blocking-question' }]
    });
  });

  it('names the uncommitted changes it leaves in place', async () => {
    const { result } = await launchWithScope(
      {},
      {
        'implement #75': [implemented({ questions: [question] })],
        'read leftovers': [{ uncommittedChanges: ['app/app.vue'] }]
      }
    );

    expect(result.reasons).toEqual([
      expect.objectContaining({ kind: 'blocking-question' }),
      {
        kind: 'uncommitted-changes',
        message: expect.stringContaining('app/app.vue')
      }
    ]);
  });

  it('says so when the uncommitted changes could not be read', async () => {
    const { result } = await launchWithScope(
      {},
      {
        'implement #75': [implemented({ questions: [question] })],
        'read leftovers': [null, null]
      }
    );

    expect(result.reasons).toContainEqual({
      kind: 'unread',
      message: expect.stringContaining('read leftovers')
    });
  });
});

describe('assumptions made while implementing', () => {
  it('reach the later tickets and the result', async () => {
    const { result, asked } = await launchWithScope(
      {
        assumptions: ['The label reads "Colour scheme".'],
        tickets: [ticket(75), ticket(76)]
      },
      {
        'implement #75': [
          implemented({ assumptions: ['The retry waits 10 seconds.'] })
        ]
      }
    );

    expect(promptsOf(asked, 'implement #75')[0]).toContain('Colour scheme');
    expect(promptsOf(asked, 'implement #76')[0]).toContain(
      'The retry waits 10 seconds.'
    );
    expect(result.assumptions).toEqual([
      'The label reads "Colour scheme".',
      'The retry waits 10 seconds.'
    ]);
  });
});

describe('final pass over the branch', () => {
  const failing = (evidence: string) =>
    verified([], {
      results: [result('#75.1', 'failed', evidence), result('#76.1')]
    });
  const passing = () => verified(['#75.1', '#76.1']);
  const bothTickets = { tickets: [ticket(75), ticket(76)] };
  const fromFinalPass = (labels: string[]) =>
    labels.slice(labels.indexOf('check branch'));

  it('tries the criteria of every ticket once the last one is finished', async () => {
    const { result, asked, labels } = await launchWithScope({
      tickets: [ticket(75, { open: false }), ticket(76), ticket(77)]
    });

    expect(fromFinalPass(labels)).toEqual([
      ...FINAL_PASS,
      ...REVIEW,
      ...APPROVED
    ]);
    const [prompt] = promptsOf(asked, 'verify branch');
    for (const criterion of ['#75.1', '#76.1', '#77.1'])
      expect(prompt).toContain(criterion);
    expect(result).toMatchObject({ status: 'ready', reasons: [] });
  });

  it('leaves out the tickets that only change documentation', async () => {
    const { asked } = await launchWithScope(bothTickets, {
      'check branch': [
        checked({
          branchCommits: [commitFor(75, ['README.md']), commitFor(76)]
        })
      ],
      'verify branch': [verified(['#76.1'])]
    });

    const [prompt] = promptsOf(asked, 'verify branch');
    expect(prompt).toContain('#76.1');
    expect(prompt).not.toContain('#75.1');
  });

  it('fixes a failure, then runs the checks and the full verification again', async () => {
    const { result, asked, labels } = await launchWithScope(bothTickets, {
      'check branch': [checked(), checked()],
      'verify branch': [failing('Saw a 500'), passing()],
      'fix branch': [
        implemented({ assumptions: ['The retry waits 10 seconds.'] })
      ]
    });

    expect(fromFinalPass(labels)).toEqual([
      ...FINAL_PASS,
      'fix branch',
      ...FINAL_PASS,
      ...REVIEW,
      ...APPROVED
    ]);
    expect(promptsOf(asked, 'fix branch')[0]).toContain('Saw a 500');
    expect(promptsOf(asked, 'verify branch')[1]).toContain('#76.1');
    expect(result).toMatchObject({
      status: 'ready',
      reasons: [],
      assumptions: ['The retry waits 10 seconds.']
    });
  });

  it('has a commit that names neither the spec nor a ticket fixed', async () => {
    const { result, asked } = await launchWithScope(bothTickets, {
      'check branch': [
        checked({
          branchCommits: [commitFor(75), commitFor(76), strayCommit]
        }),
        checked()
      ],
      'fix branch': [implemented()]
    });

    expect(promptsOf(asked, 'fix branch')[0]).toContain('bbbbbbb');
    expect(result.status).toBe('ready');
  });

  it('gives each fix the failures of the latest pass, up to the third', async () => {
    const { result, asked } = await launchWithScope(bothTickets, {
      'check branch': [
        checked({ commands: [] }),
        checked(),
        checked(),
        checked()
      ],
      'verify branch': [failing('second'), failing('third'), passing()],
      'fix branch': [implemented(), implemented(), implemented()]
    });

    const fixes = promptsOf(asked, 'fix branch');
    expect(fixes[0]).toContain('typecheck did not run');
    expect(fixes[1]).toContain('second');
    expect(fixes[2]).toContain('third');
    expect(fixes[2]).not.toContain('second');
    expect(result.reasons).toEqual([]);
  });

  it('says what still fails after the third fix', async () => {
    const { result, asked, labels } = await launchWithScope(bothTickets, {
      'check branch': [checked(), checked(), checked(), checked()],
      'verify branch': [
        failing('first'),
        failing('second'),
        failing('third'),
        failing('Still a 500')
      ],
      'fix branch': [implemented(), implemented(), implemented()]
    });

    expect(labels.filter((label) => label === 'fix branch')).toHaveLength(3);
    expect(labels.slice(-4)).toEqual(PUBLISHING);
    expect(promptsOf(asked, 'publish comment')[0]).toContain('Still a 500');
    expect(result).toMatchObject({
      status: 'draft',
      finished: [75, 76],
      reasons: [
        {
          kind: 'branch-failed',
          failures: [expect.stringContaining('Still a 500')]
        }
      ],
      next: expect.stringContaining('/spec-to-pr 74')
    });
  });

  it('counts a fixing agent that returns nothing twice as a fix that failed', async () => {
    const { result, asked, labels } = await launchWithScope(bothTickets, {
      'check branch': [checked(), checked()],
      'verify branch': [failing('Saw a 500'), passing()],
      'fix branch': [null, null, implemented()]
    });

    expect(fromFinalPass(labels)).toEqual([
      ...FINAL_PASS,
      'fix branch',
      'fix branch',
      'fix branch',
      ...FINAL_PASS,
      ...REVIEW,
      ...APPROVED
    ]);
    expect(promptsOf(asked, 'fix branch')[2]).toContain('Saw a 500');
    expect(result.reasons).toEqual([]);
  });

  it('stops for a question that appears in a fix, with the leftovers', async () => {
    const { result, labels } = await launchWithScope(bothTickets, {
      'verify branch': [failing('Saw a 500')],
      'fix branch': [implemented({ questions: [question] })],
      'read leftovers': [{ uncommittedChanges: ['app/app.vue'] }]
    });

    expect(fromFinalPass(labels)).toEqual([
      ...FINAL_PASS,
      'fix branch',
      'read leftovers',
      ...PUBLISHING
    ]);
    expect(result).toMatchObject({
      status: 'draft',
      reasons: [{ kind: 'blocking-question' }, { kind: 'uncommitted-changes' }]
    });
  });

  it('does not run when the run stopped at a ticket', async () => {
    const { labels } = await launchWithScope(bothTickets, {
      'implement #76': [implemented({ neededSeams: ['the storage adapter'] })]
    });

    expect(labels).not.toContain('check branch');
  });
});

describe('review of the whole branch', () => {
  const fromReview = (labels: string[]) =>
    labels.slice(labels.indexOf('review Standards'));
  const passes = (count: number) => ({
    'check branch': times(count, checked()),
    'verify branch': times(count, verified(['#75.1'])),
    'review Bugs': times(count, reviewedForBugs())
  });

  it('starts the three reviewers once the branch passed, and publishes an approval without findings', async () => {
    const { result, labels } = await launchWithScope();

    expect(labels.slice(-12)).toEqual([...FINAL_PASS, ...REVIEW, ...APPROVED]);
    expect(result).toMatchObject({
      status: 'ready',
      scores: { standards: 10, spec: 10, bugs: 10 },
      reasons: [],
      next: expect.stringContaining('approved')
    });
  });

  it('does not run when the run stopped at a ticket', async () => {
    const { result, labels } = await launchWithScope(
      { tickets: [ticket(75), ticket(76)] },
      {
        'implement #76': [implemented({ neededSeams: ['the storage adapter'] })]
      }
    );

    expect(labels).not.toContain('review Standards');
    expect(labels).not.toContain('review Spec');
    expect(labels).not.toContain('review Bugs');
    expect(result).not.toHaveProperty('scores');
  });

  it('asks a reviewer that returned nothing again', async () => {
    const { result, labels } = await launchWithScope(
      {},
      { 'review Spec': [null, reviewed()] }
    );

    expect(labels.filter((label) => label === 'review Spec')).toHaveLength(2);
    expect(result).toMatchObject({ scores: { spec: 10 }, reasons: [] });
  });

  it.each([
    ['returns nothing twice', [null, null], 'review Spec'],
    [
      'could not read the branch',
      [reviewed({ problem: 'bad revision origin/main' })],
      'bad revision origin/main'
    ]
  ])('never approves when a reviewer %s', async (_, review, expected) => {
    const { result, labels } = await launchWithScope(
      {},
      { 'review Standards': [found(0, 1)], 'review Spec': review }
    );

    expect(labels).not.toContain('fix findings');
    expect(result).toMatchObject({
      status: 'draft',
      scores: { standards: 9, spec: null },
      reasons: [
        {
          kind: 'review-missing',
          message: expect.stringContaining(expected)
        }
      ]
    });
  });

  it.each([
    { blockers: 0, improvements: 0, score: 10 },
    { blockers: 0, improvements: 1, score: 9 },
    { blockers: 0, improvements: 2, score: 9 },
    { blockers: 0, improvements: 3, score: 8 },
    { blockers: 0, improvements: 7, score: 8 },
    { blockers: 1, improvements: 0, score: 5 },
    { blockers: 1, improvements: 4, score: 5 },
    { blockers: 2, improvements: 0, score: 3 },
    { blockers: 2, improvements: 1, score: 3 },
    { blockers: 3, improvements: 0, score: 1 },
    { blockers: 5, improvements: 2, score: 1 }
  ])(
    'scores $blockers blockers and $improvements improvements with $score',
    async ({ blockers, improvements, score }) => {
      const review = found(blockers, improvements);
      const { result } = await launchWithScope(
        {},
        { 'review Standards': [review], 'review Spec': [null, null] }
      );

      expect(result.scores).toEqual({ standards: score, spec: null, bugs: 10 });
    }
  );

  const ROUND = [...FINAL_PASS, ...REVIEW];

  it.each([
    ['blockers', finding('blocker', 'It lacks the retry')],
    [
      'improvements of an approved round',
      finding('improvement', 'It lacks the retry')
    ]
  ])('has %s fixed, then runs in full again', async (_, item) => {
    const { result, asked, labels } = await launchWithScope(
      {},
      {
        ...passes(2),
        'review Standards': [reviewed(), reviewed()],
        'review Spec': [
          reviewed({ findings: [item] }),
          reviewed({ judgements: [judged('Spec-1', 'fixed')] })
        ],
        'fix findings': [fixing(responded('Spec-1'))]
      }
    );

    expect(fromReview(labels)).toEqual([
      ...REVIEW,
      'fix findings',
      ...ROUND,
      ...APPROVED
    ]);
    expect(promptsOf(asked, 'fix findings')[0]).toMatch(
      /Spec-1.*It lacks the retry/
    );
    expect(result).toMatchObject({
      scores: { standards: 10, spec: 10 },
      reasons: []
    });
  });

  it.each([
    {
      approval: 'approves in the third round with improvements left',
      last: { findings: [finding('improvement', 'A long name')] },
      ending: APPROVED,
      expected: {
        status: 'ready',
        scores: { standards: 9, spec: 10 },
        reasons: [],
        next: expect.stringContaining('improvements')
      }
    },
    {
      approval: 'approves in the third round without findings',
      last: {},
      ending: APPROVED,
      expected: {
        status: 'ready',
        scores: { standards: 10, spec: 10 },
        reasons: []
      }
    },
    {
      approval: 'approves nothing after three rounds with a blocker',
      last: { findings: [finding('blocker', 'A stray comment')] },
      ending: PUBLISHING,
      expected: {
        status: 'draft',
        scores: { standards: 5, spec: 10 },
        reasons: [
          {
            kind: 'not-approved',
            message: expect.stringMatching(/Standards 5.*A stray comment/)
          }
        ],
        next: expect.stringContaining('/spec-to-pr 74')
      }
    }
  ])('$approval', async ({ last, ending, expected }) => {
    const { result, labels } = await launchWithScope(
      {},
      {
        ...passes(3),
        'review Standards': [
          found(1, 0),
          reviewed({
            judgements: [judged('Standards-1', 'fixed')],
            findings: [finding('blocker')]
          }),
          reviewed({ judgements: [judged('Standards-2', 'fixed')], ...last })
        ],
        'review Spec': times(3, reviewed()),
        'fix findings': [
          fixing(responded('Standards-1')),
          fixing(responded('Standards-2'))
        ]
      }
    );

    expect(
      fromReview(labels).filter((label) => label !== 'read leftovers')
    ).toEqual([
      ...REVIEW,
      'fix findings',
      ...ROUND,
      'fix findings',
      ...ROUND,
      ...ending
    ]);
    expect(result).toMatchObject(expected);
  });

  const evidence = 'ADR-0006 allows why: comments';

  it('gives the evidence of a rejected finding to its reviewer, who can accept it', async () => {
    const { result, asked, labels } = await launchWithScope(
      {},
      {
        ...passes(2),
        'review Standards': [
          found(1, 0),
          reviewed({ judgements: [judged('Standards-1', 'rejected')] })
        ],
        'review Spec': [reviewed(), reviewed()],
        'fix findings': [fixing(responded('Standards-1', 'rejected', evidence))]
      }
    );

    expect(promptsOf(asked, 'review Standards')[1]).toMatch(
      new RegExp(`Standards-1[^]*rejected.*${evidence}`)
    );
    expect(promptsOf(asked, 'review Spec')[1]).not.toContain('Standards-1');
    expect(fromReview(labels)).toEqual([
      ...REVIEW,
      'fix findings',
      ...ROUND,
      ...APPROVED
    ]);
    expect(result).toMatchObject({ scores: { standards: 10 }, reasons: [] });
  });

  it('returns a rejection that the reviewer refuses to the next fix, with the reason', async () => {
    const { result, asked } = await launchWithScope(
      {},
      {
        ...passes(3),
        'review Standards': [
          found(1, 0),
          reviewed({
            judgements: [judged('Standards-1', 'open', 'It says what, not why')]
          }),
          reviewed({ judgements: [judged('Standards-1', 'fixed')] })
        ],
        'review Spec': times(3, reviewed()),
        'fix findings': [
          fixing(responded('Standards-1', 'rejected', evidence)),
          fixing(responded('Standards-1'))
        ]
      }
    );

    expect(promptsOf(asked, 'fix findings')[1]).toMatch(
      new RegExp(`Standards-1[^]*${evidence}[^]*It says what, not why`)
    );
    expect(result).toMatchObject({ scores: { standards: 10 }, reasons: [] });
  });

  it.each([
    ['the fix does not answer', [fixing(), fixing()]],
    [
      'the fix rejects without evidence',
      times(2, fixing(responded('Spec-1', 'rejected', ' ')))
    ],
    [
      'the fix answers under an unknown identifier',
      times(2, fixing(responded('Spec-9')))
    ],
    ['the fix calls fixed', times(2, fixing(responded('Spec-1')))]
  ])(
    'keeps a finding open that no reviewer settles and %s',
    async (_, fixes) => {
      const { result, asked } = await launchWithScope(
        {},
        {
          ...passes(3),
          'review Standards': times(3, reviewed()),
          'review Spec': [found(1, 0), reviewed(), reviewed()],
          'fix findings': fixes
        }
      );

      expect(promptsOf(asked, 'review Spec')[2]).toContain('Spec-1');
      expect(result).toMatchObject({
        scores: { standards: 10, spec: 5 },
        reasons: [
          {
            kind: 'not-approved',
            message: expect.stringContaining('Spec-1')
          }
        ]
      });
    }
  );

  it('drops a rejection without evidence before the next reviewers', async () => {
    const { asked } = await launchWithScope(
      {},
      {
        ...passes(2),
        'review Standards': [found(2, 0), null, null],
        'review Spec': [reviewed(), reviewed()],
        'fix findings': [
          fixing(
            responded('Standards-1', 'rejected', ' '),
            responded('Standards-2', 'rejected', evidence)
          )
        ]
      }
    );

    const prompt = promptsOf(asked, 'review Standards')[1]!;
    expect(prompt.match(/fix: rejected/g)).toHaveLength(1);
    expect(prompt).toContain(evidence);
  });

  it('ends without approval when a reviewer is missing in a later round', async () => {
    const { result } = await launchWithScope(
      {},
      {
        ...passes(2),
        'review Standards': [found(0, 1), null, null],
        'review Spec': [reviewed(), reviewed()],
        'fix findings': [fixing(responded('Standards-1'))]
      }
    );

    expect(result).toMatchObject({
      scores: { standards: null, spec: 10 },
      reasons: [{ kind: 'review-missing' }]
    });
  });

  const failing = (evidence: string) =>
    verified([], { results: [result('#75.1', 'failed', evidence)] });

  it('gives the failures of a fix to the next attempt, and reviews once it passes', async () => {
    const { result, asked, labels } = await launchWithScope(
      {},
      {
        'check branch': times(3, checked()),
        'verify branch': [
          verified(['#75.1']),
          failing('Saw a 500'),
          verified(['#75.1'])
        ],
        'review Standards': [
          found(1, 0),
          reviewed({ judgements: [judged('Standards-1', 'fixed')] })
        ],
        'review Spec': [reviewed(), reviewed()],
        'review Bugs': times(2, reviewedForBugs()),
        'fix findings': [fixing(responded('Standards-1')), fixing()]
      }
    );

    expect(fromReview(labels)).toEqual([
      ...REVIEW,
      'fix findings',
      ...FINAL_PASS,
      'fix findings',
      ...ROUND,
      ...APPROVED
    ]);
    expect(promptsOf(asked, 'fix findings')[1]).toMatch(
      /Standards-1[^]*Saw a 500/
    );
    expect(result.reasons).toEqual([]);
  });

  it.each([
    {
      cause: 'fails the verification',
      fixes: times(3, fixing(responded('Standards-1'))),
      expected: 'Saw a 500'
    },
    {
      cause: 'returns nothing',
      fixes: times(6, null),
      expected: 'fix findings'
    }
  ])(
    'ends after the third attempt when each one $cause, also after an approved round',
    async ({ fixes, expected }) => {
      const { result, labels } = await launchWithScope(
        {},
        {
          'check branch': times(4, checked()),
          'verify branch': [
            verified(['#75.1']),
            ...times(3, failing('Saw a 500'))
          ],
          'review Standards': [found(0, 1)],
          'fix findings': fixes
        }
      );

      expect(labels.filter((label) => label === 'fix findings')).toHaveLength(
        fixes.length
      );
      expect(labels.filter((label) => label === 'review Spec')).toHaveLength(1);
      expect(result).toMatchObject({
        status: 'draft',
        scores: { standards: 9, spec: 10 },
        reasons: [
          {
            kind: 'review-fix-failed',
            failures: [expect.stringContaining(expected)]
          }
        ]
      });
    }
  );

  describe('for bugs', () => {
    it.each(['blocker', 'improvement'])(
      'has a bug that is a %s fixed, and asks its reviewer to judge the fix',
      async (severity) => {
        const { result, asked, labels } = await launchWithScope(
          {},
          {
            ...passes(2),
            'review Standards': times(2, reviewed()),
            'review Spec': times(2, reviewed()),
            'review Bugs': [
              reviewedForBugs({ findings: [bug(severity)] }),
              reviewedForBugs({ judgements: [judged('Bugs-1', 'fixed')] })
            ],
            'fix findings': [fixing(responded('Bugs-1', 'fixed', 'Queued it'))]
          }
        );

        expect(fromReview(labels)).toEqual([
          ...REVIEW,
          'fix findings',
          ...ROUND,
          ...APPROVED
        ]);
        expect(promptsOf(asked, 'fix findings')[0]).toMatch(
          /Bugs-1.*The first Capture is lost.*Press Generate twice.*reproduced/
        );
        expect(promptsOf(asked, 'review Bugs')[1]).toMatch(
          /Bugs-1[^]*Queued it/
        );
        expect(result).toMatchObject({ scores: { bugs: 10 }, reasons: [] });
      }
    );

    it('accepts a rejection of a bug with evidence', async () => {
      const { result, asked } = await launchWithScope(
        {},
        {
          ...passes(2),
          'review Standards': times(2, reviewed()),
          'review Spec': times(2, reviewed()),
          'review Bugs': [
            reviewedForBugs({ findings: [bug('blocker')] }),
            reviewedForBugs({ judgements: [judged('Bugs-1', 'rejected')] })
          ],
          'fix findings': [
            fixing(responded('Bugs-1', 'rejected', 'The button is disabled'))
          ]
        }
      );

      expect(promptsOf(asked, 'review Bugs')[1]).toContain(
        'The button is disabled'
      );
      expect(result).toMatchObject({ scores: { bugs: 10 }, reasons: [] });
    });

    it('approves nothing after three rounds with a bug that blocks', async () => {
      const { result } = await launchWithScope(
        {},
        {
          ...passes(3),
          'review Standards': times(3, reviewed()),
          'review Spec': times(3, reviewed()),
          'review Bugs': [
            reviewedForBugs({ findings: [bug('blocker')] }),
            ...times(2, reviewedForBugs())
          ],
          'fix findings': times(2, fixing(responded('Bugs-1')))
        }
      );

      expect(result).toMatchObject({
        status: 'draft',
        scores: { standards: 10, spec: 10, bugs: 5 },
        reasons: [
          {
            kind: 'not-approved',
            message: expect.stringMatching(/Bugs 5.*The first Capture is lost/)
          }
        ]
      });
    });

    it.each([
      ['returns nothing twice', [null, null], 'review Bugs'],
      [
        'could not read the branch',
        [reviewedForBugs({ problem: 'bad revision origin/main' })],
        'bad revision origin/main'
      ]
    ])('never approves when its reviewer %s', async (_, review, expected) => {
      const { result, labels } = await launchWithScope(
        {},
        { 'review Bugs': review }
      );

      expect(labels).not.toContain('mark ready');
      expect(result).toMatchObject({
        status: 'draft',
        scores: { standards: 10, spec: 10, bugs: null },
        reasons: [
          {
            kind: 'review-missing',
            message: expect.stringContaining(expected)
          }
        ]
      });
    });

    it('runs code only in a temporary worktree of its own, outside the repository', async () => {
      const { asked } = await launchWithScope();

      expect(promptsOf(asked, 'review Bugs')[0]).toMatch(
        /temporary worktree.*outside the repository/
      );
    });
  });

  it('stops for a question that appears while fixing a finding', async () => {
    const { result, labels } = await launchWithScope(
      {},
      {
        'review Spec': [found(1, 0)],
        'fix findings': [implemented({ responses: [], questions: [question] })]
      }
    );

    expect(fromReview(labels)).toEqual([
      ...REVIEW,
      'fix findings',
      'read leftovers',
      ...PUBLISHING
    ]);
    expect(result).toMatchObject({
      status: 'draft',
      reasons: [{ kind: 'blocking-question' }]
    });
  });
});

describe('review in the report', () => {
  const twoPasses = {
    'check branch': [checked(), checked()],
    'verify branch': [verified(['#75.1']), verified(['#75.1'])],
    'review Bugs': times(2, reviewedForBugs())
  };

  it('holds the scores of each round and every finding with its outcome', async () => {
    const { asked } = await launchWithScope(
      {},
      {
        ...twoPasses,
        'review Standards': [
          reviewed({
            findings: [
              finding('blocker', 'A stray comment'),
              finding('improvement', 'A long name')
            ]
          }),
          null,
          null
        ],
        'review Spec': [
          reviewed({
            findings: [
              finding('blocker', 'It lacks the retry'),
              finding('blocker', 'An extra button')
            ]
          }),
          reviewed({
            judgements: [
              judged('Spec-1', 'fixed', 'It retries now'),
              judged('Spec-2', 'rejected', 'The person asked for it')
            ]
          })
        ],
        'fix findings': [
          fixing(
            responded('Spec-1', 'fixed', 'Added it'),
            responded('Spec-2', 'rejected', 'A comment on #74 asks for it')
          )
        ]
      }
    );

    const comment = commentOf(asked);
    expect(comment).toMatch(
      new RegExp(`Round 1.*${HEAD_COMMIT}.*Standards 5, Spec 3`)
    );
    expect(comment).toMatch(/Round 2.*Standards missing, Spec 10/);
    expect(comment).toMatch(
      /still open[^]*Standards-1.*A stray comment[^]*Standards-2.*A long name[^]*settled[^]*Spec-1.*fixed.*It lacks the retry[^]*Spec-2.*rejected.*An extra button[^]*A comment on #74 asks for it/
    );
  });

  describe('for bugs that were already on main', () => {
    const oldBug = (problem: string) => ({
      location: 'app/app.vue:9',
      trigger: 'Drop a folder',
      problem,
      proof: 'deduced'
    });

    it('lists them in their own section, without a score or a fix', async () => {
      const { result, asked, labels } = await launchWithScope(
        {},
        {
          'review Bugs': [
            reviewedForBugs({ bugsOnMain: [oldBug('Nothing happens')] })
          ]
        }
      );

      expect(labels).not.toContain('fix findings');
      expect(result).toMatchObject({ status: 'ready', scores: { bugs: 10 } });
      expect(commentOf(asked)).toMatch(
        /### Findings still open\n\nNone\.[^]*### Bugs that were already on main\n\n- app\/app\.vue:9.*Nothing happens.*Drop a folder.*deduced/
      );
    });

    it('keeps them through later rounds, out of the fix, and tells the next reviewer', async () => {
      const { asked } = await launchWithScope(
        {},
        {
          ...twoPasses,
          'review Standards': times(2, reviewed()),
          'review Spec': times(2, reviewed()),
          'review Bugs': [
            reviewedForBugs({
              findings: [bug('blocker')],
              bugsOnMain: [oldBug('Nothing happens')]
            }),
            reviewedForBugs({
              judgements: [judged('Bugs-1', 'fixed')],
              bugsOnMain: [oldBug('The page freezes')]
            })
          ],
          'fix findings': [fixing(responded('Bugs-1'))]
        }
      );

      expect(promptsOf(asked, 'fix findings')[0]).not.toContain(
        'Nothing happens'
      );
      expect(promptsOf(asked, 'review Bugs')[1]).toContain('Nothing happens');
      expect(promptsOf(asked, 'review Spec')[1]).not.toContain(
        'Nothing happens'
      );
      expect(commentOf(asked)).toMatch(
        /already on main\n\n.*Nothing happens.*\n.*The page freezes/
      );
    });

    it('claims nothing about them when no reviewer looked for bugs', async () => {
      const { asked } = await launchWithScope(
        {},
        { 'review Bugs': [null, null] }
      );

      expect(commentOf(asked)).not.toContain('already on main');
    });
  });

  it('says that a fix which ended the review was not reviewed', async () => {
    const { asked } = await launchWithScope(
      {},
      {
        'review Spec': [found(0, 1)],
        'fix findings': [
          implemented({ responses: [], neededSeams: ['the storage adapter'] })
        ]
      }
    );

    expect(commentOf(asked)).toMatch(/after round 1 was not reviewed/);
  });

  it('says that no review ran when the run stopped at a ticket', async () => {
    const { asked } = await launchWithScope(
      { tickets: [ticket(75), ticket(76)] },
      {
        'implement #76': [implemented({ neededSeams: ['the storage adapter'] })]
      }
    );

    expect(commentOf(asked)).toMatch(/### Review\n\nDid not run/);
  });
});

describe('verification in the report', () => {
  const unverified = (criterion: string, evidence: string) =>
    result(criterion, 'not-verified', evidence);

  it('holds the results of the final pass with their commit', async () => {
    const { result: run, asked } = await launchWithScope(
      {},
      {
        'verify #75': [
          verified([], { results: [result('#75.1', 'passed', 'Early look')] })
        ],
        'verify branch': [
          verified([], { results: [result('#75.1', 'passed', 'Opened it')] })
        ]
      }
    );

    const comment = commentOf(asked);
    expect(comment).toContain(HEAD_COMMIT);
    expect(comment).toMatch(/#75\.1.*passed.*Criterion of 75.*Opened it/);
    expect(comment).not.toContain('Early look');
    expect(run.notVerified).toEqual([]);
  });

  it('lists what could not be tried, without failing the attempt or the branch', async () => {
    const verification = verified([], {
      results: [unverified('#75.1', 'It needs a real account')],
      design: { outcome: 'not-verified', evidence: 'The artifact is private' }
    });
    const {
      result: run,
      asked,
      labels
    } = await launchWithScope(
      {},
      { 'verify #75': [verification], 'verify branch': [verification] }
    );

    expect(labels.filter((label) => label === 'implement #75')).toHaveLength(1);
    expect(labels).not.toContain('fix branch');
    expect(commentOf(asked)).toMatch(
      /Not verified[^]*#75\.1.*It needs a real account[^]*The artifact is private/
    );
    expect(run).toMatchObject({
      status: 'ready',
      reasons: [],
      notVerified: [
        {
          criterion: '#75.1',
          text: 'Criterion of 75',
          reason: 'It needs a real account'
        },
        { reason: 'The artifact is private' }
      ]
    });
  });

  it('lists the criteria of a ticket that only changes documentation', async () => {
    const { result: run } = await launchWithScope(
      {},
      {
        'check #75': [
          checked({ branchCommits: [commitFor(75, ['README.md'])] })
        ],
        'check branch': [
          checked({ branchCommits: [commitFor(75, ['README.md'])] })
        ]
      }
    );

    expect(run.notVerified).toEqual([
      expect.objectContaining({
        criterion: '#75.1',
        reason: expect.stringContaining('documentation')
      })
    ]);
  });

  it('drops the results of an earlier commit when the last fix fails its checks', async () => {
    const failing = verified([], {
      results: [result('#75.1', 'failed', 'Saw a 500')]
    });
    const broken = checked({ commands: [] });
    const { result: run, asked } = await launchWithScope(
      {},
      {
        'check branch': [checked(), broken, broken, broken],
        'verify branch': [failing],
        'fix branch': [implemented(), implemented(), implemented()]
      }
    );

    expect(commentOf(asked)).not.toContain('Saw a 500');
    expect(run.notVerified).toMatchObject([{ criterion: '#75.1' }]);
  });

  it('keeps the results of the finished tickets when the run stops at another', async () => {
    const { result: run, asked } = await launchWithScope(
      { tickets: [ticket(75), ticket(76)] },
      {
        'verify #75': [
          verified([], { results: [result('#75.1', 'passed', 'Opened it')] })
        ],
        'implement #76': [implemented({ neededSeams: ['the storage adapter'] })]
      }
    );

    expect(commentOf(asked)).toMatch(/#75\.1.*Opened it/);
    expect(run.notVerified).toEqual([]);
  });

  it('says that a ticket of an earlier run was not tried when the run stops', async () => {
    const { result: run } = await launchWithScope(
      {
        tickets: [ticket(75), ticket(76)],
        pullRequests: [draft()]
      },
      {
        ...continued,
        'implement #76': [implemented({ neededSeams: ['the storage adapter'] })]
      }
    );

    expect(run.notVerified).toMatchObject([{ criterion: '#75.1' }]);
  });
});

describe('branch', () => {
  it('stays on the current branch', async () => {
    const { result, labels } = await launchWithScope({
      branch: 'feat/my-own-name'
    });

    expect(labels).not.toContain('create branch');
    expect(result.branch).toBe('feat/my-own-name');
  });

  it.each([
    ['main', 'main'],
    ['a detached HEAD', '']
  ])('is created from %s before the first ticket', async (_, branch) => {
    const { result, labels } = await launchWithScope(
      { branch },
      { 'create branch': [switched('feat/export-mockup')] }
    );

    expect(labels.slice(0, 4)).toEqual([
      'read scope',
      'create branch',
      'install dependencies',
      'implement #75'
    ]);
    expect(result).toMatchObject({
      status: 'ready',
      branch: 'feat/export-mockup'
    });
  });

  it.each([
    ['contains spec-', switched('feat/spec-to-pr'), 'spec-'],
    ['is still main', switched('main'), 'main'],
    ['has no type', switched('export-mockup'), 'export-mockup'],
    [
      'could not be created',
      switched('', { problem: 'cannot lock ref' }),
      'cannot lock ref'
    ]
  ])('stops the run when it %s', async (_, creation, expected) => {
    const { result, labels } = await launchWithScope(
      { branch: 'main' },
      { 'create branch': [creation] }
    );

    expect(labels).toEqual(['read scope', 'create branch']);
    expect(result).toMatchObject({
      status: 'stopped',
      message: expect.stringContaining(expected)
    });
  });

  it('stops the run when nobody could create it', async () => {
    const { result, labels } = await launchWithScope(
      { branch: 'main' },
      { 'create branch': [null, null] }
    );

    expect(labels).toEqual(['read scope', 'create branch', 'create branch']);
    expect(result.status).toBe('stopped');
  });
});

describe('dependencies', () => {
  it('are installed as the lockfile says, with the install scripts', async () => {
    const { asked } = await launchWithScope({
      tickets: [ticket(75), ticket(76)]
    });

    const prompts = promptsOf(asked, 'install dependencies');
    expect(prompts).toHaveLength(1);
    expect(prompts[0]).toContain('"pnpm install --frozen-lockfile"');
    expect(prompts[0]).not.toContain('--ignore-scripts');
  });

  it.each([
    {
      failure: 'fails',
      answers: [installed(1, 'ERR_PNPM_OUTDATED_LOCKFILE')],
      expected: /exit code 1[^]*ERR_PNPM_OUTDATED_LOCKFILE/
    },
    {
      failure: 'returns nothing twice',
      answers: [null, null],
      expected: /install dependencies/
    }
  ])(
    'stop the run before any ticket when their install $failure',
    async ({ answers, expected }) => {
      const { result, labels } = await launchWithScope(
        {},
        { 'install dependencies': answers }
      );

      expect(labels).toEqual([
        'read scope',
        ...answers.map(() => 'install dependencies')
      ]);
      expect(result).toMatchObject({
        status: 'stopped',
        finished: [],
        reasons: [
          {
            kind: 'install-failed',
            message: expect.stringMatching(expected)
          }
        ]
      });
    }
  );

  it('are asked for again once when the agent returns nothing', async () => {
    const { result } = await launchWithScope(
      {},
      { 'install dependencies': [null, installed()] }
    );

    expect(result.status).toBe('ready');
  });
});

describe('pull request', () => {
  const linesOf = (prompt: string) => prompt.split('\n');

  it('closes the tickets and the spec when every ticket is finished', async () => {
    const { result, asked, labels } = await launchWithScope({
      tickets: [ticket(75), ticket(76)]
    });

    const [prompt] = promptsOf(asked, 'publish pull request');
    expect(linesOf(prompt!)).toEqual(
      expect.arrayContaining(['Closes #75', 'Closes #76', 'Closes #74'])
    );
    expect(labels.slice(-7)).toEqual(APPROVED);
    expect(result).toMatchObject({
      status: 'ready',
      pullRequest: PULL_REQUEST,
      finished: [75, 76],
      reasons: []
    });
  });

  it('leaves out tickets closed before the run, and still closes the spec', async () => {
    const { asked } = await launchWithScope({
      tickets: [ticket(75, { open: false }), ticket(76)]
    });

    const lines = linesOf(promptsOf(asked, 'publish pull request')[0]!);
    expect(lines).not.toContain('Closes #75');
    expect(lines).toEqual(expect.arrayContaining(['Closes #76', 'Closes #74']));
  });

  it.each([
    {
      results: [result('#75.1'), result('#76.1', 'not-verified')],
      design: { outcome: 'no-screens', evidence: '' },
      tried: '1 passed, 1 not verified'
    },
    {
      results: [
        result('#75.1', 'not-verified'),
        result('#76.1', 'not-verified')
      ],
      design: { outcome: 'not-verified', evidence: '' },
      tried: '3 not verified'
    }
  ])(
    'is given what the verification really did: $tried',
    async ({ results, design, tried }) => {
      const { asked } = await launchWithScope(
        { tickets: [ticket(75), ticket(76)] },
        { 'verify branch': [verified([], { results, design })] }
      );

      const [prompt] = promptsOf(asked, 'publish pull request');
      expect(prompt).toContain(`verification: ${tried}`);
    }
  );

  it('gets one comment with the assumptions and the checks to do by hand', async () => {
    const { asked } = await launchWithScope({
      assumptions: ['The label reads "Colour scheme".'],
      tickets: [ticket(75, { manualChecks: ['Launch it on #61'] })]
    });

    const [comment] = promptsOf(asked, 'publish comment');
    expect(comment).toContain(PULL_REQUEST);
    expect(comment).toContain('The label reads "Colour scheme".');
    expect(comment).toMatch(/#75.*Launch it on #61/);
  });

  it('closes only the finished tickets when the run stopped, and says why', async () => {
    const { result, asked } = await launchWithScope(
      { tickets: [ticket(75), ticket(76), ticket(77)] },
      { 'implement #76': [implemented({ questions: [question] })] }
    );

    const closing = linesOf(
      promptsOf(asked, 'publish pull request')[0]!
    ).filter((line) => line.startsWith('Closes'));
    expect(closing).toEqual(['Closes #75']);
    const [comment] = promptsOf(asked, 'publish comment');
    expect(comment).toContain('How long does the retry wait?');
    expect(comment).toContain('20 seconds');
    expect(result).toMatchObject({
      status: 'draft',
      pullRequest: PULL_REQUEST,
      ticket: 76
    });
  });

  it('puts the failures of a ticket that failed three times in the comment', async () => {
    const failing = failingLint('app.vue:3 no-undef');
    const { asked } = await launchWithScope(
      { tickets: [ticket(75), ticket(76)] },
      {
        'implement #76': [implemented(), implemented(), implemented()],
        'check #76': [failing, failing, failing]
      }
    );

    expect(promptsOf(asked, 'publish comment')[0]).toMatch(
      /#76[^]*app\.vue:3 no-undef/
    );
  });

  it('is not opened when no ticket is finished', async () => {
    const { result, labels } = await launchWithScope(
      { tickets: [ticket(75), ticket(76)] },
      { 'implement #75': [implemented({ questions: [question] })] }
    );

    expect(labels).toEqual([
      'read scope',
      'install dependencies',
      'implement #75',
      'read leftovers'
    ]);
    expect(result).toMatchObject({
      status: 'stopped',
      reasons: [{ kind: 'blocking-question' }]
    });
    expect(result).not.toHaveProperty('pullRequest');
  });
});

describe('a pull request that could not be published', () => {
  const beforePush = [
    'read scope',
    'install dependencies',
    'implement #75',
    'check #75',
    'verify #75',
    ...FINAL_PASS,
    ...REVIEW,
    'search secrets'
  ];
  const find = { file: 'app/app.vue', line: 3, commit: 'c0ffee7' };

  it.each([
    {
      cause: 'the search finds a secret',
      search: [searched({ finds: [find] })],
      expected: {
        kind: 'secret-found',
        message: expect.stringMatching(/app\/app\.vue:3.*c0ffee7/)
      }
    },
    {
      cause: 'the search fails',
      search: [searched({ commit: '', problem: 'bad revision' })],
      expected: {
        kind: 'secret-search-failed',
        message: expect.stringContaining('bad revision')
      }
    },
    {
      cause: 'the search names no commit',
      search: [searched({ commit: '' })],
      expected: { kind: 'secret-search-failed' }
    },
    {
      cause: 'the search returns nothing twice',
      search: [null, null],
      expected: { kind: 'secret-search-failed' }
    }
  ])('pushes nothing when $cause', async ({ search, expected }) => {
    const { result, labels } = await launchWithScope(
      {},
      { 'search secrets': search }
    );

    expect([...new Set(labels)]).toEqual(beforePush);
    expect(result).toMatchObject({
      status: 'stopped',
      finished: [75],
      reasons: [expected]
    });
    expect(result).not.toHaveProperty('pullRequest');
  });

  const moved = { commit: PUSHED_COMMIT };

  it.each([
    ['the checks', { 'check branch': [checked(moved)] }],
    ['the verification', { 'verify branch': [verified(['#75.1'], moved)] }],
    ['the Standards review', { 'review Standards': [reviewed(moved)] }],
    ['the Spec review', { 'review Spec': [reviewed(moved)] }],
    ['the Bugs review', { 'review Bugs': [reviewedForBugs(moved)] }]
  ])(
    'pushes nothing when %s of an approved branch saw another commit',
    async (name, answers) => {
      const { result, labels } = await launchWithScope({}, answers);

      expect([...new Set(labels)]).toEqual(beforePush);
      expect(result).toMatchObject({
        status: 'stopped',
        reasons: [
          {
            kind: 'commit-changed',
            message: expect.stringMatching(
              new RegExp(`${HEAD_COMMIT}.*${name}.*${PUSHED_COMMIT}`)
            )
          }
        ]
      });
    }
  );

  it('pushes nothing when the verification does not name its commit', async () => {
    const { result } = await launchWithScope(
      {},
      { 'verify branch': [verified(['#75.1'], { commit: '' })] }
    );

    expect(result).toMatchObject({
      status: 'stopped',
      reasons: [{ kind: 'commit-changed' }]
    });
  });

  it('still pushes what is finished when the run stopped on another commit', async () => {
    const { result } = await launchWithScope(
      { tickets: [ticket(75), ticket(76)] },
      {
        'check #75': [checked(moved)],
        'implement #76': [implemented({ neededSeams: ['the storage adapter'] })]
      }
    );

    expect(result).toMatchObject({
      status: 'draft',
      reasons: [{ kind: 'needed-seam' }]
    });
  });

  const stopAt76 = (answers: Record<string, Answer[]>) =>
    launchWithScope(
      { tickets: [ticket(75), ticket(76)] },
      {
        'check #75': [checked({ commit: PUSHED_COMMIT })],
        'implement #76': [
          implemented({ neededSeams: ['the storage adapter'] })
        ],
        'search secrets': [
          searched({ branchCommits: [commitFor(75), strayCommit] })
        ],
        ...answers
      }
    );

  it('pushes only up to the last commit that passed when a later one would block the next launch', async () => {
    const { result, asked } = await stopAt76({});

    const [push] = promptsOf(asked, 'push branch');
    expect(push).toContain(`${PUSHED_COMMIT}:refs/heads/feat/sort-tickets`);
    expect(promptsOf(asked, 'publish comment')[0]).toMatch(
      new RegExp(`is on commit ${PUSHED_COMMIT}[^]*bbbbbbb`)
    );
    expect(result).toMatchObject({
      status: 'draft',
      finished: [75],
      reasons: [
        { kind: 'needed-seam' },
        {
          kind: 'unrelated-commits',
          message: expect.stringContaining('bbbbbbb')
        }
      ]
    });
  });

  it('still searches every commit for secrets then', async () => {
    const { labels } = await stopAt76({
      'search secrets': [
        searched({ branchCommits: [strayCommit], finds: [find] })
      ]
    });

    expect(labels).not.toContain('push branch');
  });

  it('pushes the commit that was searched', async () => {
    const { asked } = await launchWithScope();

    expect(promptsOf(asked, 'push branch')[0]).toContain(
      `${HEAD_COMMIT}:refs/heads/feat/sort-tickets`
    );
  });

  it.each([
    ['is refused', [{ pushed: false, problem: 'non-fast-forward' }]],
    ['returns nothing twice', [null, null]]
  ])('opens no pull request when the push %s', async (_, push) => {
    const { result, labels } = await launchWithScope(
      {},
      { 'push branch': push }
    );

    expect(labels).not.toContain('publish pull request');
    expect(result).toMatchObject({
      status: 'stopped',
      finished: [75],
      reasons: [{ kind: 'push-refused' }]
    });
  });

  it.each([
    [
      'GitHub refuses it',
      [{ skillLoaded: true, url: '', problem: 'HTTP 403' }]
    ],
    [
      'the skill cannot be loaded twice',
      [
        { skillLoaded: false, url: '', problem: '' },
        { skillLoaded: false, url: '', problem: '' }
      ]
    ]
  ])('writes no comment when %s', async (_, publication) => {
    const { result, labels } = await launchWithScope(
      {},
      { 'publish pull request': publication }
    );

    expect(labels).not.toContain('publish comment');
    expect(result).toMatchObject({
      status: 'stopped',
      reasons: [{ kind: 'pull-request-failed' }]
    });
  });

  it.each([
    ['is refused', [{ published: false, problem: 'HTTP 403' }]],
    ['returns nothing twice', [null, null]]
  ])(
    'keeps the draft and says so when the comment %s',
    async (_, publication) => {
      const { result } = await launchWithScope(
        {},
        { 'publish comment': publication }
      );

      expect(result).toMatchObject({
        status: 'draft',
        pullRequest: PULL_REQUEST,
        reasons: [{ kind: 'comment-failed' }]
      });
    }
  );
});

describe('relaunch', () => {
  const relaunch = (changes = {}, answers: Record<string, Answer[]> = {}) =>
    launchWithScope(
      {
        tickets: [ticket(75), ticket(76, waitsFor(75))],
        pullRequests: [draft()],
        ...changes
      },
      { ...continued, ...answers }
    );

  it.each([
    ['its branch', 'feat/sort-tickets'],
    ['main', 'main'],
    ['a detached HEAD', '']
  ])(
    'from %s continues the draft at the first unfinished ticket',
    async (_, branch) => {
      const { result, asked, labels } = await relaunch({ branch });

      expect(labels).toEqual([
        'read scope',
        'continue branch',
        'install dependencies',
        'implement #76',
        'check #76',
        'verify #76',
        ...FINAL_PASS,
        ...REVIEW,
        ...APPROVED
      ]);
      const prompt = promptsOf(asked, 'publish pull request')[0]!;
      expect(prompt.split('\n')).toEqual(
        expect.arrayContaining(['Closes #75', 'Closes #76', 'Closes #74'])
      );
      expect(result).toMatchObject({
        status: 'ready',
        pullRequest: PULL_REQUEST,
        branch: 'feat/sort-tickets',
        finished: [75, 76]
      });
    }
  );

  it('updates the comment when it stops with nothing finished to publish', async () => {
    const { result, asked, labels } = await relaunch(
      { pullRequests: [draft({ closes: [] })] },
      {
        'implement #75': [implemented({ neededSeams: ['the storage adapter'] })]
      }
    );

    expect(labels).toEqual([
      'read scope',
      'continue branch',
      'install dependencies',
      'implement #75',
      'read leftovers',
      'publish comment'
    ]);
    const [comment] = promptsOf(asked, 'publish comment');
    expect(comment).toContain('the storage adapter');
    expect(comment).toContain(PUSHED_COMMIT);
    expect(result).toMatchObject({ status: 'draft', finished: [] });
  });

  it.each([
    {
      cause: 'nothing passed before a commit that would block the next launch',
      answers: {
        'implement #76': [
          implemented({ neededSeams: ['the storage adapter'] })
        ],
        'search secrets': [searched({ branchCommits: [strayCommit] })]
      },
      reason: 'bbbbbbb'
    },
    {
      cause: 'the search finds a secret',
      answers: {
        'search secrets': [
          searched({ finds: [{ file: 'app/app.vue', line: 3, commit: 'c0f' }] })
        ]
      },
      reason: 'app/app.vue:3'
    },
    {
      cause: 'the push is refused',
      answers: { 'push branch': [{ pushed: false, problem: 'HTTP 403' }] },
      reason: 'HTTP 403'
    }
  ])(
    'updates the comment, with the commit that is really there, when $cause',
    async ({ answers, reason }) => {
      const { result, asked, labels } = await relaunch({}, answers);

      expect(labels).not.toContain('publish pull request');
      const comments = promptsOf(asked, 'publish comment');
      expect(comments).toHaveLength(1);
      expect(comments[0]).toContain(reason);
      expect(comments[0]).toContain(`is on commit ${PUSHED_COMMIT}`);
      expect(comments[0]).toContain('[redacted]');
      expect(result).toMatchObject({
        status: 'draft',
        pullRequest: PULL_REQUEST
      });
    }
  );

  it('publishes again when the draft already declares every ticket', async () => {
    const { result, labels } = await relaunch({ tickets: [ticket(75)] });

    expect(labels).toEqual([
      'read scope',
      'continue branch',
      'install dependencies',
      ...FINAL_PASS,
      ...REVIEW,
      ...APPROVED
    ]);
    expect(result).toMatchObject({ status: 'ready', finished: [75] });
  });

  it('implements a declared ticket again when no commit of the draft names it', async () => {
    const { labels } = await relaunch({
      pullRequests: [draft({ commits: [pushed(commitFor(74))] })]
    });

    expect(labels).toContain('implement #75');
  });

  it('keeps the assumptions and pending checks of the finished tickets', async () => {
    const { result } = await relaunch({
      tickets: [ticket(75, { manualChecks: ['Launch it on #61'] }), ticket(76)],
      pullRequests: [draft({ assumptions: ['The retry waits 10 seconds.'] })],
      assumptions: ['The label reads "Colour scheme".']
    });

    expect(result).toMatchObject({
      assumptions: [
        'The retry waits 10 seconds.',
        'The label reads "Colour scheme".'
      ],
      pending: [{ ticket: 75, check: 'Launch it on #61' }]
    });
  });

  it('does not wait for a person over a ticket the draft already finished', async () => {
    const { result } = await relaunch({
      tickets: [ticket(75, { needsPerson: 'an approval' }), ticket(76)]
    });

    expect(result.status).toBe('ready');
  });

  it.each([
    {
      reason: 'uncommitted leftovers',
      changes: { uncommittedChanges: ['app/app.vue'] },
      expected: { kind: 'uncommitted-changes' }
    },
    {
      reason: 'unrelated commits on the branch of the draft',
      changes: {
        pullRequests: [
          draft({
            commits: [pushed(commitFor(75)), pushed(strayCommit)]
          })
        ]
      },
      expected: {
        kind: 'unrelated-commits',
        message: expect.stringContaining('bbbbbbb')
      }
    },
    {
      reason: 'two pull requests of the spec',
      changes: {
        pullRequests: [draft(), draft({ branch: 'feat/other' })]
      },
      expected: {
        kind: 'pull-request-elsewhere',
        message: expect.stringMatching(/feat\/sort-tickets.*feat\/other/)
      }
    }
  ])(
    'from main stops for $reason before it changes branch',
    async ({ changes, expected }) => {
      const { result, labels } = await relaunch({ branch: 'main', ...changes });

      expect(labels).toEqual(['read scope']);
      expect(result.status).toBe('needs-person');
      expect(result.reasons).toEqual([expect.objectContaining(expected)]);
    }
  );

  it('stops on another branch than the one of the draft', async () => {
    const { result } = await relaunch({ branch: 'feat/other' });

    expect(result).toMatchObject({
      status: 'needs-person',
      reasons: [{ kind: 'pull-request-elsewhere' }]
    });
  });

  it('ignores a pull request from a fork', async () => {
    const { labels } = await relaunch({
      pullRequests: [draft({ fromFork: true })]
    });

    expect(labels).toContain('implement #75');
    expect(labels).not.toContain('continue branch');
  });

  it.each([
    ['fails', [switched('main', { problem: 'the branches diverged' })]],
    ['ends on another branch', [switched('main')]],
    ['returns nothing twice', [null, null]]
  ])(
    'implements nothing when continuing the branch %s',
    async (_, continuation) => {
      const { result, labels } = await relaunch(
        { branch: 'main' },
        { 'continue branch': continuation }
      );

      expect([...new Set(labels)]).toEqual(['read scope', 'continue branch']);
      expect(result).toMatchObject({
        status: 'draft',
        pullRequest: PULL_REQUEST,
        reasons: [{ kind: 'branch-not-continued' }]
      });
    }
  );

  it('keeps the draft as it is when the install fails', async () => {
    const { result, labels } = await relaunch(
      {},
      { 'install dependencies': [installed(1, 'ERR_PNPM_OUTDATED_LOCKFILE')] }
    );

    expect(labels).toEqual([
      'read scope',
      'continue branch',
      'install dependencies'
    ]);
    expect(result).toMatchObject({
      status: 'draft',
      pullRequest: PULL_REQUEST,
      finished: [75],
      reasons: [{ kind: 'install-failed' }]
    });
  });

  it('confirms the commits of a run that died before its pull request', async () => {
    const { result, labels } = await launchWithScope({
      tickets: [ticket(75), ticket(76)],
      branchCommits: [commitFor(75)]
    });

    expect(labels).toEqual([
      'read scope',
      'install dependencies',
      'implement #75',
      'check #75',
      'verify #75',
      'implement #76',
      'check #76',
      'verify #76',
      ...FINAL_PASS,
      ...REVIEW,
      ...APPROVED
    ]);
    expect(result).toMatchObject({ status: 'ready', finished: [75, 76] });
  });
});

describe('a commit that names neither the spec nor its tickets', () => {
  const commitWith = (files: string[]) => ({
    hash: 'd0c5000',
    message: 'docs: name the terms of the export\n\nWith a body',
    files
  });
  const throughTheRun = (commit: object): Record<string, Answer[]> => ({
    'check #75': [checked({ branchCommits: [commitFor(75), commit] })],
    'check branch': [checked({ branchCommits: [commitFor(75), commit] })],
    'search secrets': [searched({ branchCommits: [commitFor(75), commit] })]
  });

  const documents = [
    ['the glossary', ['GLOSSARY.md']],
    ['the map of the glossaries', ['GLOSSARY-MAP.md']],
    ['an ADR', ['docs/adr/0008-a-new-decision.md']],
    ['a file in a folder of the ADRs', ['docs/adr/images/flow.svg']],
    ['the glossary of a context', ['layers/capture/GLOSSARY.md']],
    ['an ADR of a context', ['layers/capture/docs/adr/0001-a-decision.md']],
    [
      'a renamed ADR and the glossary',
      ['docs/adr/0008-old.md', 'docs/adr/0008-new.md', 'GLOSSARY.md']
    ]
  ] as [string, string[]][];

  it.each(documents)(
    'is accepted until the push when it only touches %s',
    async (_, files) => {
      const commit = commitWith(files);
      const { result, asked, labels } = await launchWithScope(
        { branchCommits: [commit] },
        throughTheRun(commit)
      );

      expect(labels).toEqual([
        'read scope',
        'install dependencies',
        'implement #75',
        'check #75',
        'verify #75',
        ...FINAL_PASS,
        ...REVIEW,
        ...APPROVED
      ]);
      expect(promptsOf(asked, 'push branch')[0]).toContain(
        `${HEAD_COMMIT}:refs/heads/`
      );
      expect(result).toMatchObject({ status: 'ready', reasons: [] });
    }
  );

  it('is accepted on a new branch when it only touches documents', async () => {
    const commit = commitWith(['GLOSSARY.md']);
    const { result, labels } = await launchWithScope(
      { branch: 'main', branchCommits: [commit] },
      {
        'create branch': [switched()],
        ...throughTheRun(commit)
      }
    );

    expect(labels).toContain('create branch');
    expect(result.status).toBe('ready');
  });

  it('is accepted on the branch of a draft when it only touches documents', async () => {
    const commit = commitWith(['GLOSSARY.md']);
    const { result } = await launchWithScope(
      { pullRequests: [draft({ commits: [pushed(commit)] })] },
      { ...continued, ...throughTheRun(commit) }
    );

    expect(result.status).toBe('ready');
  });

  describe.each([
    ['a document and code', ['GLOSSARY.md', 'app/app.vue']],
    ['a document renamed to another file', ['GLOSSARY.md', 'docs/terms.md']],
    ['the instructions for agents', ['AGENTS.md']],
    ['a document in docs/agents/', ['docs/agents/GLOSSARY.md']],
    ['the README', ['README.md']],
    ['a legal page', ['app/legal/terms.en.md']],
    ['a file of a skill', ['.agents/skills/tdd/GLOSSARY.md']],
    ['a decision of a skill', ['.claude/skills/tdd/docs/adr/0001-a.md']],
    ['the map of a context', ['layers/capture/GLOSSARY-MAP.md']],
    ['a file with a similar name', ['docs/OLD-GLOSSARY.md']],
    ['no file at all', []]
  ])('when it touches %s', (_, files) => {
    const commit = commitWith(files);

    it.each([
      ['the current branch', { branchCommits: [commit] }],
      ['a draft', { pullRequests: [draft({ commits: [pushed(commit)] })] }]
    ])('stops the run at the start on %s', async (__, changes) => {
      const { result, labels } = await launchWithScope(changes);

      expect(labels).toEqual(['read scope']);
      expect(result).toMatchObject({
        status: 'needs-person',
        reasons: [
          {
            kind: 'unrelated-commits',
            message: expect.stringContaining('d0c5000')
          }
        ]
      });
    });

    it('fails the checks of a ticket and of the whole branch', async () => {
      const failing = checked({ branchCommits: [commitFor(75), commit] });
      const { result, asked } = await launchWithScope(
        {},
        {
          'implement #75': [implemented(), implemented()],
          'check #75': [failing, checked()],
          'check branch': [failing, checked()],
          'fix branch': [implemented()]
        }
      );

      expect(promptsOf(asked, 'implement #75')[1]).toContain('d0c5000');
      expect(promptsOf(asked, 'fix branch')[0]).toContain('d0c5000');
      expect(result.status).toBe('ready');
    });

    it('holds back the push at the last commit that passed', async () => {
      const { result, asked } = await launchWithScope(
        { tickets: [ticket(75), ticket(76)] },
        {
          'check #75': [checked({ commit: PUSHED_COMMIT })],
          'implement #76': [
            implemented({ neededSeams: ['the storage adapter'] })
          ],
          'search secrets': [
            searched({ branchCommits: [commitFor(75), commit] })
          ]
        }
      );

      expect(promptsOf(asked, 'push branch')[0]).toContain(
        `${PUSHED_COMMIT}:refs/heads/`
      );
      expect(result).toMatchObject({
        status: 'draft',
        reasons: [
          { kind: 'needed-seam' },
          {
            kind: 'unrelated-commits',
            message: expect.stringContaining('d0c5000')
          }
        ]
      });
    });
  });

  it('does not count as the commit of a ticket when it is accepted', async () => {
    const { asked } = await launchWithScope(
      {},
      {
        'implement #75': [implemented(), implemented()],
        'check #75': [
          checked({ branchCommits: [commitWith(['GLOSSARY.md'])] }),
          checked()
        ]
      }
    );

    const second = promptsOf(asked, 'implement #75')[1];
    expect(second).toContain('No commit on the branch names #75');
    expect(second).not.toContain('d0c5000');
  });

  describe('in the comment of the pull request', () => {
    const accepted = commitWith(['GLOSSARY.md']);
    const later = { ...accepted, hash: 'd0c5001' };
    const HEADING = '### Commits without a number';
    const listOf = (comment: string) =>
      comment.split(`${HEADING}\n\n`)[1]?.split('\n\n')[0];
    const LINE = '- d0c5000 docs: name the terms of the export';
    const stopAt76 = {
      'implement #76': [implemented({ neededSeams: ['the storage adapter'] })]
    };
    const bothTickets = { tickets: [ticket(75), ticket(76)] };

    it('is listed with its hash and subject when it is accepted', async () => {
      const { asked } = await launchWithScope({}, throughTheRun(accepted));

      const comments = promptsOf(asked, 'publish comment');
      expect(comments.map(listOf)).toEqual([LINE, LINE]);
    });

    it('is listed when the run stopped and left a draft', async () => {
      const { result, asked } = await launchWithScope(bothTickets, {
        ...throughTheRun(accepted),
        ...stopAt76
      });

      expect(result.status).toBe('draft');
      expect(listOf(commentOf(asked))).toBe(LINE);
    });

    it('is left out when it came after the last commit that was pushed', async () => {
      const { asked } = await launchWithScope(bothTickets, {
        ...throughTheRun(accepted),
        ...stopAt76,
        'search secrets': [
          searched({
            branchCommits: [strayCommit, later, commitFor(75), accepted]
          })
        ]
      });

      expect(listOf(commentOf(asked))).toBe(LINE);
    });

    it('stays listed when a relaunch pushes nothing, without the ones that only exist here', async () => {
      const { asked, labels } = await launchWithScope(
        {
          pullRequests: [
            draft({ commits: [{ ...later, pushed: false }, pushed(accepted)] })
          ]
        },
        {
          ...continued,
          'implement #75': [
            implemented({ neededSeams: ['the storage adapter'] })
          ]
        }
      );

      expect(labels).not.toContain('push branch');
      expect(listOf(commentOf(asked))).toBe(LINE);
    });

    it('has no list when no commit was accepted without a number', async () => {
      const { asked } = await launchWithScope();

      expect(commentOf(asked)).not.toContain(HEADING);
    });
  });
});

describe('checks on GitHub', () => {
  it('marks the pull request ready when they all pass at once', async () => {
    const { result, labels } = await launchWithScope();

    expect(labels.slice(-7)).toEqual(APPROVED);
    expect(result).toMatchObject({
      status: 'ready',
      pullRequest: PULL_REQUEST,
      scores: { standards: 10, spec: 10 },
      reasons: [],
      notVerified: [],
      next: expect.stringContaining('merge')
    });
  });

  it('does not wait for them after an earlier stop', async () => {
    const { result, labels } = await launchWithScope(
      { tickets: [ticket(75), ticket(76)] },
      {
        'implement #76': [implemented({ neededSeams: ['the storage adapter'] })]
      }
    );

    expect(labels.slice(-4)).toEqual(PUBLISHING);
    expect(result.status).toBe('draft');
  });

  it('does not count CodeRabbit', async () => {
    const answer = watched();
    const { result } = await launchWithScope(
      {},
      {
        'wait for checks': [
          {
            ...answer,
            runs: [
              ...answer.runs,
              {
                ...runOf('test'),
                app: 'coderabbitai',
                name: 'CodeRabbit',
                status: 'in_progress',
                conclusion: ''
              }
            ]
          }
        ]
      }
    );

    expect(result.status).toBe('ready');
  });

  const running = { status: 'in_progress', conclusion: '' };
  const without = (name: string) => {
    const answer = watched({}, { readAt: 1798490900 });
    return { ...answer, runs: answer.runs.filter((run) => run.name !== name) };
  };

  it.each([
    {
      cause: 'a check does not finish in 15 minutes',
      wait: [watched({ test: running }, { readAt: 1798490900 })],
      expected: {
        kind: 'checks-unfinished',
        message: expect.stringMatching(/15 minutes.*test/)
      }
    },
    ...Object.entries({
      lint: 'lint',
      'SonarCloud Code Analysis': 'SonarQube Cloud',
      'Workers Builds: halo': 'Workers build'
    }).map(([name, title]) => ({
      cause: `${title} never appears`,
      wait: [without(name)],
      expected: {
        kind: 'checks-unfinished',
        message: expect.stringContaining(title)
      }
    })),
    {
      cause: 'a check of the same name comes from another app',
      wait: [watched({ test: { app: 'other' } }, { readAt: 1798490900 })],
      expected: { kind: 'checks-unfinished' }
    },
    {
      cause: 'a check belongs to another commit',
      wait: [watched({ test: { commit: 'f5e23c5' } }, { readAt: 1798490900 })],
      expected: { kind: 'checks-unfinished' }
    },
    ...['cancelled', 'skipped', 'neutral', 'action_required', 'stale'].map(
      (conclusion) => ({
        cause: `a check ends as ${conclusion}`,
        wait: [watched({ test: { conclusion } })],
        expected: {
          kind: 'checks-not-passed',
          message: expect.stringMatching(new RegExp(`test.*${conclusion}`))
        }
      })
    ),
    {
      cause: 'the pull request has another commit by then',
      wait: [watched({}, { head: 'f5e23c5' })],
      expected: {
        kind: 'head-moved',
        message: expect.stringContaining('f5e23c5')
      }
    },
    {
      cause: 'GitHub cannot be read',
      wait: [
        watched(
          {},
          { head: '', runs: [], problem: 'HTTP 502', readAt: 1798490900 }
        )
      ],
      expected: {
        kind: 'checks-unread',
        message: expect.stringContaining('HTTP 502')
      }
    },
    {
      cause: 'the waiting agent returns nothing twice',
      wait: [null, null],
      expected: { kind: 'checks-unread' }
    }
  ])('leave a draft when $cause', async ({ wait, expected }) => {
    const { result, asked, labels } = await launchWithScope(
      {},
      { 'wait for checks': wait }
    );

    expect(labels.at(-1)).toBe('publish comment');
    expect(labels).not.toContain('mark ready');
    expect(labels).not.toContain('fix checks');
    expect(result).toMatchObject({
      status: 'draft',
      pullRequest: PULL_REQUEST,
      scores: { standards: 10, spec: 10 },
      reasons: [expected],
      next: expect.stringContaining('/spec-to-pr 74')
    });
    const [reason] = result.reasons as { message: string }[];
    expect(promptsOf(asked, 'publish comment')[1]).toContain(reason!.message);
  });

  it('are reported as unread, not as missing, when GitHub cannot be read', async () => {
    const { asked } = await launchWithScope(
      {},
      { 'wait for checks': [null, null] }
    );

    expect(promptsOf(asked, 'publish comment')[1]).toMatch(
      new RegExp(`Checks on GitHub[^]*${HEAD_COMMIT}: could not be read`)
    );
  });

  it('are waited for in turns that share one start', async () => {
    const unfinished = (readAt: number) =>
      watched({ test: running }, { readAt });
    const { result, asked } = await launchWithScope(
      {},
      {
        'wait for checks': [
          unfinished(1798490480),
          watched({}, { startedAt: 1798490481, readAt: 1798490500 })
        ]
      }
    );

    const [first, second] = promptsOf(asked, 'wait for checks');
    expect(first).not.toContain('1798490000');
    expect(second).toContain('1798490000');
    expect(result.status).toBe('ready');
  });

  it('are not waited for forever when no turn takes its time', async () => {
    const { result, labels } = await launchWithScope(
      {},
      {
        'wait for checks': Array.from({ length: 8 }, () =>
          watched({ test: running }, { readAt: 1798490060 })
        )
      }
    );

    expect(labels.filter((label) => label === 'wait for checks')).toHaveLength(
      8
    );
    expect(result.reasons).toMatchObject([
      {
        kind: 'checks-unfinished',
        message: expect.stringMatching(/1 minute\b/)
      }
    ]);
  });

  it.each([
    [
      'GitHub refuses it',
      [{ isDraft: true, head: HEAD_COMMIT, problem: 'HTTP 403' }],
      'HTTP 403'
    ],
    [
      'the head moved',
      [{ isDraft: false, head: 'f5e23c5', problem: '' }],
      'f5e23c5'
    ],
    ['the agent returns nothing twice', [null, null], 'mark ready']
  ])(
    'never give a ready result when %s while marking it',
    async (_, marking, expected) => {
      const { result, asked, labels } = await launchWithScope(
        {},
        { 'mark ready': marking }
      );

      expect(labels.at(-1)).toBe('publish comment');
      expect(promptsOf(asked, 'publish comment').at(-1)).toContain(expected);
      expect(result).toMatchObject({
        status: 'draft',
        reasons: [
          { kind: 'not-ready', message: expect.stringContaining(expected) }
        ]
      });
    }
  );

  it('keep the draft when their comment cannot be published', async () => {
    const { result, labels } = await launchWithScope(
      {},
      {
        'publish comment': [
          { published: true, problem: '' },
          { published: false, problem: 'HTTP 403' }
        ]
      }
    );

    expect(labels).not.toContain('mark ready');
    expect(result).toMatchObject({
      status: 'draft',
      reasons: [{ kind: 'comment-failed' }]
    });
  });
});

describe('fixing the checks on GitHub', () => {
  const commits = [
    HEAD_COMMIT,
    'a1b2c3d4e5f60718293a4b5c6d7e8f9001122334',
    'b2c3d4e5f60718293a4b5c6d7e8f900112233445',
    'c3d4e5f60718293a4b5c6d7e8f90011223344556'
  ];
  const watchedOn = (
    index: number,
    changed: Parameters<typeof watched>[0] = {}
  ) => {
    const answer = watched(changed, { head: commits[index] });
    return {
      ...answer,
      runs: answer.runs.map((run) => ({ ...run, commit: commits[index] }))
    };
  };
  const failed = { conclusion: 'failure' };
  const errorsOf = (errors: string, findings: object[] = []) => ({
    checks: [{ name: 'test', errors }],
    findings
  });
  const pushes = (count: number) => ({
    'check branch': Array.from({ length: count }, (_, index) =>
      checked({
        commit: commits[index],
        branchCommits: [
          ...Array.from({ length: index }, (__, fix) => ({
            hash: `fix000${fix + 1}`,
            message: `fix: repair ${fix + 1} (#74)\n\nWith a body`,
            files: ['app/app.vue']
          })).reverse(),
          commitFor(75)
        ]
      })
    ),
    'verify branch': commits
      .slice(0, count)
      .map((commit) => verified(['#75.1'], { commit })),
    'search secrets': commits
      .slice(0, count)
      .map((commit) => searched({ commit })),
    'push branch': times(count, { pushed: true, problem: '' }),
    'publish pull request': times(count, {
      skillLoaded: true,
      url: PULL_REQUEST,
      problem: ''
    }),
    'review fixes Standards': [reviewed({ commit: commits[count - 1] })],
    'review fixes Spec': [reviewed({ commit: commits[count - 1] })],
    'review fixes Bugs': [reviewedForBugs({ commit: commits[count - 1] })],
    'mark ready': [{ isDraft: false, head: commits[count - 1], problem: '' }]
  });
  const fromWait = (labels: string[]) =>
    labels.slice(labels.indexOf('wait for checks'));
  const FIX = ['read errors', 'fix checks', ...FINAL_PASS];

  it('gives a failure to a fresh agent, checks and pushes its fix, and has only its commits reviewed', async () => {
    const { result, asked, labels } = await launchWithScope(
      {},
      {
        ...pushes(2),
        'wait for checks': [
          watchedOn(0, {
            test: failed,
            'SonarCloud Code Analysis': failed
          }),
          watchedOn(1)
        ],
        'read errors': [
          errorsOf('Expected 3, received 4', [
            {
              file: 'app/app.vue',
              line: 41,
              message: 'Simplify this regular expression',
              rule: 'typescript:S8786'
            }
          ])
        ],
        'fix checks': [implemented()]
      }
    );

    expect(fromWait(labels)).toEqual([
      'wait for checks',
      ...FIX,
      ...PUBLISHING,
      'wait for checks',
      ...REVIEW_OF_FIXES,
      ...MARKING
    ]);
    for (const label of REVIEW_OF_FIXES)
      expect(promptsOf(asked, label)[0]).toContain(
        `git diff ${commits[0]}...${commits[1]}`
      );
    const [errors] = promptsOf(asked, 'read errors');
    expect(errors).toContain('SonarQube Cloud');
    const [fix] = promptsOf(asked, 'fix checks');
    expect(fix).toContain('Expected 3, received 4');
    expect(fix).toMatch(/app\/app\.vue:41.*Simplify this regular expression/);
    expect(promptsOf(asked, 'push branch')[1]).toContain(commits[1]);
    expect(promptsOf(asked, 'wait for checks')[1]).toContain(commits[1]);
    expect(result).toMatchObject({ status: 'ready', reasons: [] });
  });

  describe('with a review of the commits it added', () => {
    const fixedOnce = (answers: Record<string, Answer[]> = {}) =>
      launchWithScope(
        {},
        {
          ...pushes(2),
          'wait for checks': [watchedOn(0, { test: failed }), watchedOn(1)],
          'read errors': [errorsOf('Expected 3, received 4')],
          'fix checks': [implemented()],
          ...answers
        }
      );
    const onFix = (changes = {}) =>
      reviewed({ commit: commits[1], ...changes });
    const bugsOnFix = (changes = {}) =>
      reviewedForBugs({ commit: commits[1], ...changes });
    const passOf = (comment: string) =>
      comment
        .split('### ')
        .find((part) => part.startsWith('Review of those commits'));
    const fullScores = { standards: 10, spec: 10, bugs: 10 };

    it.each([
      ['Standards', onFix({ findings: [finding('blocker', 'Hides it')] })],
      ['Spec', onFix({ findings: [finding('blocker', 'Hides it')] })],
      [
        'Bugs',
        bugsOnFix({ findings: [bug('blocker', { problem: 'Hides it' })] })
      ]
    ])(
      'keeps the draft for a blocker of %s, and fixes nothing more',
      async (axis, answer) => {
        const { result, asked, labels } = await fixedOnce({
          [`review fixes ${axis}`]: [answer]
        });

        expect(labels.slice(-4)).toEqual([
          ...REVIEW_OF_FIXES,
          'publish comment'
        ]);
        expect(result).toMatchObject({
          status: 'draft',
          scores: fullScores,
          reasons: [
            {
              kind: 'fixes-not-approved',
              message: expect.stringMatching(
                new RegExp(`${axis} app/app\\.vue:3: Hides it`)
              )
            }
          ],
          next: expect.stringContaining('/spec-to-pr 74')
        });
        const comment = promptsOf(asked, 'publish comment').at(-1)!;
        expect(comment).toMatch(/Why it is a draft[^]*Hides it[^]*### Review/);
        expect(passOf(comment)).toMatch(
          new RegExp(`${axis} \\(blocker\\).*Hides it`)
        );
      }
    );

    it.each([
      ['Standards', 'returns nothing twice', [null, null], 'review fixes'],
      [
        'Spec',
        'could not read the range',
        [onFix({ problem: 'HTTP 403' })],
        'HTTP 403'
      ],
      [
        'Bugs',
        'read another commit',
        [bugsOnFix({ commit: 'f5e23c5' })],
        'f5e23c5'
      ]
    ])(
      'keeps the draft when the %s reviewer %s',
      async (axis, _, answers, expected) => {
        const { result, asked, labels } = await fixedOnce({
          [`review fixes ${axis}`]: answers
        });

        expect(labels).not.toContain('mark ready');
        expect(result).toMatchObject({
          status: 'draft',
          scores: fullScores,
          reasons: [
            {
              kind: 'review-missing',
              message: expect.stringMatching(
                new RegExp(`${axis}[^]*${expected}`)
              )
            }
          ]
        });
        expect(passOf(promptsOf(asked, 'publish comment').at(-1)!)).toContain(
          `${axis}: missing`
        );
      }
    );

    it('asks a reviewer that returned nothing again', async () => {
      const { result } = await fixedOnce({
        'review fixes Spec': [null, onFix()]
      });

      expect(result).toMatchObject({ status: 'ready', scores: fullScores });
    });

    it('reports a blocker and a missing answer together', async () => {
      const { result } = await fixedOnce({
        'review fixes Standards': [onFix({ findings: [finding('blocker')] })],
        'review fixes Bugs': [null, null]
      });

      expect(result).toMatchObject({
        status: 'draft',
        reasons: [{ kind: 'fixes-not-approved' }, { kind: 'review-missing' }]
      });
    });

    it('marks it ready with improvements only, and lists them apart', async () => {
      const { result, asked, labels } = await fixedOnce({
        'review fixes Standards': [
          onFix({ findings: [finding('improvement', 'A long name')] })
        ],
        'review fixes Bugs': [
          bugsOnFix({
            findings: [bug('improvement', { problem: 'Flickers once' })],
            bugsOnMain: [
              {
                location: 'app/old.vue:9',
                trigger: 'Paste an empty address',
                problem: 'It hangs',
                proof: 'deduced'
              }
            ]
          })
        ]
      });

      expect(labels.slice(-5)).toEqual([...REVIEW_OF_FIXES, ...MARKING]);
      expect(result).toMatchObject({
        status: 'ready',
        reasons: [],
        scores: fullScores,
        next: expect.stringContaining('with improvements still open')
      });
      const comment = promptsOf(asked, 'publish comment').at(-1)!;
      expect(passOf(comment)).toMatch(
        /Standards \(improvement\).*A long name[^]*Bugs \(improvement\).*Flickers once/
      );
      expect(comment).toMatch(/Findings still open\n\nNone\./);
      expect(comment).toMatch(/already on main[^]*app\/old\.vue:9: It hangs/);
    });

    it('says that they were not reviewed while GitHub has not passed', async () => {
      const { asked, labels } = await fixedOnce({
        'wait for checks': [
          watchedOn(0, { test: failed }),
          watchedOn(1, { test: { conclusion: 'cancelled' } })
        ]
      });

      expect(labels).not.toContain('review fixes Bugs');
      const comments = promptsOf(asked, 'publish comment');
      expect(passOf(comments[0]!)).toBeUndefined();
      expect(passOf(comments.at(-1)!)).toContain('Did not run');
    });

    it('hands over what the approved review already lists', async () => {
      const { asked } = await fixedOnce({
        'check branch': [checked(), checked(), checked({ commit: commits[1] })],
        'verify branch': [
          verified(['#75.1']),
          verified(['#75.1']),
          verified(['#75.1'], { commit: commits[1] })
        ],
        'review Spec': [
          reviewed({ findings: [finding('improvement', 'A vague label')] }),
          reviewed({ judgements: [judged('Spec-1', 'rejected', 'Asked for')] })
        ],
        'review Standards': times(2, reviewed()),
        'review Bugs': times(2, reviewedForBugs()),
        'fix findings': [
          fixing(responded('Spec-1', 'rejected', 'The issue names it'))
        ]
      });

      expect(promptsOf(asked, 'review fixes Spec')[0]).toContain(
        'A vague label'
      );
      expect(promptsOf(asked, 'review fixes Bugs')[0]).not.toContain(
        'A vague label'
      );
    });

    it('is followed by a full review when the person launches again', async () => {
      const { result, asked, labels } = await launchWithScope(
        {
          pullRequests: [
            draft({
              commits: [
                pushed({
                  hash: 'fix0001',
                  message: 'fix: repair 1 (#74)',
                  files: ['app/app.vue']
                }),
                pushed(commitFor(75))
              ]
            })
          ]
        },
        continued
      );

      expect(labels).toEqual([
        'read scope',
        'continue branch',
        'install dependencies',
        ...FINAL_PASS,
        ...REVIEW,
        ...APPROVED
      ]);
      for (const label of REVIEW)
        expect(promptsOf(asked, label)[0]).toContain(
          'git diff origin/main...HEAD'
        );
      expect(result.status).toBe('ready');
    });
  });

  it.each(['timed_out', 'startup_failure'])(
    'also fixes a check that ends as %s',
    async (conclusion) => {
      const { result } = await launchWithScope(
        {},
        {
          ...pushes(2),
          'wait for checks': [
            watchedOn(0, { test: { conclusion } }),
            watchedOn(1)
          ],
          'read errors': [errorsOf('Too slow')],
          'fix checks': [implemented()]
        }
      );

      expect(result.status).toBe('ready');
    }
  );

  it('lists the commits made after the review in the comment', async () => {
    const { asked } = await launchWithScope(
      {},
      {
        ...pushes(2),
        'wait for checks': [watchedOn(0, { test: failed }), watchedOn(1)],
        'read errors': [errorsOf('Expected 3, received 4')],
        'fix checks': [implemented()]
      }
    );

    const comments = promptsOf(asked, 'publish comment');
    expect(comments[0]).not.toContain('fix0001');
    for (const comment of comments.slice(1)) {
      expect(comment).toMatch(/after the review[^]*fix0001 fix: repair 1/);
      expect(comment).not.toContain('c0ffee75');
    }
    expect(comments.at(-1)).toMatch(
      new RegExp(`${commits[0]}.*test failure[^]*${commits[1]}.*test success`)
    );
  });

  it('keeps the draft after the third fix that GitHub fails', async () => {
    const { result, asked, labels } = await launchWithScope(
      {},
      {
        ...pushes(4),
        'wait for checks': [0, 1, 2, 3].map((index) =>
          watchedOn(index, { test: failed })
        ),
        'read errors': ['first', 'second', 'third', 'fourth'].map((name) =>
          errorsOf(`The ${name} error`)
        ),
        'fix checks': times(3, implemented())
      }
    );

    const round = [...FIX, ...PUBLISHING, 'wait for checks'];
    expect(fromWait(labels)).toEqual([
      'wait for checks',
      ...round,
      ...round,
      ...round,
      'read errors',
      'read leftovers',
      'publish comment'
    ]);
    const [, second] = promptsOf(asked, 'fix checks');
    expect(second).toContain('The second error');
    expect(second).not.toContain('The first error');
    expect(promptsOf(asked, 'publish comment').at(-1)).toContain(
      'The fourth error'
    );
    expect(result).toMatchObject({
      status: 'draft',
      pullRequest: PULL_REQUEST,
      scores: { standards: 10, spec: 10 },
      reasons: [
        {
          kind: 'checks-failed',
          failures: [expect.stringContaining('The fourth error')]
        }
      ],
      next: expect.stringContaining('/spec-to-pr 74')
    });
  });

  const broken = verified([], {
    results: [result('#75.1', 'failed', 'Saw a 500')]
  });

  it('pushes only a fix that passes here, and counts the others too', async () => {
    const answers = pushes(4);
    const { result, asked, labels } = await launchWithScope(
      {},
      {
        ...answers,
        'verify branch': [verified(['#75.1']), broken, broken, broken],
        'wait for checks': [watchedOn(0, { test: failed })],
        'read errors': [errorsOf('Expected 3, received 4')],
        'fix checks': times(3, implemented())
      }
    );

    expect(labels.filter((label) => label === 'fix checks')).toHaveLength(3);
    expect(labels.filter((label) => label === 'push branch')).toHaveLength(1);
    const [, second] = promptsOf(asked, 'fix checks');
    expect(second).toMatch(/Expected 3, received 4[^]*Saw a 500/);
    expect(promptsOf(asked, 'publish comment').at(-1)).not.toContain('fix0003');
    expect(result).toMatchObject({
      status: 'draft',
      reasons: [
        {
          kind: 'checks-failed',
          failures: [
            expect.stringContaining('Expected 3, received 4'),
            expect.stringContaining('Saw a 500')
          ]
        }
      ]
    });
  });

  it('passes on the second fix when the first one failed here', async () => {
    const answers = pushes(2);
    const fixed = { commit: commits[1] };
    const { result } = await launchWithScope(
      {},
      {
        ...answers,
        'check branch': [checked(), checked(), checked(fixed)],
        'verify branch': [
          verified(['#75.1']),
          broken,
          verified(['#75.1'], fixed)
        ],
        'wait for checks': [watchedOn(0, { test: failed }), watchedOn(1)],
        'read errors': [errorsOf('Expected 3, received 4')],
        'fix checks': times(2, implemented())
      }
    );

    expect(result).toMatchObject({ status: 'ready', reasons: [] });
  });

  it.each([
    ['returns nothing twice', [null, null]],
    ['leaves the check out', [{ checks: [], findings: [] }]]
  ])(
    'still names the failed check when the agent that reads its errors %s',
    async (_, errors) => {
      const { result, asked } = await launchWithScope(
        {},
        {
          ...pushes(2),
          'wait for checks': [
            watchedOn(0, { 'Workers Builds: halo': failed }),
            watchedOn(1)
          ],
          'read errors': errors,
          'fix checks': [implemented()]
        }
      );

      expect(promptsOf(asked, 'fix checks')[0]).toMatch(
        /Workers build[^]*could not be read/
      );
      expect(result.status).toBe('ready');
    }
  );

  it('stops for a question that appears in a fix, with the leftovers', async () => {
    const { result, labels } = await launchWithScope(
      {},
      {
        'wait for checks': [watchedOn(0, { test: failed })],
        'read errors': [errorsOf('Expected 3, received 4')],
        'fix checks': [implemented({ neededSeams: ['the storage adapter'] })],
        'read leftovers': [{ uncommittedChanges: ['app/app.vue'] }]
      }
    );

    expect(fromWait(labels)).toEqual([
      'wait for checks',
      'read errors',
      'fix checks',
      'read leftovers',
      'publish comment'
    ]);
    expect(result).toMatchObject({
      status: 'draft',
      reasons: [{ kind: 'needed-seam' }, { kind: 'uncommitted-changes' }]
    });
  });

  it.each([
    ['the checks', { 'check branch': [checked(), checked()] }],
    [
      'the verification',
      { 'verify branch': [verified(['#75.1']), verified(['#75.1'])] }
    ]
  ])(
    'pushes no fix when %s of it saw another commit',
    async (name, answers) => {
      const { result, labels } = await launchWithScope(
        {},
        {
          ...pushes(2),
          ...answers,
          'wait for checks': [watchedOn(0, { test: failed })],
          'read errors': [errorsOf('Expected 3, received 4')],
          'fix checks': [implemented()]
        }
      );

      expect(labels.filter((label) => label === 'push branch')).toHaveLength(1);
      expect(result).toMatchObject({
        status: 'draft',
        reasons: [
          { kind: 'commit-changed', message: expect.stringContaining(name) }
        ]
      });
    }
  );

  it('pushes no fix that adds a secret', async () => {
    const { result, labels } = await launchWithScope(
      {},
      {
        ...pushes(2),
        'search secrets': [
          searched(),
          searched({
            commit: commits[1],
            finds: [{ file: 'app/app.vue', line: 3, commit: 'fix0001' }]
          })
        ],
        'wait for checks': [watchedOn(0, { test: failed })],
        'read errors': [errorsOf('Expected 3, received 4')],
        'fix checks': [implemented()]
      }
    );

    expect(labels.filter((label) => label === 'push branch')).toHaveLength(1);
    expect(result).toMatchObject({
      status: 'draft',
      reasons: [{ kind: 'secret-found' }]
    });
  });

  it('stops when a check does not finish after a fix', async () => {
    const running = { status: 'queued', conclusion: '' };
    const { result, labels } = await launchWithScope(
      {},
      {
        ...pushes(2),
        'wait for checks': [
          watchedOn(0, { test: failed }),
          { ...watchedOn(1, { lint: running }), readAt: 1798490900 }
        ],
        'read errors': [errorsOf('Expected 3, received 4')],
        'fix checks': [implemented()]
      }
    );

    expect(labels.filter((label) => label === 'fix checks')).toHaveLength(1);
    expect(result).toMatchObject({
      status: 'draft',
      reasons: [{ kind: 'checks-unfinished' }]
    });
  });
});

describe('relaunch over a pull request that is already ready', () => {
  const relaunch = (answers: Record<string, Answer[]>) =>
    launchWithScope(
      {
        branch: 'main',
        pullRequests: [draft({ isDraft: false })]
      },
      {
        ...continued,
        ...answers
      }
    );
  const state = (isDraft: boolean, problem = '') => ({
    isDraft,
    head: HEAD_COMMIT,
    problem
  });

  it('turns it into a draft before anything else, and ends ready again', async () => {
    const { result, labels } = await relaunch({
      'back to draft': [state(true)]
    });

    expect(labels).toEqual([
      'read scope',
      'back to draft',
      'continue branch',
      'install dependencies',
      ...FINAL_PASS,
      ...REVIEW,
      ...APPROVED
    ]);
    expect(result.status).toBe('ready');
  });

  it.each([
    ['is refused', [state(false, 'HTTP 403')], 'HTTP 403'],
    ['returns nothing twice', [null, null], 'back to draft']
  ])('changes nothing when that %s', async (_, answers, expected) => {
    const { result, labels } = await relaunch({ 'back to draft': answers });

    expect([...new Set(labels)]).toEqual(['read scope', 'back to draft']);
    expect(result).toMatchObject({
      status: 'stopped',
      pullRequest: PULL_REQUEST,
      reasons: [
        { kind: 'still-ready', message: expect.stringContaining(expected) }
      ]
    });
  });
});

describe('the documents of a design', () => {
  const documentChange = (
    path: string,
    change = 'created',
    unrelated = ''
  ) => ({
    path,
    change,
    unrelated
  });
  const uncommitted = (...documents: ReturnType<typeof documentChange>[]) => ({
    uncommittedChanges: documents.map(({ path }) => path),
    uncommittedDocuments: documents
  });
  const draftWith = (...documents: ReturnType<typeof documentChange>[]) =>
    draft({ closes: [], commits: [pushed(commitFor(74))], documents });
  const committed = (changes = {}) => ({
    uncommittedChanges: [],
    problem: '',
    ...changes
  });
  const kindsIn = (result: Record<string, unknown>) =>
    (result.reasons as { kind: string }[]).map(({ kind }) => kind);

  describe('that have nothing to do with the spec', () => {
    const stray = (path: string, change?: string) =>
      documentChange(path, change, 'the export of videos');

    it.each([
      ['created', 'docs/adr/0008-export-videos.md'],
      ['changed', 'GLOSSARY.md'],
      ['deleted', 'layers/capture/docs/adr/0001-a-decision.md']
    ])('stop the run when one is %s and committed', async (change, path) => {
      const { result, labels } = await launchWithScope({
        branchCommits: [commitFor(74, [path])],
        branchDocuments: [stray(path, change)]
      });

      expect(labels).toEqual(['read scope']);
      expect(result).toMatchObject({ status: 'needs-person' });
      expect(result.reasons).toEqual([
        {
          kind: 'unrelated-documents',
          message: expect.stringContaining(`${path} (the export of videos)`)
        }
      ]);
    });

    it('stop the run before it creates tickets, and only they are named', async () => {
      const { result, labels } = await launch(74, {
        'read scope': [
          withoutTickets(
            uncommitted(
              documentChange('GLOSSARY.md', 'changed'),
              stray('docs/adr/0008-export-videos.md')
            )
          )
        ]
      });

      expect(labels).toEqual(['read scope']);
      expect(kindsIn(result)).toEqual(['unrelated-documents']);
      expect(result.reasons).toContainEqual({
        kind: 'unrelated-documents',
        message: expect.stringMatching(
          /^(?!.*GLOSSARY).*0008-export-videos\.md/
        )
      });
    });

    it.each(['main', 'feat/sort-tickets'])(
      'stop the run from %s when the branch of the draft has them',
      async (branch) => {
        const { result, labels } = await launchWithScope({
          branch,
          pullRequests: [draftWith(stray('GLOSSARY.md', 'changed'))]
        });

        expect(labels).toEqual(['read scope']);
        expect(result.reasons).toEqual([
          {
            kind: 'unrelated-documents',
            message: expect.stringContaining('GLOSSARY.md')
          }
        ]);
      }
    );

    it('are left out when they are committed on another branch than the one of the draft', async () => {
      const { result } = await launchWithScope(
        {
          branch: 'main',
          branchDocuments: [stray('GLOSSARY.md', 'changed')],
          pullRequests: [draftWith()]
        },
        continued
      );

      expect(result.status).toBe('ready');
    });

    it('do not include a file that is no document', async () => {
      const { result } = await launchWithScope({
        branchDocuments: [stray('AGENTS.md', 'changed')]
      });

      expect(result.status).toBe('ready');
    });
  });

  describe('with the number of another ADR', () => {
    const ON_MAIN = 'docs/adr/0007-one-canvas-painter.md';
    const NEW = 'docs/adr/0007-export-as-video.md';
    const clash = (path: string, other: string) => ({
      kind: 'repeated-adr-number',
      message: expect.stringMatching(new RegExp(`^(?=.*${path})(?=.*${other})`))
    });

    it.each([
      [
        'committed',
        {
          branchDocuments: [documentChange(NEW)],
          adrsOnMain: [ON_MAIN]
        }
      ],
      [
        'committed on the branch of a draft',
        {
          pullRequests: [draftWith(documentChange(NEW))],
          adrsOnMain: [ON_MAIN]
        }
      ],
      [
        'committed in a context',
        {
          branchDocuments: [documentChange(`layers/capture/${NEW}`)],
          adrsOnMain: [`layers/capture/${ON_MAIN}`]
        }
      ],
      [
        'committed while another one is deleted',
        {
          branchDocuments: [
            documentChange(NEW),
            documentChange(
              'docs/adr/0003-explicit-server-imports.md',
              'deleted'
            )
          ],
          adrsOnMain: [ON_MAIN, 'docs/adr/0003-explicit-server-imports.md']
        }
      ]
    ])('stop the run and name both when one is %s', async (_, changes) => {
      const { result, labels } = await launchWithScope(changes);

      expect(labels).toEqual(['read scope']);
      expect(result.reasons).toEqual([clash(NEW, ON_MAIN)]);
    });

    it('stop the run when one is uncommitted, with every other reason', async () => {
      const { result, labels } = await launchWithScope({
        ...uncommitted(
          documentChange(NEW),
          documentChange('GLOSSARY.md', 'changed', 'the export of videos')
        ),
        questions: [question],
        adrsOnMain: [ON_MAIN]
      });

      expect(labels).toEqual(['read scope']);
      expect(kindsIn(result)).toEqual([
        'blocking-question',
        'unrelated-documents',
        'repeated-adr-number'
      ]);
      expect(result.reasons).toContainEqual(clash(NEW, ON_MAIN));
    });

    it.each([
      [
        'it replaces the one that the branch deletes or renames',
        [documentChange(ON_MAIN, 'deleted'), documentChange(NEW)],
        [ON_MAIN]
      ],
      [
        'the other one is in another context',
        [documentChange(`layers/capture/${NEW}`)],
        [ON_MAIN]
      ],
      [
        'it only changed and keeps its path',
        [documentChange(ON_MAIN, 'changed')],
        [ON_MAIN, NEW]
      ],
      ['main already has it too', [documentChange(NEW)], [ON_MAIN, NEW]],
      [
        'it has no number',
        [documentChange('docs/adr/template.md')],
        ['docs/adr/README.md']
      ]
    ])('go on when %s', async (_, branchDocuments, adrsOnMain) => {
      const { result } = await launchWithScope({ branchDocuments, adrsOnMain });

      expect(result.status).toBe('ready');
    });

    it.each([
      [
        'the uncommitted changes delete the one on main',
        [documentChange(NEW)],
        [documentChange(ON_MAIN, 'deleted')]
      ],
      [
        'the uncommitted changes delete the new one',
        [documentChange(NEW)],
        [documentChange(NEW, 'deleted')]
      ]
    ])(
      'are no clash when %s',
      async (_, branchDocuments, uncommittedDocuments) => {
        const { result } = await launchWithScope(
          {
            ...uncommitted(...uncommittedDocuments),
            branchDocuments,
            adrsOnMain: [ON_MAIN]
          },
          { 'commit documents': [committed()] }
        );

        expect(result.status).toBe('ready');
      }
    );

    it('stop the run when the deleted one is written again', async () => {
      const { result } = await launchWithScope({
        ...uncommitted(documentChange(ON_MAIN)),
        branchDocuments: [
          documentChange(ON_MAIN, 'deleted'),
          documentChange(NEW)
        ],
        adrsOnMain: [ON_MAIN]
      });

      expect(result.reasons).toContainEqual(clash(NEW, ON_MAIN));
    });
  });

  describe('that are uncommitted', () => {
    const DOCUMENTS = [
      documentChange('GLOSSARY.md', 'changed'),
      documentChange('docs/adr/0008-sort-tickets.md'),
      documentChange('layers/capture/docs/adr/0001-a-decision.md', 'deleted')
    ];
    const PATHS = DOCUMENTS.map(({ path }) => path);

    it.each([
      ['the current branch', {}, {}, []],
      [
        'a new branch',
        { branch: 'main' },
        { 'create branch': [switched()] },
        ['create branch']
      ],
      [
        'the branch of a draft',
        { branch: 'main', pullRequests: [draftWith()] },
        continued,
        ['continue branch']
      ]
    ])(
      'are committed once on %s, before the first ticket',
      async (_, changes, answers, branching) => {
        const { result, labels } = await launchWithScope(
          { ...uncommitted(...DOCUMENTS), ...changes },
          { ...answers, 'commit documents': [committed()] }
        );

        expect(labels.slice(0, 4 + branching.length)).toEqual([
          'read scope',
          ...branching,
          'install dependencies',
          'commit documents',
          'implement #75'
        ]);
        expect(
          labels.filter((label) => label === 'commit documents')
        ).toHaveLength(1);
        expect(result.status).toBe('ready');
      }
    );

    it('are all named to the agent, with the spec and the limits of the commit', async () => {
      const { asked } = await launchWithScope(uncommitted(...DOCUMENTS), {
        'commit documents': [committed()]
      });

      const [prompt] = promptsOf(asked, 'commit documents');
      expect(prompt!.split('\n')).toEqual(
        expect.arrayContaining(PATHS.map((path) => `- ${path}`))
      );
      expect(prompt).toContain('#74');
      expect(prompt).toContain('Commit only the paths below');
      expect(prompt).toContain('without a closing keyword');
      expect(prompt).toContain('Let the hooks run');
    });

    it.each([
      ['create branch', {}],
      ['continue branch', { pullRequests: [draftWith()] }]
    ])('are kept by the agent asked to %s', async (label, changes) => {
      const { asked } = await launchWithScope(
        { ...uncommitted(...DOCUMENTS), branch: 'main', ...changes },
        {
          [label]: [switched()],
          'commit documents': [committed()]
        }
      );

      expect(promptsOf(asked, label)[0]).toContain(
        'do not discard, stash or commit them'
      );
    });

    describe.each([
      ['create branch', 'stopped', {}],
      ['continue branch', 'draft', { pullRequests: [draftWith()] }]
    ])('and deleted when an agent is asked to %s', (label, status, changes) => {
      const DELETED = 'layers/capture/docs/adr/0001-a-decision.md';
      const launchFromMain = (answer: Answer) =>
        launchWithScope(
          { ...uncommitted(...DOCUMENTS), branch: 'main', ...changes },
          { [label]: [answer], 'commit documents': [committed()] }
        );

      it.each([
        ['', switched()],
        [
          ' and the switch has another problem',
          switched('spec-98', { problem: 'the branches diverged' })
        ]
      ])('stop the run when git wrote them back%s', async (_, answer) => {
        const { result, labels } = await launchFromMain({
          ...answer,
          restoredDocuments: [DELETED]
        });

        expect(labels).toEqual(['read scope', label]);
        expect(result.status).toBe(status);
        expect(JSON.stringify(result)).toContain(DELETED);
        expect(JSON.stringify(result)).toContain(answer.problem);
      });

      it('go on when only documents that were not deleted are on disk', async () => {
        const { result } = await launchFromMain(
          switched('feat/sort-tickets', { restoredDocuments: ['GLOSSARY.md'] })
        );

        expect(result.status).toBe('ready');
      });

      it('are named to that agent', async () => {
        const { asked } = await launchFromMain(switched());

        expect(promptsOf(asked, label)[0]!.split('\n')).toContain(
          `- ${DELETED}`
        );
      });
    });

    it('are committed before the final review when the draft finished every ticket', async () => {
      const { labels } = await launchWithScope(
        {
          ...uncommitted(...DOCUMENTS),
          pullRequests: [draft()]
        },
        { ...continued, 'commit documents': [committed()] }
      );

      expect(labels.slice(0, 5)).toEqual([
        'read scope',
        'continue branch',
        'install dependencies',
        'commit documents',
        'check branch'
      ]);
    });

    it('stay uncommitted when every ticket was already closed', async () => {
      const { result, labels } = await launchWithScope({
        ...uncommitted(...DOCUMENTS),
        tickets: [ticket(75, { open: false })]
      });

      expect(labels).toEqual(['read scope']);
      expect(kindsIn(result)).toEqual(['nothing-to-publish']);
    });

    it.each([
      ['next to other files', ['AGENTS.md', 'app/app.vue']],
      ['after a rename to another file', ['docs/sort-tickets.md']]
    ])('stop the run %s, and only the others are named', async (_, others) => {
      const documents = uncommitted(...DOCUMENTS);
      const { result, labels } = await launch(74, {
        'read scope': [
          withoutTickets({
            ...documents,
            uncommittedChanges: [...PATHS, ...others]
          })
        ]
      });

      expect(labels).toEqual(['read scope']);
      expect(result).toMatchObject({ status: 'needs-person' });
      expect(result.reasons).toEqual([
        {
          kind: 'uncommitted-changes',
          message: `Commit or discard first: ${others.join(', ')}`
        }
      ]);
    });

    it('stop the run when one was not compared with the spec', async () => {
      const { result, labels } = await launchWithScope({
        ...uncommitted(documentChange('GLOSSARY.md', 'changed')),
        uncommittedChanges: ['GLOSSARY.md', 'docs/adr/0008-sort-tickets.md']
      });

      expect(labels).toEqual(['read scope']);
      expect(result.reasons).toEqual([
        {
          kind: 'unread',
          message: expect.stringMatching(
            /^(?!.*GLOSSARY).*0008-sort-tickets\.md.*git restore --staged/
          )
        }
      ]);
    });

    describe.each([
      ['a new run', {}, {}, []],
      [
        'a continued draft',
        { pullRequests: [draftWith()] },
        continued,
        ['continue branch']
      ]
    ])('in %s', (_, changes, branching, branchLabels) => {
      it.each([
        [
          'the commit fails',
          [committed({ problem: 'lint-staged failed' })],
          /lint-staged failed/
        ],
        ['the agent returns nothing twice', [null, null], /commit documents/],
        [
          'some are still uncommitted',
          [committed({ uncommittedChanges: ['app/app.vue', 'GLOSSARY.md'] })],
          /^(?!.*app\.vue).*GLOSSARY\.md/
        ]
      ])(
        'stop it before the first ticket when %s',
        async (_, answers, expected) => {
          const { result, labels } = await launchWithScope(
            { ...uncommitted(...DOCUMENTS), ...changes },
            { ...branching, 'commit documents': answers }
          );

          expect(labels).toEqual([
            'read scope',
            ...branchLabels,
            'install dependencies',
            ...answers.map(() => 'commit documents')
          ]);
          expect(result).toMatchObject({
            status: branchLabels.length ? 'draft' : 'stopped',
            finished: [],
            reasons: [
              {
                kind: 'documents-not-committed',
                message: expect.stringMatching(expected)
              }
            ]
          });
        }
      );
    });

    it('are still a failure while a ticket is implemented', async () => {
      const { asked } = await launchWithScope(uncommitted(...DOCUMENTS), {
        'commit documents': [committed()],
        'implement #75': [implemented(), implemented()],
        'check #75': [
          checked({ uncommittedChanges: ['GLOSSARY.md'] }),
          checked()
        ]
      });

      expect(promptsOf(asked, 'implement #75')[1]).toContain(
        'Uncommitted changes: GLOSSARY.md'
      );
    });

    it('are still a failure in the final review', async () => {
      const { asked } = await launchWithScope(uncommitted(...DOCUMENTS), {
        'commit documents': [committed()],
        'check branch': [
          checked({ uncommittedChanges: ['GLOSSARY.md'] }),
          checked()
        ],
        'fix branch': [implemented()]
      });

      expect(promptsOf(asked, 'fix branch')[0]).toContain(
        'Uncommitted changes: GLOSSARY.md'
      );
    });
  });
});
