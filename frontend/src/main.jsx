import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "./styles.css";
import "./dark-theme.css";
import "./floating-actions.css";
import "./profile-photo.css";
import "./statistics-details.css";
import "./overview-period.css";
import "./preferences.css";

if (import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch(error => console.error("Track Expense offline setup failed:", error));
  }, { once: true });
}

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error("Track Expense render failed:", error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return <main className="app-error-screen"><div className="app-error-card"><h1>We couldn’t load this screen</h1><p>Refresh Track Expense to try again.</p><button onClick={() => window.location.reload()}>Refresh app</button><small>{this.state.error.message}</small></div></main>;
    }
    return this.props.children;
  }
}

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode><AppErrorBoundary><App /></AppErrorBoundary></React.StrictMode>
);
