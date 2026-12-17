import Phaser from 'phaser';
import { ArenaScene } from './ArenaScene';
import type { RunConfig } from './ArenaScene';
import { COLORS, VIEW } from './theme';

/**
 * Creates the Phaser game inside `parent`. Loaded with a dynamic import, so pages
 * without the game never download Phaser.
 */
export type GameHandle = {
    restart: (config: RunConfig) => void;
    pause: () => void;
    resume: () => void;
    endRun: () => void;
    setLives: (lives: number) => void;
    destroy: () => void;
};

export function createGame(parent: HTMLElement, config: RunConfig): GameHandle {
    const game = new Phaser.Game({
        type: Phaser.AUTO,
        parent,
        width: VIEW.width,
        height: VIEW.height,
        backgroundColor: COLORS.skyTop,
        banner: false,
        audio: { noAudio: true },
        disableContextMenu: true,
        scale: {
            mode: Phaser.Scale.FIT,
            autoCenter: Phaser.Scale.CENTER_BOTH,
        },
        input: {
            keyboard: { target: parent },
            activePointers: 3,
        },
        render: { antialias: true, powerPreference: 'high-performance' },
    });
    game.scene.add('arena', ArenaScene, true, config);

    const scene = (): ArenaScene | null => {
        const s = game.scene.getScene('arena') as ArenaScene | null;

        return s && (s.sys.isActive() || s.sys.isPaused()) ? s : null;
    };
    let destroyed = false;

    return {
        restart: (next) => {
            game.scene.getScene('arena')?.scene.restart(next);
        },
        pause: () => {
            if (game.scene.isActive('arena')) {
                game.scene.pause('arena');
            }
        },
        resume: () => {
            if (game.scene.isPaused('arena')) {
                game.scene.resume('arena');
            }
        },
        endRun: () => scene()?.endRun(),
        setLives: (lives) => scene()?.setLives(lives),
        destroy: () => {
            if (destroyed) {
                return;
            }
            destroyed = true;
            if (game.isBooted) {
                game.destroy(true);
            } else {
                game.events.once(Phaser.Core.Events.READY, () =>
                    game.destroy(true),
                );
            }
        },
    };
}
