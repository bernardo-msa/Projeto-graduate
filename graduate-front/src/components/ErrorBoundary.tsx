import { Component, type ErrorInfo, type ReactNode } from 'react';

type Props = {
  children: ReactNode;
  label?: string;
  resetKey?: unknown;
};
type State = { error: Error | null };

/**
 * Isola erros de renderização, conforme o padrão CInCoders React.
 * Não intercepta rejeições de fetch nem erros em handlers de eventos.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`Graduate: erro de renderização (${this.props.label ?? 'app'})`, error, info);
  }

  componentDidUpdate(previous: Props) {
    if (this.state.error && previous.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div role="alert" className="card spaced">
        <h2>Não foi possível exibir esta tela</h2>
        <p className="muted">Ocorreu um erro inesperado na interface.</p>
        <button className="btn primary" onClick={() => this.setState({ error: null })}>
          Tentar novamente
        </button>
      </div>
    );
  }
}
