import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Pocket Ledger render failed:", error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return <main className="app-error-screen"><div className="app-error-card"><h1>We couldn’t load this screen</h1><p>Refresh Pocket Ledger to try again.</p><button onClick={() => window.location.reload()}>Refresh app</button><small>{this.state.error.message}</small></div></main>;
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode><AppErrorBoundary><App /></AppErrorBoundary></React.StrictMode>
);
