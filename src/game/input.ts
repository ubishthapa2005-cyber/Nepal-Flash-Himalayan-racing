import { TouchInputState } from './types';

export interface CombinedInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  steer: number; // -1 (left) .. +1 (right)
  drift: boolean;
  useItemPressed: boolean;
  pausePressed: boolean;
  cameraCyclePressed: boolean;
  resetPressed: boolean;
}

export class InputManager {
  private keys = new Set<string>();
  private touch: TouchInputState = {
    left: false,
    right: false,
    accelerate: false,
    brake: false,
    drift: false,
    item: false,
  };
  private prevItem = false;
  private prevPause = false;
  private prevCam = false;
  private prevReset = false;

  private readonly onKeyDown = (e: KeyboardEvent) => {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }
    this.keys.add(code);
  };

  private readonly onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private readonly onBlur = () => {
    this.keys.clear();
  };

  public attach(): void {
    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  public detach(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }

  public setTouchState(next: Partial<TouchInputState>): void {
    this.touch = { ...this.touch, ...next };
  }

  public poll(): CombinedInput {
    const k = this.keys;
    let throttle = k.has('KeyW') || k.has('ArrowUp') || this.touch.accelerate ? 1 : 0;
    let brake = k.has('KeyS') || k.has('ArrowDown') || this.touch.brake ? 1 : 0;
    let steer = 0;
    if (k.has('KeyA') || k.has('ArrowLeft') || this.touch.left) steer -= 1;
    if (k.has('KeyD') || k.has('ArrowRight') || this.touch.right) steer += 1;

    let drift = k.has('ShiftLeft') || k.has('ShiftRight') || this.touch.drift;
    let itemDown = k.has('Space') || this.touch.item;
    let pauseDown = k.has('Escape');
    let camDown = k.has('KeyC');
    let resetDown = k.has('KeyR');

    // Merge Gamepad API cleanly
    const gamepads = navigator.getGamepads ? navigator.getGamepads() : [];
    for (let i = 0; i < gamepads.length; i++) {
      const gp = gamepads[i];
      if (!gp || !gp.connected) continue;
      const axisX = gp.axes[0] ?? 0;
      if (Math.abs(axisX) > 0.14) steer = Math.max(-1, Math.min(1, steer + axisX));
      const rt = gp.buttons[7]?.value ?? 0;
      const lt = gp.buttons[6]?.value ?? 0;
      throttle = Math.max(throttle, rt);
      brake = Math.max(brake, lt);
      if (gp.buttons[0]?.pressed || gp.buttons[5]?.pressed) drift = true;
      if (gp.buttons[1]?.pressed || gp.buttons[2]?.pressed || gp.buttons[4]?.pressed) itemDown = true;
      if (gp.buttons[9]?.pressed) pauseDown = true;
    }

    const result: CombinedInput = {
      throttle,
      brake,
      steer: Math.max(-1, Math.min(1, steer)),
      drift,
      useItemPressed: itemDown && !this.prevItem,
      pausePressed: pauseDown && !this.prevPause,
      cameraCyclePressed: camDown && !this.prevCam,
      resetPressed: resetDown && !this.prevReset,
    };

    this.prevItem = itemDown;
    this.prevPause = pauseDown;
    this.prevCam = camDown;
    this.prevReset = resetDown;

    return result;
  }
}
