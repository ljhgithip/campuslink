import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

/**
 * 渲染异常兜底：只捕获子树在渲染 / 生命周期阶段抛出的异常。
 * 异步回调、事件处理器、定时器里的错误不会被这里捕获，仍由原有逻辑处理。
 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[campuslink] 渲染异常', error, errorInfo);
  }

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="flex min-h-screen items-center justify-center bg-gray-50 p-4">
        <div className="w-full max-w-sm rounded-2xl bg-white p-6 text-center shadow-sm ring-1 ring-gray-100">
          <span className="mb-2 block text-3xl">🛠️</span>
          <h1 className="text-base font-semibold text-gray-800">页面出了点问题</h1>
          <p className="mt-1.5 text-xs leading-5 text-gray-400">
            渲染过程中发生异常，演示数据仍保存在本机浏览器。点下方按钮刷新即可重试。
          </p>
          <button
            type="button"
            onClick={this.handleReload}
            className="mt-4 w-full rounded-xl bg-blue-600 py-2.5 text-sm font-semibold text-white"
          >
            点此刷新
          </button>
        </div>
      </div>
    );
  }
}
