/**
 * Stone chips and damage numbers on a Canvas 2D layer above the scene. At most 40 chips and
 * 12 numbers live at once; older ones are dropped. Driven by the game loop (requestAnimationFrame).
 */
interface Chip {
    x: number;
    y: number;
    vx: number;
    vy: number;
    life: number;
    max: number;
    size: number;
    spin: number;
    angle: number;
    color: string;
}

interface Label {
    x: number;
    y: number;
    vy: number;
    life: number;
    max: number;
    text: string;
    color: string;
    big: boolean;
}

const MAX_CHIPS = 40;
const MAX_LABELS = 12;
const STONE = ['#8a7d70', '#5a4f47', '#3b3430', '#a3968a'];

export class StoneFx {
    private chips: Chip[] = [];
    private labels: Label[] = [];
    private ctx: CanvasRenderingContext2D | null = null;
    private width = 0;
    private height = 0;
    private dpr = 1;

    attach(canvas: HTMLCanvasElement | null): void {
        this.ctx = canvas ? canvas.getContext('2d') : null;
    }

    resize(canvas: HTMLCanvasElement, width: number, height: number): void {
        this.dpr = Math.min(2, window.devicePixelRatio || 1);
        this.width = width;
        this.height = height;
        canvas.width = Math.round(width * this.dpr);
        canvas.height = Math.round(height * this.dpr);
    }

    /** A strike at (x, y) in CSS pixels of the scene. */
    burst(
        x: number,
        y: number,
        count: number,
        spark: string,
        accent: string,
    ): void {
        for (let k = 0; k < count; k++) {
            if (this.chips.length >= MAX_CHIPS) {
                this.chips.shift();
            }
            const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.4;
            const speed = 120 + Math.random() * 260;
            const ember = k % 3 === 0;
            this.chips.push({
                x,
                y,
                vx: Math.cos(a) * speed,
                vy: Math.sin(a) * speed,
                life: 0,
                max: 0.45 + Math.random() * 0.4,
                size: ember ? 2 + Math.random() * 2 : 3 + Math.random() * 5,
                spin: (Math.random() - 0.5) * 12,
                angle: Math.random() * Math.PI,
                color: ember
                    ? k % 2
                        ? spark
                        : accent
                    : STONE[k % STONE.length],
            });
        }
    }

    label(
        x: number,
        y: number,
        text: string,
        color: string,
        big = false,
    ): void {
        if (this.labels.length >= MAX_LABELS) {
            this.labels.shift();
        }
        this.labels.push({
            x: x + (Math.random() - 0.5) * 30,
            y,
            vy: -70 - Math.random() * 30,
            life: 0,
            max: big ? 1.3 : 0.9,
            text,
            color,
            big,
        });
    }

    clear(): void {
        this.chips = [];
        this.labels = [];
    }

    /** Advance by dt real seconds and draw. */
    frame(dt: number): void {
        const ctx = this.ctx;
        if (!ctx) {
            return;
        }
        ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
        ctx.clearRect(0, 0, this.width, this.height);
        if (this.chips.length === 0 && this.labels.length === 0) {
            return;
        }

        this.chips = this.chips.filter((c) => (c.life += dt) < c.max);
        for (const c of this.chips) {
            c.vy += 900 * dt;
            c.x += c.vx * dt;
            c.y += c.vy * dt;
            c.angle += c.spin * dt;
            ctx.globalAlpha = 1 - c.life / c.max;
            ctx.save();
            ctx.translate(c.x, c.y);
            ctx.rotate(c.angle);
            ctx.fillStyle = c.color;
            ctx.beginPath();
            ctx.moveTo(-c.size, -c.size * 0.4);
            ctx.lineTo(c.size * 0.6, -c.size * 0.7);
            ctx.lineTo(c.size, c.size * 0.5);
            ctx.lineTo(-c.size * 0.3, c.size * 0.7);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
        }

        this.labels = this.labels.filter((l) => (l.life += dt) < l.max);
        ctx.textAlign = 'center';
        ctx.lineJoin = 'round';
        for (const l of this.labels) {
            l.y += l.vy * dt;
            l.vy *= 0.97;
            const t = l.life / l.max;
            ctx.globalAlpha = t < 0.7 ? 1 : 1 - (t - 0.7) / 0.3;
            ctx.font = `700 ${l.big ? 26 : 18}px Cinzel, 'Cinzel fallback', Georgia, serif`;
            ctx.lineWidth = 4;
            ctx.strokeStyle = 'rgba(18, 15, 13, 0.85)';
            ctx.strokeText(l.text, l.x, l.y);
            ctx.fillStyle = l.color;
            ctx.fillText(l.text, l.x, l.y);
        }
        ctx.globalAlpha = 1;
    }
}
