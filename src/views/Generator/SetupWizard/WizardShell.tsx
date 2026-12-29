import { Flex } from '@radix-ui/themes'

import { AssistantAuthGate } from '@/components/Assistant/AssistantAuthGate'
import { OnSaveEvent } from '@/hooks/useSaveFile'
import { ScriptPreview } from '@/hooks/useScriptPreview'

import { useSetupWizard } from './state/SetupWizardContext'
import { WizardStep } from './state/types'
import { Stepper } from './Stepper'
import { AutocorrelationStep } from './steps/AutocorrelationStep/AutocorrelationStep'
import { HostsStep } from './steps/HostsStep/HostsStep'
import { ParameterizationStep } from './steps/ParameterizationStep/ParameterizationStep'
import { RunTestStep } from './steps/RunTestStep/RunTestStep'
import { ThresholdsStep } from './steps/ThresholdsStep/ThresholdsStep'

interface ActiveStepProps extends Omit<WizardShellProps, 'onComplete'> {
  stepId: WizardStep
  onComplete: () => void
}

function ActiveStep({
  stepId,
  script,
  scriptName,
  onSaveGenerator,
  onComplete,
}: ActiveStepProps) {
  switch (stepId) {
    case 'hosts':
      return <HostsStep />
    case 'autocorrelation':
      return <AutocorrelationStep />
    case 'parameterization':
      return <ParameterizationStep />
    case 'thresholds':
      return <ThresholdsStep />
    case 'runTest':
      return (
        <RunTestStep
          script={script}
          scriptName={scriptName}
          onSave={onSaveGenerator}
          onComplete={onComplete}
        />
      )
  }
}

interface WizardShellProps {
  script: ScriptPreview
  scriptName: string
  onSaveGenerator: () => Promise<OnSaveEvent | undefined>
  onComplete: () => void
}

export function WizardShell(props: WizardShellProps) {
  const { state, dispatch } = useSetupWizard()
  const { activeStep } = state

  // Reconnecting is the user's go-ahead to continue, so an interrupted step
  // goes back to its auto-start instead of asking them to run it again.
  const handleConnected = () => {
    if (state.steps[activeStep].status === 'aborted') {
      dispatch({ type: 'stepRunReset', stepId: activeStep })
    }
  }

  const step = <ActiveStep stepId={activeStep} {...props} />

  return (
    <Flex direction="column" flexGrow="1" css={{ minHeight: 0 }}>
      <Stepper />
      <Flex direction="column" flexGrow="1" css={{ minWidth: 0, minHeight: 0 }}>
        {/* The agent steps need the assistant; the gate (cloud sign-in,
            assistant connection, stack health) runs here so it is only hit
            after the user commits to guided setup. The run-test step talks to
            the cloud directly and does not need it. */}
        {activeStep === 'runTest' ? (
          step
        ) : (
          <AssistantAuthGate onConnected={handleConnected}>
            {step}
          </AssistantAuthGate>
        )}
      </Flex>
    </Flex>
  )
}
