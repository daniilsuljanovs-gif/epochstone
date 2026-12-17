import { useEffect, useRef, useState } from 'react';

type MotionModule = typeof import('@/lib/home-motion');

/**
 * Resolves when the first screen is complete: the page has loaded and the hero picture
 * (the image with fetchpriority="high", the LCP element) has arrived. The page renders
 * on the client, so `load` alone can fire before that picture is even requested.
 * Gives up waiting after 8 s.
 */
function firstScreenLoaded(timers: number[]): Promise<void> {
    const page =
        document.readyState === 'complete'
            ? Promise.resolve()
            : new Promise<void>((resolve) =>
                  window.addEventListener('load', () => resolve(), {
                      once: true,
                  }),
              );
    const poster = document.querySelector<HTMLImageElement>(
        'img[fetchpriority="high"]',
    );
    const picture =
        !poster || poster.complete
            ? Promise.resolve()
            : new Promise<void>((resolve) => {
                  poster.addEventListener('load', () => resolve(), {
                      once: true,
                  });
                  poster.addEventListener('error', () => resolve(), {
                      once: true,
                  });
              });
    const cap = new Promise<void>((resolve) => {
        timers.push(window.setTimeout(resolve, 8000));
    });

    return Promise.race([Promise.all([page, picture]).then(() => {}), cap]);
}

/**
 * Loads the home page motion (its own JS and CSS chunk) after the first screen, when the
 * browser is idle, so nothing competes with the hero picture.
 * Returns true once loaded, so decorations that need it (hero depth layers, the pictures
 * of the "How to play" scene, the page sprite) can be rendered; the module is started after
 * that render and stopped when the page is left.
 */
export function useHomeMotion(): boolean {
    const [ready, setReady] = useState(false);
    const module = useRef<MotionModule | null>(null);

    useEffect(() => {
        let cancelled = false;
        let idle = 0;
        const timers: number[] = [];
        const load = () => {
            void import('@/lib/home-motion').then((loaded) => {
                if (!cancelled) {
                    module.current = loaded;
                    setReady(true);
                }
            });
        };

        void firstScreenLoaded(timers).then(() => {
            if (cancelled) {
                return;
            }
            if ('requestIdleCallback' in window) {
                idle = window.requestIdleCallback(load, { timeout: 1200 });
            } else {
                timers.push((window as Window).setTimeout(load, 150));
            }
        });

        return () => {
            cancelled = true;
            timers.forEach((timer) => window.clearTimeout(timer));
            if (idle && 'cancelIdleCallback' in window) {
                window.cancelIdleCallback(idle);
            }
        };
    }, []);

    useEffect(() => {
        if (!ready || !module.current) {
            return;
        }

        return module.current.startHomeMotion();
    }, [ready]);

    return ready;
}
