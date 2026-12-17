import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { roman, spaced } from '@/components/epoch/types';
import type {
    EpochContent,
    EpochData,
    ScrollBlock,
} from '@/components/epoch/types';
import { layerTop } from '@/components/epoch/types';

const css = (vars: Record<string, string | number>) => vars as CSSProperties;

/**
 * Plate II, "How an age goes" as a field journal: a pinned scene up to three screens long.
 * The specimen (the stone in the Age of Flint) is large in the middle; on the left three
 * numbered entries in small mono, the current one open. The entry is set from the position in
 * the track (one scroll listener, data-step); what happens inside an entry runs on time in CSS
 * (strata.css .hs-*): Strike shows damage numbers and a Fault Line flash, Hire brings the five
 * workers to the foot of the stone and counts the damage per second up, Break the Age knocks a
 * piece off, sends out Echo rings and moves the multiplier. Reduced motion: still scene.
 */
export default function Journal({
    text,
    epoch,
    plate: _plate,
    block,
    scroll: _scroll,
    ready,
}: {
    text: EpochContent['how'];
    epoch: EpochData;
    plate: number;
    block: ScrollBlock;
    scroll: EpochContent['scroll'];
    ready: boolean;
    stratum?: number;
}) {
    const trackRef = useRef<HTMLElement>(null);
    const [step, setStep] = useState(0);
    const age = epoch.ages[1] ?? epoch.ages[0];
    const after = epoch.echo_track[1] ?? epoch.echo_track[0];

    useEffect(() => {
        const track = trackRef.current;
        if (!track) {
            return;
        }
        let frame = 0;
        const update = () => {
            frame = 0;
            const rect = track.getBoundingClientRect();
            const span = rect.height - window.innerHeight;
            const p = span > 0 ? Math.min(1, Math.max(0, -rect.top / span)) : 0;
            setStep(Math.min(2, Math.floor(p * 3)));
        };
        const onScroll = () => {
            frame ||= requestAnimationFrame(update);
        };
        update();
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll);

        return () => {
            cancelAnimationFrame(frame);
            window.removeEventListener('scroll', onScroll);
            window.removeEventListener('resize', onScroll);
        };
    }, []);

    return (
        <section
            ref={trackRef}
            id={block.id}
            className="pl hs-track"
            data-stratum={2}
            data-tone="dark"
            data-layer={block.layer}
            data-depth={layerTop(epoch, block.layer)}
            style={css({ '--light': age.light })}
            aria-labelledby="how-title"
        >
            <div className="hs-pin" data-step={step}>
                <div className="hs-grid shell">
                    <div className="hs-copy">
                        <p className="pl-eyebrow">{text.italic}</p>
                        <h2 id="how-title" className="hs-title">
                            {text.title}
                        </h2>
                        <ol className="hs-steps">
                            {text.steps.map((item, i) => (
                                <li
                                    key={item.title}
                                    data-on={i === step ? '' : undefined}
                                >
                                    <p className="hs-entry mono">
                                        <span>
                                            {text.entry}{' '}
                                            {String(i + 1).padStart(2, '0')}
                                        </span>
                                        <span>{item.time}</span>
                                    </p>
                                    <h3>{item.title}</h3>
                                    <p className="hs-text">{item.text}</p>
                                </li>
                            ))}
                        </ol>
                        <div className="hs-controls">
                            <p className="mono">{text.controls_title}</p>
                            <dl>
                                {text.controls.map((c) => (
                                    <div key={c.title}>
                                        <dt>{c.title}</dt>
                                        <dd>{c.text}</dd>
                                    </div>
                                ))}
                            </dl>
                        </div>
                    </div>

                    <figure className="hs-plate">
                        <div className="hs-stage" aria-hidden="true">
                            {ready && age.era && (
                                <img
                                    className="hs-era"
                                    src={age.era}
                                    alt=""
                                    width={960}
                                    height={540}
                                    loading="lazy"
                                    decoding="async"
                                />
                            )}
                            <span className="hs-vignette" />

                            <div className="hs-hud">
                                <span className="hs-crust-label mono">
                                    {text.scene.crust}{' '}
                                    <b>{spaced(epoch.crust)}</b>
                                </span>
                                <span className="hs-crust">
                                    <i />
                                </span>
                            </div>

                            <div className="hs-stone">
                                {ready && (
                                    <>
                                        <img
                                            className="hs-s0"
                                            src="/img/renders/stone-512.webp"
                                            alt=""
                                            width={512}
                                            height={512}
                                        />
                                        <img
                                            className="hs-s1"
                                            src="/img/renders/stone-crack-1-512.webp"
                                            alt=""
                                            width={512}
                                            height={512}
                                        />
                                        <img
                                            className="hs-s2"
                                            src="/img/renders/stone-crack-2-512.webp"
                                            alt=""
                                            width={512}
                                            height={512}
                                        />
                                    </>
                                )}
                                <svg
                                    className="hs-fault"
                                    viewBox="0 0 100 100"
                                    preserveAspectRatio="none"
                                >
                                    <path
                                        d="M38 18 L46 34 L40 46 L54 60 L48 74 L58 88"
                                        pathLength={1}
                                    />
                                </svg>
                                <span className="hs-fault-tag mono">
                                    {text.scene.fault}
                                </span>
                                {[0, 1, 2, 3].map((i) => (
                                    <span
                                        key={i}
                                        className="hs-hit"
                                        style={css({ '--i': i })}
                                    >
                                        +
                                        {spaced(
                                            (i === 3 ? epoch.fault_mult : 1) *
                                                2,
                                        )}
                                    </span>
                                ))}
                                <span className="hs-flash" aria-hidden="true" />
                                {[0, 1, 2].map((i) => (
                                    <span
                                        key={i}
                                        className="hs-ring"
                                        style={css({ '--i': i })}
                                    />
                                ))}
                            </div>

                            {ready && age.tool_thumb && (
                                <img
                                    className="hs-tool"
                                    src={age.tool_thumb}
                                    alt=""
                                    width={256}
                                    height={256}
                                />
                            )}

                            <ul className="hs-workers">
                                {[1, 2, 3, 4, 5].map((i) => (
                                    <li key={i} style={css({ '--i': i })}>
                                        {ready && (
                                            <img
                                                src={`/img/workers/worker-${age.group}-${i}.webp`}
                                                alt=""
                                                width={128}
                                                height={128}
                                            />
                                        )}
                                        <span>{age.workers[i - 1]}</span>
                                    </li>
                                ))}
                            </ul>

                            <div className="hs-meter hs-meter-dps">
                                <b
                                    className="hs-dps"
                                    style={css({
                                        '--to': Math.round(epoch.one_each_dps),
                                    })}
                                />
                                <span className="mono">{text.scene.dps}</span>
                            </div>
                            <div className="hs-meter hs-meter-echo">
                                <span className="mono">
                                    {text.scene.echoes}
                                </span>
                                <b className="hs-mult">
                                    <span className="hs-mult-a">×1.00</span>
                                    <span className="hs-mult-b">
                                        ×{after.mult.toFixed(2)}
                                    </span>
                                </b>
                            </div>
                            <span className="hs-break">{text.scene.break}</span>
                        </div>
                        <figcaption className="hs-caption mono">
                            <span>{text.scene.specimen}</span>
                            <span>
                                {roman(step + 1)} / {roman(3)}
                            </span>
                        </figcaption>
                    </figure>
                </div>
            </div>
        </section>
    );
}
