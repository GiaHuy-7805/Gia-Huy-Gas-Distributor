import { DesignSystemPage } from './features/design-system/pages/DesignSystemPage'

/**
 * Step 1 intentionally exposes only the design-system preview.
 * React Router and application routes will be introduced in Step 2.
 */
function App() {
  return <DesignSystemPage />
}

export default App
