import { Link, usePage } from '@inertiajs/react';
import { lazy, Suspense } from 'react';
import PageHead from '@/components/page-head';
import type { BoardRow, GameState } from '@/game/epochstone/types';

// The game is loaded only on /play.
const EpochGame = lazy(() => import('@/game/epochstone/EpochGame'));

/**
 * Shown while the game code arrives: the stone with its seam glowing, a bar running under it and
 * the shape of the panels around it (three columns on a desktop, tabs on a phone), so the screen
 * does not jump when the game takes its place.
 */
function GameLoader() {
    return (
        <div
            className="gl md:rounded-xl md:border md:border-edge"
            data-test="game-loading"
            role="status"
            aria-live="polite"
        >
            <div className="gl-side" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
            </div>
            <div className="gl-mid">
                <div className="gl-stone" aria-hidden="true">
                    <img
                        src="/img/hero/stone-480.webp"
                        alt=""
                        width={480}
                        height={480}
                    />
                    <img
                        className="gl-crack"
                        src="/img/hero/stone-crack-1-480.webp"
                        alt=""
                        width={480}
                        height={480}
                    />
                </div>
                <p className="gl-label">Loading the stone…</p>
                <span className="gl-bar" aria-hidden="true">
                    <b />
                </span>
            </div>
            <div className="gl-side" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
                <i />
            </div>
        </div>
    );
}

/**
 * /play: the stone for signed-in players. Guests are sent to the login page by the server;
 * if a state is missing anyway, the page asks to sign in.
 */
export default function Play({
    state,
    leaderboard,
}: {
    state: GameState | null;
    leaderboard: BoardRow[];
}) {
    const { site } = usePage().props;

    return (
        <>
            <PageHead
                title="Play"
                description={`Play ${site.name} in your browser: strike the stone, hire workers, break the age and carry its Echoes into the next one.`}
            />
            <section className="mx-auto max-w-[110rem] px-0 py-0 md:px-4 md:py-4">
                <h1 className="sr-only">Play {site.name}</h1>
                {state ? (
                    <Suspense fallback={<GameLoader />}>
                        <EpochGame
                            state={state}
                            leaderboard={leaderboard ?? []}
                        />
                    </Suspense>
                ) : (
                    <div
                        className="mx-4 my-10 rounded-xl border border-edge bg-panel p-8 text-center"
                        data-test="sign-in-to-play"
                    >
                        <p className="font-display text-2xl text-ink">
                            Sign in to play
                        </p>
                        <p className="mt-2 text-dim">
                            Your progress, Echoes and relics are kept with your
                            account.
                        </p>
                        <Link
                            href="/login"
                            className="mt-4 inline-flex rounded-md bg-brand px-5 py-2 font-semibold text-brand-ink hover:bg-brand-soft"
                        >
                            Sign in
                        </Link>
                    </div>
                )}
            </section>
        </>
    );
}
