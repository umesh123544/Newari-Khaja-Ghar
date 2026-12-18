import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected error occurred.',
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('App ErrorBoundary caught:', error, info);
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#090d16] p-6 text-[#f8fafc]">
          <div className="w-full max-w-md rounded-2xl border-2 border-amber-500/75 bg-[#121827] p-6 text-center shadow-2xl">
            <h2 className="text-xl font-black text-amber-300">केही समस्या आयो · App Recovery</h2>
            <p className="mt-2 text-xs text-slate-300 break-words">
              {this.state.message.startsWith('{')
                ? 'Database permission or connection error. Please sign in again or retry.'
                : this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#1c1008] font-extrabold text-sm cursor-pointer"
            >
              🔄 पेज रिफ्रेस गर्नुहोस् · Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
