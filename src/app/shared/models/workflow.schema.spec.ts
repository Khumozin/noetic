import {
  responseMappingSchema,
  storedWorkflowSchema,
  storedWorkflowStepSchema,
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
});
