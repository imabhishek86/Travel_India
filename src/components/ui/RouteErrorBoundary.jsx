import React, { Component } from 'react';
import {
  createInitialErrorBoundaryState,
  resolveErrorBoundaryDerivedState,
} from '../../utils/errorBoundaryState';

class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = createInitialErrorBoundaryState(props.resetKey);
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  static getDerivedStateFromProps(nextProps, prevState) {
    return resolveErrorBoundaryDerivedState(nextProps, prevState);
  }

  componentDidCatch(error) {
    // Log error type cleanly without exposing sensitive payloads or stacks to the UI
    console.error('[RouteErrorBoundary]', error?.name || 'RenderError');
  }

  handleRetry = () => {
    this.setState((prev) => ({
      hasError: false,
      retryAttempt: prev.retryAttempt + 1,
    }));
  };

  handleReturnHome = () => {
    this.setState({ hasError: false, retryAttempt: 0 });
    if (typeof this.props.onReturnHome === 'function') {
      this.props.onReturnHome();
    } else if (typeof window !== 'undefined') {
      window.location.assign('/');
    }
  };

  render() {
    if (this.state.hasError) {
      const title = this.props.title || 'Unable to load this view';
      const description =
        this.props.description ||
        'A temporary issue prevented this page from rendering. You can try again or return to the Home page.';

      return (
        <div
          className="flex-grow flex items-center justify-center min-h-[55vh] bg-[#F8F6F1] text-[#292521] px-4 py-10"
          role="alert"
        >
          <div className="max-w-md w-full bg-white border border-[#E9E3D9] rounded-2xl p-6 text-center shadow-xs space-y-4">
            <div className="w-11 h-11 rounded-full bg-orange-50 border border-orange-200/80 text-[#D93608] flex items-center justify-center mx-auto">
              <svg
                className="w-5 h-5"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                strokeWidth={2}
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"
                />
              </svg>
            </div>
            <div className="space-y-1.5">
              <h2 className="font-serif font-bold text-xl text-[#292521]">{title}</h2>
              <p className="text-sm text-stone-600 leading-relaxed">{description}</p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={this.handleRetry}
                className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#E64A19] to-[#C92D00] hover:from-[#D93608] hover:to-[#B52800] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608] focus-visible:ring-offset-2"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={this.handleReturnHome}
                className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl text-sm font-semibold text-[#292521] bg-[#F8F6F1] border border-[#E9E3D9] hover:border-[#D93608]/45 hover:bg-orange-50/50 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D93608] focus-visible:ring-offset-2"
              >
                Return Home
              </button>
            </div>
          </div>
        </div>
      );
    }

    return <React.Fragment key={this.state.retryAttempt}>{this.props.children}</React.Fragment>;
  }
}

export default RouteErrorBoundary;
