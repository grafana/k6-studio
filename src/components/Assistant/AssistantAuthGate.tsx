import { Button, Callout, Flex, Spinner, Text } from '@radix-ui/themes'
import { AlertTriangleIcon, LinkIcon, WandSparklesIcon } from 'lucide-react'
import { PropsWithChildren, ReactNode, useState } from 'react'

import { ExternalLink } from '@/components/ExternalLink'
import { GrafanaIcon } from '@/components/icons/GrafanaIcon'
import { GrafanaCloudSignIn } from '@/components/Profile/GrafanaCloudSignIn'
import { GrafanaLogo } from '@/components/Profile/GrafanaLogo'
import {
  invalidateAssistantAuthStatus,
  useAssistantAuthStatus,
  useAssistantSignIn,
} from '@/hooks/useAssistantAuth'
import { useStackHealth } from '@/hooks/useStackHealth'
import { UsageEventName } from '@/services/usageTracking/types'

import { CONNECT_COPY } from './connectCopy'
import { StackWakePrompt } from './StackWakePrompt'

interface AssistantAuthGateProps {
  /** Rendered once the user is signed in, connected, and the stack is ready. */
  children: ReactNode
  /** Called when the user finishes connecting to the assistant from this gate. */
  onConnected?: () => void
}

/**
 * Gates assistant features behind the Grafana Cloud sign-in, assistant
 * connection, and stack-health checks, walking the user through each step.
 */
export function AssistantAuthGate({
  children,
  onConnected,
}: AssistantAuthGateProps) {
  const { data: authStatus, isLoading } = useAssistantAuthStatus()
  const [isCloudSigningIn, setIsCloudSigningIn] = useState(false)
  const signIn = useAssistantSignIn()

  const connection = authStatus?.connection ?? 'disconnected'
  const isSignedIn = !!authStatus?.stackId
  const isConnected = connection === 'connected'
  const isAwaitingApproval = !isConnected && signIn.isPending

  const handleSignUpClick = () => {
    window.studio.app.trackEvent({
      event: UsageEventName.TestSetupWizardSignUpClicked,
    })
  }

  const handleConnect = () => {
    signIn.mutate(undefined, {
      onSuccess: (result) => {
        if (result.type === 'authenticated') {
          onConnected?.()
        }
      },
    })
  }

  if (isLoading) {
    return (
      <GateLayout>
        <GateSpinner label="Loading..." />
      </GateLayout>
    )
  }

  if (!isSignedIn && isCloudSigningIn) {
    return (
      <GateLayout>
        <GrafanaCloudSignIn
          onSignIn={() => {
            setIsCloudSigningIn(false)
            void invalidateAssistantAuthStatus()
          }}
          onAbort={() => setIsCloudSigningIn(false)}
        />
      </GateLayout>
    )
  }

  if (!isSignedIn) {
    return (
      <GateLayout>
        <GrafanaLogo />
        <GateHeading
          title="Sign in to continue"
          description="Guided setup uses the Grafana Assistant, which needs a Grafana Cloud account."
        />
        <Button
          size="3"
          css={{ width: '100%' }}
          onClick={() => setIsCloudSigningIn(true)}
        >
          <GrafanaIcon />
          Sign in to Grafana Cloud
        </Button>
        <ExternalLink
          size="2"
          href={`${GRAFANA_COM_URL}/auth/sign-up/create-user?pg=k6-studio&plcmt=test-config-wizard`}
          onClick={handleSignUpClick}
        >
          Create a free account
        </ExternalLink>
      </GateLayout>
    )
  }

  if (isAwaitingApproval) {
    return (
      <GateLayout>
        <GateSpinner label="Waiting for approval" />
        <Text size="2" color="gray">
          Finish signing in on the browser tab we opened, then come back to k6
          Studio.
        </Text>
        {signIn.verificationCode !== null && (
          <Text size="2" color="gray">
            Verification code{' '}
            <Text weight="bold">{signIn.verificationCode}</Text>
          </Text>
        )}
        <Button variant="ghost" onClick={signIn.cancel}>
          Cancel
        </Button>
      </GateLayout>
    )
  }

  if (!isConnected) {
    const { title, description, action } = CONNECT_COPY[connection]

    return (
      <GateLayout>
        <GateIcon />
        <GateHeading title={title} description={description} />
        <Button size="3" css={{ width: '100%' }} onClick={handleConnect}>
          <LinkIcon />
          {action}
        </Button>
        {signIn.error && (
          <Callout.Root color="red" size="1">
            <Callout.Icon>
              <AlertTriangleIcon size={16} />
            </Callout.Icon>
            <Callout.Text>{signIn.error.message}</Callout.Text>
          </Callout.Root>
        )}
      </GateLayout>
    )
  }

  return <StackHealthGate>{children}</StackHealthGate>
}

function StackHealthGate({ children }: PropsWithChildren) {
  const { isStackReady, captchaUrl } = useStackHealth(true)

  if (captchaUrl) {
    return (
      <GateLayout>
        <GrafanaLogo />
        <StackWakePrompt url={captchaUrl} />
      </GateLayout>
    )
  }

  if (!isStackReady) {
    return (
      <GateLayout>
        <GateSpinner label="Your Grafana instance is loading..." />
      </GateLayout>
    )
  }

  return children
}

/** Centers the gating message in the available space. */
function GateLayout({ children }: PropsWithChildren) {
  return (
    <Flex
      flexGrow="1"
      align="center"
      justify="center"
      p="6"
      css={{ minHeight: 0 }}
    >
      <Flex
        direction="column"
        align="center"
        gap="4"
        css={{ width: '100%', maxWidth: 360, textAlign: 'center' }}
      >
        {children}
      </Flex>
    </Flex>
  )
}

function GateIcon() {
  return (
    <Flex
      align="center"
      justify="center"
      css={{
        width: 48,
        height: 48,
        borderRadius: 'var(--radius-3)',
        backgroundColor: 'var(--orange-3)',
        color: 'var(--orange-11)',
      }}
    >
      <WandSparklesIcon size={24} />
    </Flex>
  )
}

function GateHeading({
  title,
  description,
}: {
  title: string
  description: string
}) {
  return (
    <Flex direction="column" gap="1">
      <Text size="3" weight="bold">
        {title}
      </Text>
      <Text size="2" color="gray">
        {description}
      </Text>
    </Flex>
  )
}

function GateSpinner({ label }: { label: string }) {
  return (
    <Flex align="center" gap="2">
      <Spinner />
      <Text size="2" color="gray">
        {label}
      </Text>
    </Flex>
  )
}
