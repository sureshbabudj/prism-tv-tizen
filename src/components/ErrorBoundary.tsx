import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  errorMessage: string | null;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { errorMessage: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { errorMessage: error.message || 'Unexpected render error' };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Prism render error:', error, info);
  }

  render() {
    if (this.state.errorMessage) {
      return (
        <div
          style={{
            width: '100vw',
            height: '100vh',
            backgroundColor: '#08090d',
            color: '#f5f5f7',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '64px',
            fontFamily: 'sans-serif',
            textAlign: 'center',
          }}
        >
          <h1 style={{ fontSize: '36px', marginBottom: '16px' }}>
            Prism TV Startup Error
          </h1>
          <p style={{ fontSize: '20px', color: '#a1a1aa', maxWidth: '900px' }}>
            {this.state.errorMessage}
          </p>
        </div>
      );
    }
    return this.props.children;
  }
}
