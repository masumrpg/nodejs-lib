import { Component, type ErrorInfo, type ReactNode } from "react";
import { markScanIgnored } from "../utils/scan-ignore";

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback: (error: Error, reset: () => void) => ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

export class DevToolsErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // The HUD must never crash or spam the host application.
  }

  private reset = (): void => {
    this.setState({ error: null });
  };

  render(): ReactNode {
    markScanIgnored(this.props);
    if (this.state.error) {
      return this.props.fallback(this.state.error, this.reset);
    }
    return this.props.children;
  }
}
