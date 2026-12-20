import { Component, type ReactNode } from 'react'

interface Props {
  fallback: ReactNode
  children: ReactNode
}

/** Catches render errors (e.g. WebGL context failures) and shows a fallback. */
export class ErrorBoundary extends Component<Props, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: unknown) {
    console.warn('[ThreeKeys] falling back after error:', error)
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
