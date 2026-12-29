import { describe, expect, it } from 'vitest'

import { classifyError } from './classifyError'

describe('classifyError', () => {
  describe('auth errors', () => {
    it.each([
      'Not authenticated with Grafana Assistant. Please connect to Grafana Assistant first.',
      'Assistant refresh token has expired. Please re-authenticate with Grafana Assistant.',
      'Assistant token refresh failed (400): invalid_grant',
      'Assistant token refresh failed (401): Unauthorized',
      'A2A request failed (401): Unauthorized',
      'A2A request failed (403): Forbidden',
      'Failed to send remote tool response (401): Unauthorized',
    ])('classifies "%s" as auth-expired', (message) => {
      expect(classifyError(message).category).toBe('auth-expired')
    })

    it.each([
      'A2A request failed (500): Internal server error',
      'Assistant token refresh failed (500): Internal server error',
      // The server's own words must not decide whether the session is over.
      'Assistant token refresh failed (503): could not refresh token',
    ])('classifies "%s" as unknown', (message) => {
      expect(classifyError(message).category).toBe('unknown')
    })
  })

  describe('context exceeded errors', () => {
    it.each([
      'prompt is too long: 213329 tokens > 200000 maximum',
      'Execution failed to complete: LLM streaming failed | stopping_reason=context_window_exceeded',
    ])('classifies "%s" as context-exceeded', (message) => {
      expect(classifyError(message).category).toBe('context-exceeded')
    })
  })

  describe('quota errors', () => {
    it.each([
      'Monthly prompt limit of 10 reached for your account.',
      'Anthropic quota exceeded',
    ])('classifies "%s" as quota-exceeded', (message) => {
      expect(classifyError(message).category).toBe('quota-exceeded')
    })
  })

  describe('network errors', () => {
    it.each(['Failed to fetch', 'fetch failed'])(
      'classifies "%s" as network',
      (message) => {
        expect(classifyError(message).category).toBe('network')
      }
    )
  })

  describe('generic errors', () => {
    it('classifies unknown error as unknown', () => {
      const result = classifyError('Something unexpected happened')
      expect(result.category).toBe('unknown')
    })

    it('includes original message in result', () => {
      const result = classifyError('Something unexpected happened')
      expect(result.message).toBe('Something unexpected happened')
    })
  })
})
