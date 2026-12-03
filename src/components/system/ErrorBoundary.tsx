import { Component, type ErrorInfo, type ReactNode } from 'react'
import { Button } from '../ui/Button'
import { Card, CardContent, CardHeader, CardTitle } from '../ui/Card'

interface Props {
  children: ReactNode
  label?: string
}

interface State {
  error: Error | null
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[ErrorBoundary:${this.props.label ?? 'app'}]`, error, info.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children

    return (
      <div className="mx-auto max-w-xl p-6">
        <Card>
          <CardHeader>
            <CardTitle>Something went wrong</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <p className="text-sm text-[var(--color-text-secondary)]">
              {this.props.label ? `Area: ${this.props.label}. ` : null}
              The interface crashed instead of rendering a blank page. You can reload or return home.
            </p>
            <pre className="overflow-auto rounded-[16px] bg-[var(--color-error-bg)] p-3 text-xs text-[#8B3A3A]">
              {this.state.error.message}
            </pre>
            <div className="flex flex-wrap gap-2">
              <Button
                onClick={() => {
                  this.setState({ error: null })
                  window.location.hash = '#/teacher'
                  window.location.reload()
                }}
              >
                Reload Teacher Dashboard
              </Button>
              <Button variant="secondary" onClick={() => this.setState({ error: null })}>
                Try dismiss
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    )
  }
}
