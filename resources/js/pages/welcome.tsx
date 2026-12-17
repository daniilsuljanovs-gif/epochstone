import { usePage } from '@inertiajs/react';
import { startTransition, useEffect, useMemo, useState } from 'react';
import Column from '@/components/epoch/column';
import {
    RelicHall,
    RivalStandards,
    ToolCabinet,
    ViewingWindow,
} from '@/components/epoch/exhibits';
import EpochHero from '@/components/epoch/hero';
import Journal from '@/components/epoch/journal';
import {
    DepthBoard,
    FaqIndex,
    FinalHeart,
    ProgressRulers,
    SeasonGrid,
    StoreTags,
} from '@/components/epoch/ledger';
import type { CatalogGroup, FaqGroup } from '@/components/epoch/ledger';
import { epochValues, fillDeep, listJoin } from '@/components/epoch/types';
import type {
    BoardRow,
    EpochContent,
    EpochData,
    HeroMedia,
    ScrollBlock,
} from '@/components/epoch/types';
import PageHead from '@/components/page-head';
import type { Bot } from '@/game/types';
import { useHomeMotion } from '@/hooks/use-home-motion';
import type { CustomAmount, Package } from '@/types';
import type { Season } from '@/types/world';
import '../../css/strata.css';
import '../../css/dusk.css';

/**
 * Epochstone home page (task 14, docs/DESIGN-REGISTRY.md): a museum catalogue of a core drilled
 * through the stone. Light limestone at the top, every plate a layer deeper and darker, basalt
 * and the Heart Seam at the bottom. The order and the layer of every plate live in
 * content/home.php (`home.scroll.blocks`); every word comes from content/home.php, every number
 * from resources/game/economy.json (`epoch`, App\Support\EpochHome) and site.config.php.
 */
export default function Welcome({
    packages,
    customAmount,
    catalog = [],
    bots,
    leaderboard,
    hero,
    faq = [],
    season,
    epoch,
    home: raw,
}: {
    packages: Package[];
    customAmount: CustomAmount | null;
    catalog?: CatalogGroup[];
    bots: Bot[];
    /** Deferred (routes/web.php): undefined until they arrive right after the page. */
    leaderboard?: BoardRow[];
    hero: HeroMedia;
    faq?: FaqGroup[];
    season?: Season;
    epoch: EpochData;
    home: EpochContent;
}) {
    const { site } = usePage().props;
    const showShop =
        site.shop_visible &&
        packages.length > 0 &&
        customAmount !== null &&
        catalog.length > 0;
    const motionReady = useHomeMotion();

    // The first screen renders alone; the sections below follow when the browser is idle, in a
    // transition (React renders them in slices), so the start of the app is never one long task.
    const [below, setBelow] = useState(false);
    useEffect(() => {
        const show = () => startTransition(() => setBelow(true));
        if (typeof window.requestIdleCallback === 'function') {
            const id = window.requestIdleCallback(show, { timeout: 1200 });

            return () => window.cancelIdleCallback(id);
        }
        const id = globalThis.setTimeout(show, 200);

        return () => globalThis.clearTimeout(id);
    }, []);
    const cheapest = [...packages].sort((a, b) => a.price - b.price)[0];

    const home = useMemo(
        () =>
            fillDeep(raw, {
                name: site.name,
                coin: site.coin.name,
                min_age: site.min_age,
                currency: site.currency.code,
                taxes: site.currency.taxes_note.toLowerCase(),
                reply_within: site.support.reply_within,
                cheapest: cheapest?.price_label ?? '',
                ...epochValues(epoch),
            }),
        [raw, site, epoch, cheapest],
    );

    const faqValues: Record<string, string> = {
        name: site.name,
        coin: site.coin.name,
        coin_singular: site.coin.singular,
        descriptor: site.descriptor,
        support_email: site.support.email,
        reply_within: site.support.reply_within,
        support_hours: site.support.hours,
        min_age: String(site.min_age),
        methods: site.payment_methods.join(' or '),
        currency: site.currency.code,
        taxes: site.currency.taxes_note.toLowerCase(),
        rivals: listJoin(bots.map((bot) => bot.name)),
        packages: listJoin(
            packages.map(
                (p) =>
                    `${p.title}, ${p.coins.toLocaleString('en-GB')} ${site.coin.name} for ${p.price_label}`,
            ),
        ),
        custom_min: customAmount?.min_label ?? '',
        custom_max: customAmount?.max_label ?? '',
    };

    // Plates in page order; the shop plate only where prices may be shown. Plate numbers and
    // tones follow the plates that are actually on the page, so they always run in order.
    const blocks = home.scroll.blocks.filter(
        (b) =>
            (b.id !== 'shop-items' || showShop) &&
            (b.id !== 'gameplay' || hero.gameplay) &&
            (b.id !== 'season' || season),
    );
    const at = (
        id: string,
    ): { block: ScrollBlock; plate: number; stratum: number } => {
        const i = Math.max(
            0,
            blocks.findIndex((b) => b.id === id),
        );

        return { block: blocks[i], plate: i + 1, stratum: i + 1 };
    };
    const common = { epoch, scroll: home.scroll };

    return (
        <>
            <PageHead
                title={home.meta.title}
                description={
                    home.meta.description +
                    (showShop ? home.meta.shop : home.meta.free)
                }
            />

            <EpochHero
                hero={hero}
                text={home.hero}
                ages={epoch.ages}
                showPrices={showShop}
            />

            {below && leaderboard && (
                <>
                    <Journal
                        text={home.how}
                        ready={motionReady}
                        {...common}
                        {...at('how-to-play')}
                    />

                    <Column text={home.ages} {...common} {...at('ages')} />

                    {hero.gameplay && (
                        <ViewingWindow
                            gameplay={hero.gameplay}
                            text={home.gameplay}
                            {...common}
                            {...at('gameplay')}
                        />
                    )}

                    <ToolCabinet
                        text={home.cabinet}
                        {...common}
                        {...at('cabinet')}
                    />

                    {showShop && customAmount && (
                        <StoreTags
                            catalog={catalog}
                            packages={packages}
                            customAmount={customAmount}
                            text={home.shop}
                            {...common}
                            {...at('shop-items')}
                        />
                    )}

                    <RelicHall
                        text={home.relics}
                        {...common}
                        {...at('relics')}
                    />

                    <RivalStandards
                        text={home.rivals}
                        {...common}
                        {...at('rivals')}
                    />

                    <ProgressRulers
                        text={home.progress}
                        {...common}
                        {...at('progress')}
                    />

                    {season && (
                        <SeasonGrid
                            season={season}
                            text={home.season}
                            {...common}
                            {...at('season')}
                        />
                    )}

                    <DepthBoard
                        rows={leaderboard}
                        text={home.leaderboard}
                        {...common}
                        {...at('leaderboard')}
                    />

                    <FaqIndex
                        groups={faq}
                        values={faqValues}
                        pricesShown={
                            showShop && (customAmount?.enabled ?? false)
                        }
                        text={home.faq}
                        {...common}
                        {...at('questions')}
                    />

                    <FinalHeart
                        text={home.final}
                        heart={epoch.relics.heart}
                        {...common}
                        {...at('final')}
                    />
                </>
            )}
        </>
    );
}
