import { Component, type ErrorInfo, type PropsWithChildren, type ReactNode } from 'react'
import { Button, StatusScreen } from '../components'
import { reportCrash } from '../core/errors/crashReport'

interface ErrorBoundaryState { hasError: boolean }

export class ErrorBoundary extends Component<PropsWithChildren, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[MISAQ] Unhandled render error:', error, info.componentStack)
    void reportCrash(error)
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <StatusScreen
          title="This didn’t load"
          message="Your records are safe. Try again in a moment."
          action={
            <>
              <Button className="w-full" onClick={() => window.location.reload()}>Try again</Button>
              <Button variant="tonal" className="w-full" onClick={() => window.location.assign('/dashboard')}>Go home</Button>
            </>
          }
        />
      )
    }
    return this.props.children
  }
}
