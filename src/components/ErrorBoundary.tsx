import { Component, type ReactNode } from 'react';

export class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error) { console.error('[Kinetic]', error); }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="screen">
        <div className="card stack" style={{ marginTop: 40 }}>
          <b>Something went wrong on this screen</b>
          <span className="muted" style={{ fontSize: 14 }}>Your data is safe. Try again, or go back to Home.</span>
          <code className="faint" style={{ fontSize: 12, overflowWrap: 'anywhere' }}>{this.state.error.message}</code>
          <div className="grid2">
            <button className="btn" onClick={() => this.setState({ error: null })}>Try again</button>
            <button className="btn primary" onClick={() => { location.hash = '#home'; location.reload(); }}>Home</button>
          </div>
        </div>
      </div>
    );
  }
}
