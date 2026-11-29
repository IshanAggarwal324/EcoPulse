import React from 'react';
import { AlertCircle, RefreshCw } from 'lucide-react';
import { logClientError } from '../utils/clientLogger';

const isDev = import.meta.env.DEV;

export default class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    logClientError('AppErrorBoundary', error, { componentStack: info?.componentStack });
  }

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (this.state.error) {
      return (
        <div className="min-h-[100dvh] flex flex-col items-center justify-center bg-bg px-4 gap-4">
          <AlertCircle className="h-12 w-12 text-danger-text" />
          <h1 className="text-xl font-semibold text-fg">Something went wrong</h1>
          <p className="text-muted text-sm text-center max-w-md">
            {isDev
              ? (this.state.error?.message || 'An unexpected error stopped the app.')
              : 'An unexpected error stopped the app. Please reload the page or try again later.'}
          </p>
          <button
            type="button"
            onClick={this.handleReload}
            className="btn btn-primary"
          >
            <RefreshCw size={16} />
            Reload page
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
