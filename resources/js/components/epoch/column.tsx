import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type {
    EpochContent,
    EpochData,
    ScrollBlock,
} from '@/components/epoch/types';

/**
 * "Twenty ages" (task 16): the journey of the stone through time. A pinned screen whose
 * background is the painting of the current age; scrolling through the track moves from the
 * Age of Sticks to the Age of Stars, one age per step, and the big numeral, the tool and the
 * five workers change with it. The twenty ticks at the bottom jump to an age. Paintings load
 * as they come near (current one, its neighbours, everything already seen).
 * Reduced motion: no pin, a grid of the twenty ages.
 */
export default function Column({
    text,
    epoch,
    block,
}: {
    text: EpochContent['ages'];
    epoch: EpochData;
    block: ScrollBlock;
    plate?: number;
    stratum?: number;
    scroll?: EpochContent['scroll'];
}) {
    const ages = epoch.ages;
    const count = ages.length;
    const trackRef = useRef<HTMLElement>(null);
    const [index, setIndex] = useState(0);
    const [seen, setSeen] = useState(1);
    const [still, setStill] = useState(false);

    useEffect(() => {
        const media = window.matchMedia('(prefers-reduced-motion: reduce)');
        const sync = () => setStill(media.matches);
        sync();
        media.addEventListener('change', sync);

        return () => media.removeEventListener('change', sync);
    }, []);

    useEffect(() => {
        const track = trackRef.current;
        if (!track || still) {
            return;
        }
        let frame = 0;
        const update = () => {
            frame = 0;
            const rect = track.getBoundingClientRect();
            const span = rect.height - window.innerHeight;
            const p = span > 0 ? Math.min(1, Math.max(0, -rect.top / span)) : 0;
            const i = Math.min(count - 1, Math.floor(p * count));
            setIndex(i);
            setSeen((s) => Math.max(s, i + 2));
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
    }, [count, still]);

    const jump = (i: number) => {
        const track = trackRef.current;
        if (!track) {
            return;
        }
        const span = track.offsetHeight - window.innerHeight;
        const top = track.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({
            top: top + span * ((i + 0.5) / count),
            behavior: 'smooth',
        });
    };

    const head = (
        <header className="ev-head">
            <p className="ev-eyebrow">{text.italic}</p>
            <h2 id="ages-title">{text.title}</h2>
            <p className="ev-lead">{text.lead}</p>
        </header>
    );

    if (still) {
        return (
            <section
                id={block.id}
                className="ev ev-still"
                aria-labelledby="ages-title"
            >
                <div className="shell">
                    {head}
                    <ol className="ev-grid">
                        {ages.map((age) => (
                            <li
                                key={age.n}
                                style={{ '--c': age.light } as CSSProperties}
                            >
                                {age.era && (
                                    <img
                                        src={age.era}
                                        alt=""
                                        width={960}
                                        height={540}
                                        loading="lazy"
                                        decoding="async"
                                    />
                                )}
                                <p>
                                    <b>{String(age.n).padStart(2, '0')}</b>{' '}
                                    {age.name}
                                </p>
                                <span>
                                    {text.tool}: {age.tool}
                                </span>
                            </li>
                        ))}
                    </ol>
                    <p className="ev-deep">
                        <b>{text.deep_title}.</b> {text.deep_text}
                    </p>
                </div>
            </section>
        );
    }

    const age = ages[index];

    return (
        <section
            ref={trackRef}
            id={block.id}
            className="ev"
            aria-labelledby="ages-title"
            style={{ '--steps': count, '--c': age.light } as CSSProperties}
        >
            <div className="ev-pin">
                <div className="ev-paint" aria-hidden="true">
                    {ages.map((a, i) =>
                        a.era && i < seen + 1 ? (
                            <img
                                key={a.n}
                                src={a.era}
                                srcSet={
                                    a.era_wide
                                        ? `${a.era} 960w, ${a.era_wide} 1920w`
                                        : undefined
                                }
                                sizes="100vw"
                                alt=""
                                width={960}
                                height={540}
                                loading="lazy"
                                decoding="async"
                                data-on={i === index ? '' : undefined}
                            />
                        ) : null,
                    )}
                </div>
                <div className="ev-shade" aria-hidden="true" />

                <div className="ev-frame shell">
                    {head}

                    <div className="ev-age" aria-live="polite" key={age.n}>
                        <p className="ev-num" aria-hidden="true">
                            {String(age.n).padStart(2, '0')}
                            <small>/ {count}</small>
                        </p>
                        <div className="ev-info">
                            <p className="ev-tag">
                                {text.age} {age.n}
                                {age.heart_seam && <b>{text.heart}</b>}
                            </p>
                            <h3>{age.name}</h3>
                            <p className="ev-tool">
                                {age.tool_thumb && (
                                    <img
                                        src={age.tool_thumb}
                                        alt=""
                                        width={256}
                                        height={256}
                                        loading="lazy"
                                        decoding="async"
                                    />
                                )}
                                <span>
                                    <small>{text.tool}</small>
                                    {age.tool}
                                </span>
                            </p>
                            <p className="ev-workers">
                                <small>{text.workers}</small>
                                {age.workers.map((w) => (
                                    <span key={w}>{w}</span>
                                ))}
                            </p>
                        </div>
                    </div>

                    <div className="ev-ticks">
                        <ol aria-label={text.title}>
                            {ages.map((a, i) => (
                                <li key={a.n}>
                                    <button
                                        type="button"
                                        onClick={() => jump(i)}
                                        data-on={i === index ? '' : undefined}
                                        data-past={i < index ? '' : undefined}
                                        aria-label={`${text.age} ${a.n}: ${a.name}`}
                                        aria-current={
                                            i === index ? 'step' : undefined
                                        }
                                    >
                                        <i />
                                        <span>{a.n}</span>
                                    </button>
                                </li>
                            ))}
                        </ol>
                        <p className="ev-deep">
                            <b>∞ {text.deep_title}.</b> {text.deep_text}
                        </p>
                    </div>
                </div>
            </div>
        </section>
    );
}
