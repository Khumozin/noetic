import {
  DEFAULT_DELAY_MS,
  DEFAULT_MAX_ATTEMPTS,
  MAX_ATTEMPTS,
  MAX_DELAY_MS,
  responseMappingSchema,
  storedWorkflowSchema,
  storedWorkflowStepSchema,
  workflowStepTypeSchema,
} from './workflow.schema';

describe('workflow schemas', () => {
  describe('storedWorkflowStepSchema', () => {
    const step = { id: 's1', type: 'call-api' };

    it('should default responseMapping to empty for an older stored step', () => {
      expect(storedWorkflowStepSchema.parse(step).responseMapping).toEqual([]);
    });

    it('should keep a response mapping', () => {
      const responseMapping = [
        { id: 'm1', variable: 'who', path: 'user.name' },
      ];

      expect(
        storedWorkflowStepSchema.parse({ ...step, responseMapping })
          .responseMapping,
      ).toEqual(responseMapping);
    });

    it('should keep mappings of steps nested in a branch', () => {
      const parsed = storedWorkflowStepSchema.parse({
        id: 'c',
        type: 'conditional',
        thenSteps: [
          {
            ...step,
            responseMapping: [{ id: 'm', variable: 'v', path: 'a' }],
          },
        ],
      });

      expect(parsed.thenSteps[0].responseMapping).toHaveLength(1);
    });
  });

  describe('responseMappingSchema', () => {
    it('should accept a mapping', () => {
      expect(
        responseMappingSchema.safeParse({ id: 'm', variable: 'v', path: 'a.b' })
          .success,
      ).toBe(true);
    });

    it('should reject a mapping without a path', () => {
      expect(
        responseMappingSchema.safeParse({ id: 'm', variable: 'v' }).success,
      ).toBe(false);
    });
  });

  describe('stored trigger', () => {
    const workflow = { id: 'w', name: 'W', description: '' };

    it('should default endpointId to null for an older stored trigger', () => {
      const parsed = storedWorkflowSchema.parse({
        ...workflow,
        trigger: { type: 'page-enter', pageId: 'p1' },
      });

      expect(parsed.trigger).toEqual({
        type: 'page-enter',
        pageId: 'p1',
        endpointId: null,
      });
    });

    it.each(['api-success', 'api-error'])(
      'should keep the endpoint of a %s trigger',
      type => {
        const parsed = storedWorkflowSchema.parse({
          ...workflow,
          trigger: { type, pageId: null, endpointId: 'e1' },
        });

        expect(parsed.trigger).toMatchObject({ type, endpointId: 'e1' });
      },
    );

    it('should fall back to a manual trigger when none is stored', () => {
      expect(storedWorkflowSchema.parse(workflow).trigger).toEqual({
        type: 'manual',
        pageId: null,
        endpointId: null,
      });
    });

    it('should fall back to manual for an unknown trigger type', () => {
      expect(
        storedWorkflowSchema.parse({
          ...workflow,
          trigger: { type: 'on-moon-landing', pageId: null },
        }).trigger.type,
      ).toBe('manual');
    });
  });

  describe('delay and repeat settings', () => {
    it('should default delayMs and maxAttempts to null for an older step', () => {
      expect(
        storedWorkflowStepSchema.parse({ id: 's', type: 'call-api' }),
      ).toMatchObject({ delayMs: null, maxAttempts: null });
    });

    it('should keep them', () => {
      expect(
        storedWorkflowStepSchema.parse({
          id: 's',
          type: 'repeat-until',
          delayMs: 500,
          maxAttempts: 4,
        }),
      ).toMatchObject({ delayMs: 500, maxAttempts: 4 });
    });

    it('should repair values that are not numbers', () => {
      expect(
        storedWorkflowStepSchema.parse({
          id: 's',
          type: 'delay',
          delayMs: 'soon',
          maxAttempts: {},
        }),
      ).toMatchObject({ delayMs: null, maxAttempts: null });
    });

    it.each(['delay', 'refresh-data', 'repeat-until'])(
      'should know the %s step type',
      type => {
        expect(workflowStepTypeSchema.parse(type)).toBe(type);
      },
    );

    it('should keep the steps of a repeat-until', () => {
      const parsed = storedWorkflowStepSchema.parse({
        id: 's',
        type: 'repeat-until',
        thenSteps: [{ id: 'inner', type: 'call-api' }],
      });

      expect(parsed.thenSteps[0].responseMapping).toEqual([]);
    });

    it('should cap delays and tries at sensible limits', () => {
      expect(MAX_DELAY_MS).toBe(30_000);
      expect(MAX_ATTEMPTS).toBe(50);
      expect(DEFAULT_DELAY_MS).toBeLessThanOrEqual(MAX_DELAY_MS);
      expect(DEFAULT_MAX_ATTEMPTS).toBeLessThanOrEqual(MAX_ATTEMPTS);
    });
  });
});

describe('steps for apps that run on their own', () => {
  it.each(['copy-to-clipboard', 'reset-form'])(
    'should know the %s step type',
    type => {
      expect(workflowStepTypeSchema.parse(type)).toBe(type);
    },
  );

  it('should default passContext to false for an older stored step', () => {
    expect(
      storedWorkflowStepSchema.parse({ id: 's', type: 'show-dialog' }),
    ).toMatchObject({ passContext: false });
  });

  it('should keep passContext', () => {
    expect(
      storedWorkflowStepSchema.parse({
        id: 's',
        type: 'show-dialog',
        passContext: true,
      }),
    ).toMatchObject({
      passContext: true,
    });
  });

  it('should repair a passContext that is not true or false', () => {
    expect(
      storedWorkflowStepSchema.parse({
        id: 's',
        type: 'show-dialog',
        passContext: 'yes',
      }).passContext,
    ).toBe(false);
  });
});
