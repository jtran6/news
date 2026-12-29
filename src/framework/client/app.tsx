import { type ComponentType, type MouseEvent, StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Feature } from '../shared/feature.ts';
import { useWindowEvent } from './hooks.ts';

export type ClientFeature = { feature: Feature; Page: ComponentType };

export function defineClient(feature: Feature, Page: ComponentType): ClientFeature {
  return { feature, Page };
}

function App({ pages }: { pages: ClientFeature[] }) {
  const [path, setPath] = useState(window.location.pathname);
  useWindowEvent('popstate', () => {
    setPath(window.location.pathname);
  });

  const go = (event: MouseEvent, to: string) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey) return;
    event.preventDefault();
    window.history.pushState(null, '', to);
    setPath(to);
  };

  const current = path === '/' ? pages[0] : pages.find((page) => page.feature.path === path);
  return (
    <>
      <nav aria-label="Features">
        {pages.map(({ feature }) => (
          <a
            key={feature.name}
            href={feature.path}
            aria-current={feature === current?.feature ? 'page' : undefined}
            onClick={(event) => {
              go(event, feature.path);
            }}
          >
            {feature.title}
          </a>
        ))}
      </nav>
      <main>{current ? <current.Page /> : <h1>Page not found</h1>}</main>
    </>
  );
}

export function renderApp(pages: ClientFeature[]): void {
  const root = document.getElementById('root');
  if (!root) throw new Error('index.html has no #root element');
  createRoot(root).render(
    <StrictMode>
      <App pages={pages} />
    </StrictMode>,
  );
}
