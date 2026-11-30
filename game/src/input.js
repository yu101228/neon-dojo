// Keyboard input: a held-key set plus a per-frame pressed set, and the two
// players' key maps. A "command" is the intent shape the fighters consume:
// { left, right, down, jump, light, heavy, special } with the last four
// edge-triggered (true only on the frame the key went down).

export const P1_KEYS = {
  left: 'KeyA', right: 'KeyD', jump: 'KeyW', down: 'KeyS',
  light: 'KeyF', heavy: 'KeyG', special: 'KeyH',
};

export const P2_KEYS = {
  left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', down: 'ArrowDown',
  light: 'KeyK', heavy: 'KeyL', special: 'KeyM',
};

const GAME_CODES = new Set([
  ...Object.values(P1_KEYS), ...Object.values(P2_KEYS),
  'Enter', 'Digit1', 'Digit2', 'Space',
]);

export class Keyboard {
  constructor() {
    this.held = new Set();
    this.pressed = new Set();
    this.anyPressed = new Set();
    window.addEventListener('keydown', (event) => {
      if (GAME_CODES.has(event.code)) event.preventDefault();
      if (!event.repeat) {
        this.pressed.add(event.code);
        this.anyPressed.add(event.code);
      }
      this.held.add(event.code);
    });
    window.addEventListener('keyup', (event) => {
      this.held.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.held.clear();
    });
  }

  /** Build one player's command for this frame from a key map. */
  command(map) {
    return {
      left: this.held.has(map.left),
      right: this.held.has(map.right),
      down: this.held.has(map.down),
      jump: this.pressed.has(map.jump),
      light: this.pressed.has(map.light),
      heavy: this.pressed.has(map.heavy),
      special: this.pressed.has(map.special),
    };
  }

  wasPressed(code) {
    return this.anyPressed.has(code);
  }

  /** Clear the edge-triggered sets at the end of a frame. */
  endFrame() {
    this.pressed.clear();
    this.anyPressed.clear();
  }
}

/** An idle command: what a controller outputs when it wants nothing. */
export function neutralCommand() {
  return { left: false, right: false, down: false, jump: false, light: false, heavy: false, special: false };
}
