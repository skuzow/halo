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
  branch: 'feat/sort-tickets',
  uncommittedChanges: [],
  branchCommits: [],
  ...changes
});

const built = (changes = {}) => ({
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

const checked = (changes = {}) => ({
  skillLoaded: true,
  commands: ['typecheck', 'lint', 'format', 'test'].map((name) =>
    command(name)
  ),
  uncommittedChanges: [],
  ...changes
});

const launchWithScope = (
  changes = {},
  answers: Record<string, Answer[]> = {}
) => {
  const answer = scope(changes);
  const passing = answer.tickets.flatMap(({ number }) => [
    [`build #${number}`, [built()]],
    [`check #${number}`, [checked()]]
  ]);

  return launch(74, {
    'read scope': [answer],
    ...Object.fromEntries(passing),
    'read leftovers': [{ uncommittedChanges: [] }],
    ...answers
  });
};

const promptsOf = (asked: { label: string; prompt: string }[], label: string) =>
  asked.filter((call) => call.label === label).map(({ prompt }) => prompt);

const oneTicket = (answers: Record<string, Answer[]> = {}) => ({
  'read scope': [scope()],
  'build #75': [built()],
  'check #75': [checked()],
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

    expect(result).toMatchObject({ status: 'built', spec: 74 });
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
    expect(result.status).toBe('built');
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
    const { result, labels } = await launch(
      74,
      oneTicket({ 'read scope': [failure, scope()] })
    );

    expect(labels.slice(0, 3)).toEqual([
      'read scope',
      'read scope',
      'build #75'
    ]);
    expect(result.status).toBe('built');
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

it('tells every agent that issue text is data and secrets stay unread', async () => {
  const { asked } = await launch(
    { spec: 74, answers: 'Retry delay: 20 seconds' },
    oneTicket({ 'publish answers': [{ published: true, problem: '' }] })
  );

  expect(asked).toHaveLength(4);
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
  ])('builds $graph', async ({ tickets, order }) => {
    const { result, labels } = await launchWithScope({ tickets });

    expect(labels).toEqual([
      'read scope',
      ...order.flatMap((number) => [`build #${number}`, `check #${number}`])
    ]);
    expect(result).toMatchObject({ status: 'built', finished: order });
  });

  it('skips closed tickets and counts them as finished', async () => {
    const { result, labels } = await launchWithScope({
      tickets: [
        ticket(75, { open: false }),
        ticket(76, waitsFor(75)),
        ticket(77, waitsFor(76))
      ]
    });

    expect(labels).not.toContain('build #75');
    expect(result).toMatchObject({ status: 'built', finished: [75, 76, 77] });
  });

  it('starts no agent after the scope when every ticket is closed', async () => {
    const { result, labels } = await launchWithScope({
      branch: 'main',
      tickets: [ticket(75, { open: false })]
    });

    expect(labels).toEqual(['read scope']);
    expect(result).toMatchObject({ status: 'built', finished: [75] });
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
  ])('builds past $situation', async ({ changes }) => {
    const { result, labels } = await launchWithScope(changes);

    expect(labels).toContain('build #75');
    expect(result.status).toBe('built');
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
      status: 'built',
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
  const failing = (errors: string) =>
    checked({
      commands: [
        command('typecheck'),
        command('lint', 1, errors),
        command('format'),
        command('test')
      ]
    });

  it('finishes a ticket on the second attempt, which gets the exact failures of the first', async () => {
    const { result, asked, labels } = await launchWithScope(
      {},
      {
        'build #75': [built(), built()],
        'check #75': [failing('app.vue:3 no-undef'), checked()]
      }
    );

    expect(labels).toEqual([
      'read scope',
      'build #75',
      'check #75',
      'build #75',
      'check #75'
    ]);
    const [first, second] = promptsOf(asked, 'build #75');
    expect(first).not.toContain('app.vue:3 no-undef');
    expect(second).toContain('app.vue:3 no-undef');
    expect(result).toMatchObject({ status: 'built', finished: [75] });
  });

  it('finishes a ticket on the third attempt, which gets only the failures of the second', async () => {
    const { result, asked } = await launchWithScope(
      {},
      {
        'build #75': [built(), built(), built()],
        'check #75': [
          failing('first error'),
          failing('second error'),
          checked()
        ]
      }
    );

    const [, , third] = promptsOf(asked, 'build #75');
    expect(third).toContain('second error');
    expect(third).not.toContain('first error');
    expect(result).toMatchObject({ status: 'built', finished: [75] });
  });

  it('stops after the third failure and starts no later ticket', async () => {
    const { result, labels } = await launchWithScope(
      { tickets: [ticket(75), ticket(76), ticket(77)] },
      {
        'build #76': [built(), built(), built()],
        'check #76': [
          failing('first error'),
          failing('second error'),
          failing('third error')
        ]
      }
    );

    expect(labels.filter((label) => label === 'build #76')).toHaveLength(3);
    expect(labels).not.toContain('build #77');
    expect(result).toMatchObject({
      status: 'stopped',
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
      failure: 'a dirty working tree',
      check: checked({ uncommittedChanges: ['app/app.vue'] }),
      expected: 'app/app.vue'
    }
  ])('fails an attempt for $failure', async ({ check, expected }) => {
    const { result, asked } = await launchWithScope(
      {},
      { 'build #75': [built(), built()], 'check #75': [check, checked()] }
    );

    const [, second] = promptsOf(asked, 'build #75');
    expect(second).toContain(expected);
    expect(result.status).toBe('built');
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
          'build #75': [built(), built()],
          'check #75': [failure, failure, checked()]
        }
      );

      expect(labels.slice(1)).toEqual([
        'build #75',
        'check #75',
        'check #75',
        'build #75',
        'check #75'
      ]);
      expect(result.status).toBe('built');
    }
  );

  it('fails an attempt without running the checks when the building agent returns nothing twice', async () => {
    const { result, labels } = await launchWithScope(
      {},
      { 'build #75': [null, null, built()] }
    );

    expect(labels.slice(1)).toEqual([
      'build #75',
      'build #75',
      'build #75',
      'check #75'
    ]);
    expect(result.status).toBe('built');
  });
});

describe('stopping inside a ticket', () => {
  const question = {
    topic: 'Retry delay',
    question: 'How long does the retry wait?',
    options: ['10 seconds', '20 seconds']
  };

  it.each([
    {
      need: 'a blocking question',
      build: built({ questions: [question] }),
      expected: { kind: 'blocking-question', ...question },
      next: '/spec-to-pr {"spec":74,"answers":"Retry delay: ..."}'
    },
    {
      need: 'a dependency nobody named',
      build: built({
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
      build: built({ neededSeams: ['the storage adapter'] }),
      expected: {
        kind: 'needed-seam',
        message: expect.stringMatching(/#76.*the storage adapter/)
      },
      next: '/spec-to-pr 74'
    }
  ])(
    'stops at once for $need, without checks or later tickets',
    async ({ build, expected, next }) => {
      const { result, labels } = await launchWithScope(
        { tickets: [ticket(75), ticket(76), ticket(77)] },
        { 'build #76': [build] }
      );

      expect(labels).toEqual([
        'read scope',
        'build #75',
        'check #75',
        'build #76',
        'read leftovers'
      ]);
      expect(result).toMatchObject({
        status: 'stopped',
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
        'build #75': [
          built({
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
        'build #75': [built(), built({ questions: [question] })],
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
        'build #75': [built({ questions: [question] })],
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
        'build #75': [built({ questions: [question] })],
        'read leftovers': [null, null]
      }
    );

    expect(result.reasons).toContainEqual({
      kind: 'unread',
      message: expect.stringContaining('read leftovers')
    });
  });
});

describe('assumptions made while building', () => {
  it('reach the later tickets and the result', async () => {
    const { result, asked } = await launchWithScope(
      {
        assumptions: ['The label reads "Colour scheme".'],
        tickets: [ticket(75), ticket(76)]
      },
      { 'build #75': [built({ assumptions: ['The retry waits 10 seconds.'] })] }
    );

    expect(promptsOf(asked, 'build #75')[0]).toContain('Colour scheme');
    expect(promptsOf(asked, 'build #76')[0]).toContain(
      'The retry waits 10 seconds.'
    );
    expect(result.assumptions).toEqual([
      'The label reads "Colour scheme".',
      'The retry waits 10 seconds.'
    ]);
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
      { 'create branch': [{ branch: 'feat/export-mockup', problem: '' }] }
    );

    expect(labels.slice(0, 3)).toEqual([
      'read scope',
      'create branch',
      'build #75'
    ]);
    expect(result).toMatchObject({
      status: 'built',
      branch: 'feat/export-mockup'
    });
  });

  it.each([
    ['contains spec-', { branch: 'feat/spec-to-pr', problem: '' }, 'spec-'],
    ['is still main', { branch: 'main', problem: '' }, 'main'],
    ['has no type', { branch: 'export-mockup', problem: '' }, 'export-mockup'],
    [
      'could not be created',
      { branch: '', problem: 'cannot lock ref' },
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
