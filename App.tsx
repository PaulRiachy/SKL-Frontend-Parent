/**
 * SKL Parent app root (C08): providers, session and navigation come from @skl/shared (ARCHITECTURE §4–5).
 *
 * @format
 */
import { AppRoot } from '@skl/shared/index';
import { APP_ROLE, APP_VERSION } from './src/config';
import { ParentDrawer } from './src/navigation/ParentDrawer';

function App() {
  return <AppRoot role={APP_ROLE} drawer={ParentDrawer} appVersion={APP_VERSION} />;
}

export default App;
