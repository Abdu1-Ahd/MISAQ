import { Component, type ErrorInfo, type PropsWithChildren, type ReactNode } from 'react'
import { Button } from '../components'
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
        <main className="grid min-h-screen place-items-center px-4">
          <div className="flex max-w-[420px] flex-col items-center gap-4 text-center">
            <h1 className="text-xl font-extrabold text-primary">Something went wrong</h1>
            <p className="text-sm text-ink-muted">Your saved data is safe on this device. Reload to continue.</p>
            <Button onClick={() => window.location.reload()}>Reload</Button>
          </div>
        </main>
      )
    }
    return this.props.children
  }
}
