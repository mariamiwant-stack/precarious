export type PlayerIntent = {
  move: number;
  lift: number;
  jumpPressed: boolean;
  grabPressed: boolean;
};

type PadState = { jump: boolean; grab: boolean };

export class InputManager {
  private keys = new Set<string>();
  private pressed = new Set<string>();
  private padState: PadState[] = [{ jump: false, grab: false }, { jump: false, grab: false }];

  constructor() {
    window.addEventListener('keydown', (event) => {
      if (!this.keys.has(event.code)) this.pressed.add(event.code);
      this.keys.add(event.code);
      if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
  }

  held(code: string): boolean { return this.keys.has(code); }
  consume(code: string): boolean {
    const value = this.pressed.has(code);
    this.pressed.delete(code);
    return value;
  }

  intent(index: number): PlayerIntent {
    const keyboard = index === 0
      ? { left: 'KeyA', right: 'KeyD', jump: 'KeyW', grab: 'KeyS', lower: 'KeyQ', raise: 'KeyE' }
      : { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', grab: 'ArrowDown', lower: 'Numpad1', raise: 'Numpad3' };

    let move = Number(this.held(keyboard.right)) - Number(this.held(keyboard.left));
    let lift = Number(this.held(keyboard.raise)) - Number(this.held(keyboard.lower));
    let jumpPressed = this.consume(keyboard.jump);
    let grabPressed = this.consume(keyboard.grab);

    const pad = navigator.getGamepads?.()[index];
    if (pad) {
      const dead = (value: number) => Math.abs(value) < 0.18 ? 0 : value;
      move = dead(pad.axes[0] ?? 0);
      lift = (pad.buttons[7]?.value ?? 0) - (pad.buttons[6]?.value ?? 0);
      const jump = Boolean(pad.buttons[0]?.pressed);
      const grab = Boolean(pad.buttons[2]?.pressed);
      jumpPressed ||= jump && !this.padState[index]!.jump;
      grabPressed ||= grab && !this.padState[index]!.grab;
      this.padState[index] = { jump, grab };
    }

    return { move, lift, jumpPressed, grabPressed };
  }

  vibrate(index: number, strong = 0.5, weak = 0.3, duration = 120): void {
    const pad = navigator.getGamepads?.()[index];
    const actuator = pad?.vibrationActuator;
    actuator?.playEffect?.('dual-rumble', {
      duration,
      strongMagnitude: strong,
      weakMagnitude: weak,
    }).catch(() => undefined);
  }

  endFrame(): void { this.pressed.clear(); }
}
