import type { CSSProperties, ReactNode } from 'react';
import { layerTop } from '@/components/epoch/types';
import type { EpochContent, EpochData } from '@/components/epoch/types';

/**
 * One section of the home page (task 16, "ember dusk"): warm charcoal, sections alternate between
 * two near tones (dusk.css .pl[data-stratum]); a thin glowing seam marks where one ends and the
 * next begins. data-depth and data-layer stay for the scripts that read them.
 */
export function Plate({
    id,
    stratum,
    layer,
    epoch,
    label,
    className = '',
    style,
    children,
}: {
    id: string;
    stratum: number;
    layer: number;
    epoch: EpochData;
    label?: string;
    className?: string;
    style?: CSSProperties;
    children: ReactNode;
}) {
    return (
        <section
            id={id}
            className={`pl ${className}`}
            data-stratum={stratum}
            data-tone="dark"
            data-layer={layer}
            data-depth={layerTop(epoch, layer)}
            aria-labelledby={label}
            style={style}
        >
            {children}
        </section>
    );
}

/**
 * Head of a section: a small gold line with the seam (the `italic` text of content/home.php),
 * the title in Cinzel, the lead in one column.
 */
export function PlateHead({
    id,
    title,
    italic,
    lead,
    align = 'left',
    bare = false,
    children,
}: {
    id: string;
    plate?: number;
    layer?: number;
    epoch?: EpochData;
    scroll?: EpochContent['scroll'];
    title: string;
    italic?: string;
    lead?: string;
    align?: 'left' | 'center';
    /** Inside another .shell (no second container, so the edges stay on one line). */
    bare?: boolean;
    children?: ReactNode;
}) {
    return (
        <header
            className={bare ? 'pl-head' : 'pl-head shell'}
            data-align={align}
        >
            {italic && <p className="pl-eyebrow dig">{italic}</p>}
            <h2 id={id} className="pl-title dig">
                {title}
            </h2>
            {lead && <p className="pl-lead dig">{lead}</p>}
            {children}
        </header>
    );
}
