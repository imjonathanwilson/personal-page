"use client";

import { Component } from "react";
import type { ErrorInfo, ReactNode } from "react";
import styles from "./AdventureConsole.module.css";

type Props = { children: ReactNode; onRetry: () => void };
type BoundaryState = { failed: boolean };

// Keeps a game failure (chunk load error, engine bug) inside the console instead of the whole page.
export default class AdventureErrorBoundary extends Component<
  Props,
  BoundaryState
> {
  state: BoundaryState = { failed: false };

  static getDerivedStateFromError(): BoundaryState {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Lanternfall failed", error, info.componentStack);
  }

  private retry = () => {
    this.setState({ failed: false });
    this.props.onRetry();
  };

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className={styles.error} role="alert" data-testid="adventure-error">
        <p>The game failed to load.</p>
        <button type="button" className={styles.retry} onClick={this.retry}>
          Try again
        </button>
      </div>
    );
  }
}
