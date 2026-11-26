/**
 * Virtual hand: drives the lab with synthetic pointer events so that voice
 * commands go through exactly the same drag / pour / drop rules as a mouse,
 * touch screen or head pointer. Nothing in the simulation needs to know that
 * the "hand" is controlled by speech.
 */

export interface Point {
    x: number;
    y: number;
}

const POINTER_ID = 9001;

const wait = (ms: number) => new Promise<void>(resolve => window.setTimeout(resolve, ms));

const firePointer = (target: EventTarget, type: string, point: Point, buttons: number) => {
    const init: PointerEventInit = {
        bubbles: true,
        cancelable: true,
        composed: true,
        clientX: point.x,
        clientY: point.y,
        screenX: point.x,
        screenY: point.y,
        pointerId: POINTER_ID,
        pointerType: 'mouse',
        isPrimary: true,
        button: 0,
        buttons,
        view: window,
    };
    target.dispatchEvent(new PointerEvent(type, init));
};

export const getElementCenter = (element: Element): Point => {
    const rect = element.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
};

export class VirtualHand {
    private position: Point | null = null;
    private holding = false;
    private cursor: HTMLDivElement | null = null;
    private aborted = false;

    get isHolding() {
        return this.holding;
    }

    get currentPosition() {
        return this.position;
    }

    abort() {
        this.aborted = true;
    }

    private ensureCursor() {
        if (this.cursor) return this.cursor;
        const cursor = document.createElement('div');
        cursor.className = 'voice-hand-cursor';
        cursor.setAttribute('aria-hidden', 'true');
        document.body.appendChild(cursor);
        this.cursor = cursor;
        return cursor;
    }

    private showCursor(point: Point) {
        const cursor = this.ensureCursor();
        cursor.style.transform = `translate(${point.x}px, ${point.y}px)`;
        cursor.dataset.holding = String(this.holding);
        cursor.style.opacity = '1';
    }

    hideCursor() {
        if (this.cursor) this.cursor.style.opacity = '0';
    }

    destroy() {
        if (this.holding) this.release();
        this.cursor?.remove();
        this.cursor = null;
    }

    /** Press down on an element at the given point (defaults to its centre). */
    async grab(element: Element, point = getElementCenter(element)) {
        if (this.holding) await this.release();
        this.aborted = false;
        this.position = point;
        this.holding = true;
        this.showCursor(point);
        firePointer(element, 'pointerover', point, 0);
        firePointer(element, 'pointerdown', point, 1);
        await wait(30);
        // Nudge past the drag sensor's activation distance so dragging starts.
        await this.moveTo({ x: point.x + 4, y: point.y + 4 }, 60);
        await this.moveTo(point, 60);
    }

    /** Glide the pointer to a screen point; animates so hover/pour logic runs. */
    async moveTo(target: Point, duration = 450) {
        const start = this.position ?? target;
        const steps = Math.max(1, Math.round(duration / 16));
        for (let i = 1; i <= steps; i += 1) {
            if (this.aborted) return;
            const t = i / steps;
            const eased = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
            const point = {
                x: start.x + (target.x - start.x) * eased,
                y: start.y + (target.y - start.y) * eased,
            };
            this.position = point;
            firePointer(document, 'pointermove', point, this.holding ? 1 : 0);
            this.showCursor(point);
            await wait(16);
        }
    }

    async moveBy(dx: number, dy: number, duration = 300) {
        if (!this.position) return;
        await this.moveTo({ x: this.position.x + dx, y: this.position.y + dy }, duration);
    }

    /** Small back-and-forth motion used for grinding, stirring and shaking. */
    async wiggle(durationMs: number, amplitude = 6, shouldStop?: () => boolean) {
        if (!this.position) return;
        const origin = { ...this.position };
        const startedAt = performance.now();
        let direction = 1;
        while (performance.now() - startedAt < durationMs) {
            if (this.aborted || shouldStop?.()) break;
            await this.moveTo({ x: origin.x + amplitude * direction, y: origin.y + (amplitude / 3) * direction }, 64);
            direction *= -1;
        }
        await this.moveTo(origin, 48);
    }

    async release() {
        if (!this.holding || !this.position) {
            this.holding = false;
            return;
        }
        const point = this.position;
        firePointer(document, 'pointerup', point, 0);
        this.holding = false;
        this.showCursor(point);
        await wait(60);
        window.setTimeout(() => {
            if (!this.holding) this.hideCursor();
        }, 900);
    }
}
