import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected display error',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[VT BuildOS ErrorBoundary]', error, info.componentStack);
  }

  handleRecover = () => {
    this.setState({ hasError: false, message: '' });
  };

  handleHardReset = () => {
    try {
      window.localStorage.removeItem('vt_workspace_mode');
      window.location.href = '/';
    } catch {
      window.location.reload();
    }
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div
        className="min-h-screen vt-arch-grid flex items-center justify-center p-6"
        role="alert"
      >
        <div className="vt-surface max-w-md w-full rounded-3xl p-8 text-center space-y-5">
          <div
            className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center"
            style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)', color: 'var(--vt-danger)' }}
          >
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
              <path d="M12 9v4M12 17h.01" />
            </svg>
          </div>

          <div className="space-y-2">
            <h1 className="vt-display text-2xl font-medium" style={{ color: 'var(--vt-ink)' }}>
              Something paused this screen.
            </h1>
            <p className="text-xs leading-relaxed" style={{ color: 'var(--vt-muted)' }}>
              Your saved attendance and stock records are safe on this device. Tap below to resume cleanly.
            </p>
            {this.state.message && (
              <div
                className="vt-num text-[11px] rounded-xl px-3 py-2 break-words"
                style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)', color: 'var(--vt-muted)' }}
              >
                {this.state.message}
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={this.handleRecover}
              className="vt-tactile min-h-[48px] rounded-xl text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
            >
              Try Again
            </button>
            <button
              type="button"
              onClick={this.handleHardReset}
              className="vt-tactile min-h-[48px] rounded-xl text-xs font-medium cursor-pointer border"
              style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
            >
              Go Home
            </button>
          </div>
        </div>
      </div>
    );
  }
}
