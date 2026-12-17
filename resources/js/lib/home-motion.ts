/**
 * Motion of the home page, loaded lazily after the first screen (use-home-motion.ts).
 *
 * One main move (task 14, docs/DESIGN-REGISTRY.md): excavation. Every `.dig` element is cut
 * out of the rock top down with clip-path: inset() when it scrolls in (strata.css). Before
 * this module runs nothing is hidden, so the page reads without it. Plates off screen get
 * data-off, which pauses their looping CSS animations. prefers-reduced-motion: nothing hides,
 * nothing loops (strata.css), this module only marks the page.
 */

type Cleanup = () => void;

export function startHomeMotion(): Cleanup {
    const root = document.documentElement;
    if (
        window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
        !('IntersectionObserver' in window)
    ) {
        return () => {};
    }

    const items = Array.from(
        document.querySelectorAll<HTMLElement>('main .dig'),
    );
    // whatever is already on screen stays as it is; only what is below gets dug out
    const fold = window.innerHeight;
    for (const el of items) {
        if (el.getBoundingClientRect().top > fold) {
            el.dataset.wait = '';
        }
    }
    root.dataset.dig = '';

    // IntersectionObserver sees the clipped box (zero high while waiting), so the check is by
    // getBoundingClientRect, which clip-path does not change: once per frame while scrolling.
    let waiting = items.filter((el) => el.dataset.wait !== undefined);
    let frame = 0;
    const check = () => {
        frame = 0;
        const line = window.innerHeight * 0.9;
        waiting = waiting.filter((el) => {
            if (el.getBoundingClientRect().top < line) {
                delete el.dataset.wait;
                el.dataset.dug = '';

                return false;
            }

            return true;
        });
        if (!waiting.length) {
            window.removeEventListener('scroll', onScroll);
        }
    };
    const onScroll = () => {
        if (!frame) {
            frame = requestAnimationFrame(check);
        }
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    check();

    const plates = Array.from(
        document.querySelectorAll<HTMLElement>('main .pl'),
    );
    const loops = new IntersectionObserver((entries) => {
        for (const entry of entries) {
            (entry.target as HTMLElement).toggleAttribute(
                'data-off',
                !entry.isIntersecting,
            );
        }
    });
    plates.forEach((el) => loops.observe(el));

    return () => {
        window.removeEventListener('scroll', onScroll);
        cancelAnimationFrame(frame);
        loops.disconnect();
        delete root.dataset.dig;
        items.forEach((el) => {
            delete el.dataset.wait;
        });
    };
}
