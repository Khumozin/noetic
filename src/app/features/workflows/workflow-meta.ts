import {
  ConditionOperator,
  conditionOperatorSchema,
  WorkflowCondition,
  WorkflowStepType,
  workflowStepTypeSchema,
  WorkflowTriggerType,
  workflowTriggerTypeSchema,
} from '../../shared/models/workflow.schema';

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export interface StepTypeOption {
  value: WorkflowStepType;
  label: string;
}

export function stepTypeLabel(value: WorkflowStepType): string {
  return capitalize(value.replaceAll('-', ' '));
}

// derived from the schema so a new step type only needs adding there
export const STEP_TYPES: StepTypeOption[] = workflowStepTypeSchema.options.map(
  value => ({ value, label: stepTypeLabel(value) }),
);

// a conditional step's branches can't themselves branch
export const BRANCH_STEP_TYPES: StepTypeOption[] = STEP_TYPES.filter(
  t => t.value !== 'conditional' && t.value !== 'repeat-until',
);

export const STEP_ICONS: Record<WorkflowStepType, string> = {
  'call-api': 'lucideServer',
  navigate: 'lucideArrowRight',
  'show-dialog': 'lucideAppWindow',
  'show-toast': 'lucideBell',
  conditional: 'lucideGitBranch',
  'set-variable': 'lucidePencil',
  delay: 'lucideTimer',
  'refresh-data': 'lucideRefreshCw',
  'repeat-until': 'lucideRepeat',
  'copy-to-clipboard': 'lucideCopy',
  'reset-form': 'lucideEraser',
  'set-field': 'lucideTextCursorInput',
};

export function operatorLabel(value: ConditionOperator): string {
  switch (value) {
    case 'eq':
      return 'Equals';
    case 'neq':
      return 'Not equals';
    case 'gt':
      return 'Greater than';
    case 'lt':
      return 'Less than';
    case 'truthy':
      return 'Is truthy';
    case 'falsy':
      return 'Is falsy';
  }
}

export const OPERATORS: { value: ConditionOperator; label: string }[] =
  conditionOperatorSchema.options.map(value => ({
    value,
    label: operatorLabel(value),
  }));

/** Operators that compare against nothing, so the value input is hidden. */
export const UNARY_OPERATORS: readonly ConditionOperator[] = [
  'truthy',
  'falsy',
];

export function triggerTypeLabel(value: WorkflowTriggerType): string {
  // "api" is an acronym: "API success", not "Api success"
  return capitalize(value.replace('-', ' ')).replace(/^Api\b/, 'API');
}

// derived from the schema so a new trigger type only needs adding there
export const TRIGGER_TYPES: { value: WorkflowTriggerType; label: string }[] =
  workflowTriggerTypeSchema.options.map(value => ({
    value,
    label: triggerTypeLabel(value),
  }));

const OPERATOR_SYMBOLS: Record<ConditionOperator, string> = {
  eq: '==',
  neq: '!=',
  gt: '>',
  lt: '<',
  truthy: 'is truthy',
  falsy: 'is falsy',
};

/** One-line description of a condition, e.g. `role == admin`. */
export function conditionSummary(condition: WorkflowCondition | null): string {
  if (!condition || !condition.variable) return 'No condition set';
  const operator = OPERATOR_SYMBOLS[condition.operator];
  if (UNARY_OPERATORS.includes(condition.operator)) {
    return `${condition.variable} ${operator}`;
  }
  return `${condition.variable} ${operator} ${condition.value}`;
}

/** A delay as people say it: `500 ms`, `2 s`, `1.5 s`. */
export function formatDuration(ms: number): string {
  return ms < 1000 ? `${ms} ms` : `${Math.round(ms / 100) / 10} s`;
}
