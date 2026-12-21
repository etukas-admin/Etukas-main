import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, Home, RefreshCw } from "lucide-react";

type ErrorBoundaryProps = {
  children: ReactNode;
};

type ErrorBoundaryState = {
  hasError: boolean;
  errorMessage: string | null;
};

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: null
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || "An unexpected error occurred."
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[ErrorBoundary] Uncaught render error:", error, info.componentStack);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleGoHome = () => {
    this.setState({ hasError: false, errorMessage: null });
    window.location.assign("/");
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <main className="flex min-h-screen items-center justify-center bg-gray-50 px-4 py-12">
        <div className="w-full max-w-md rounded-3xl border border-gray-200 bg-white p-6 text-center shadow-sm sm:p-8">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-etukas-pink text-etukas-red">
            <AlertTriangle size={28} />
          </div>
          <h1 className="mt-4 text-xl font-extrabold text-etukas-black">
            Something went wrong
          </h1>
          <p className="mt-1.5 text-xs leading-relaxed text-gray-600 sm:text-sm">
            We hit an unexpected issue while displaying this screen. Please reload the page or return to the homepage.
          </p>
          {this.state.errorMessage ? (
            <p className="mt-3 rounded-xl border border-gray-100 bg-gray-50 px-3 py-2 font-mono text-[11px] text-gray-500 break-words">
              {this.state.errorMessage}
            </p>
          ) : null}
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-etukas-red px-4 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-red-700"
            >
              <RefreshCw size={16} />
              <span>Reload Page</span>
            </button>
            <button
              type="button"
              onClick={this.handleGoHome}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-bold text-etukas-black transition hover:bg-gray-50"
            >
              <Home size={16} />
              <span>Go to Home</span>
            </button>
          </div>
        </div>
      </main>
    );
  }
}
