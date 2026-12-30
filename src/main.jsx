import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import './index.css'

class AppErrorBoundary extends React.Component {
  state = { hasError: false, errorMessage: '', componentStack: '' }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error instanceof Error ? error.message : 'Unknown rendering error',
    }
  }

  componentDidCatch(error, info) {
    console.error('The application could not render:', error, info.componentStack)
    this.setState({ componentStack: info.componentStack || '' })
  }

  render() {
    if (this.state.hasError) {
      return (
        <main className="app-error-screen" role="alert">
          <div className="app-error-card">
            <span aria-hidden="true">!</span>
            <h1>We couldn’t load this page</h1>
            <p>Please reload the app. If this keeps happening, contact the site administrator.</p>
            <details className="app-error-details" open>
              <summary>Technical details</summary>
              <code>{this.state.errorMessage}</code>
              {this.state.componentStack && <code>{this.state.componentStack}</code>}
            </details>
            <button type="button" onClick={() => window.location.reload()}>Reload app</button>
          </div>
        </main>
      )
    }

    return this.props.children
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </AppErrorBoundary>
  </React.StrictMode>,
)
