import { BrowserRouter } from 'react-router-dom'
import { AppRouter } from './app/AppRouter'
import { Providers } from './app/providers'
import { ToastProvider } from './components'
import { ErrorBoundary } from './app/ErrorBoundary'

export default function App() {
  return (
    <ErrorBoundary>
      <Providers>
        <ToastProvider>
          <BrowserRouter>
            <AppRouter />
          </BrowserRouter>
        </ToastProvider>
      </Providers>
    </ErrorBoundary>
  )
}
