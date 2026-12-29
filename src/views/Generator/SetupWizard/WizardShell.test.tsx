import { Theme } from '@radix-ui/themes'
import { render, screen } from '@testing-library/react'
import { userEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { initialWizardState } from './state/reducer'
import { SetupWizardProvider, useSetupWizard } from './state/SetupWizardContext'
import { WizardStep, StepState, WizardState } from './state/types'
import { WizardShell } from './WizardShell'

vi.mock('@/components/Assistant/AssistantAuthGate', () => ({
  AssistantAuthGate: ({ onConnected }: { onConnected?: () => void }) => (
    <div data-testid="auth-gate">
      <button type="button" onClick={onConnected}>
        finish-connecting
      </button>
    </div>
  ),
}))

vi.mock('./steps/HostsStep/HostsStep', () => ({
  HostsStep: () => <div data-testid="hosts-step" />,
}))
vi.mock('./steps/RunTestStep/RunTestStep', () => ({
  RunTestStep: () => <div data-testid="run-test-step" />,
}))

const shellProps = {
  script: { valid: true, preview: '' } as const,
  scriptName: 'test.k6g',
  onSaveGenerator: vi.fn(),
  onComplete: vi.fn(),
}

function completed(): StepState {
  return {
    status: 'completed',
    result: { step: 'hosts', suggestions: [] },
    log: [],
    summary: 'done',
  }
}

function StateProbe() {
  const { state } = useSetupWizard()

  return <div data-testid="hosts-status">{state.steps.hosts.status}</div>
}

function renderShell(
  activeStep: WizardStep,
  completedSteps: WizardStep[] = [],
  stepStates: Partial<WizardState['steps']> = {}
) {
  const state: WizardState = {
    ...initialWizardState,
    screen: 'wizard',
    activeStep,
    steps: completedSteps.reduce(
      (steps, step) => ({ ...steps, [step]: completed() }),
      { ...initialWizardState.steps, ...stepStates }
    ),
  }

  return render(
    <Theme>
      <SetupWizardProvider initialState={state}>
        <WizardShell {...shellProps} />
        <StateProbe />
      </SetupWizardProvider>
    </Theme>
  )
}

beforeEach(() => {
  vi.clearAllMocks()
})

describe('WizardShell', () => {
  it('gates agent steps behind the assistant auth gate', () => {
    renderShell('hosts')

    expect(screen.getByTestId('auth-gate')).toBeDefined()
    expect(screen.queryByTestId('hosts-step')).toBeNull()
  })

  it('does not gate the run test step', () => {
    renderShell('runTest', [
      'hosts',
      'autocorrelation',
      'parameterization',
      'thresholds',
    ])

    expect(screen.getByTestId('run-test-step')).toBeDefined()
    expect(screen.queryByTestId('auth-gate')).toBeNull()
  })
  it('sends an interrupted step back to its auto-start once reconnected', async () => {
    renderShell('hosts', [], { hosts: { status: 'aborted' } })

    await userEvent.click(
      screen.getByRole('button', { name: 'finish-connecting' })
    )

    expect(screen.getByTestId('hosts-status').textContent).toBe('not-started')
  })

  it('keeps a completed step when the user reconnects', async () => {
    renderShell('hosts', ['hosts'])

    await userEvent.click(
      screen.getByRole('button', { name: 'finish-connecting' })
    )

    expect(screen.getByTestId('hosts-status').textContent).toBe('completed')
  })
})
