import { type ClientFeature, renderApp } from '../framework/client/app.tsx';
import './style.css';

// Every feature folder with a client/index.tsx appears here by itself.
const found = import.meta.glob<{ default: ClientFeature }>('../features/*/client/index.tsx', { eager: true });

renderApp(Object.values(found).map((module) => module.default));
