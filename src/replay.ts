import * as THREE from 'three';

export type ReplayFrame = {
  sofaPosition: THREE.Vector3;
  sofaRotation: THREE.Quaternion;
  grandmaOffset: number;
  playerPositions: [THREE.Vector3, THREE.Vector3];
};

export class ReplayBuffer {
  private frames: ReplayFrame[] = [];
  private maxFrames: number;
  private cursor = 0;
  active = false;

  constructor(seconds = 8, fps = 60) { this.maxFrames = seconds * fps; }

  clear(): void { this.frames.length = 0; this.active = false; }

  record(frame: ReplayFrame): void {
    if (this.active) return;
    this.frames.push({
      sofaPosition: frame.sofaPosition.clone(),
      sofaRotation: frame.sofaRotation.clone(),
      grandmaOffset: frame.grandmaOffset,
      playerPositions: [frame.playerPositions[0].clone(), frame.playerPositions[1].clone()],
    });
    if (this.frames.length > this.maxFrames) this.frames.shift();
  }

  start(seconds = 4, fps = 60): boolean {
    if (this.frames.length < 30) return false;
    this.cursor = Math.max(0, this.frames.length - seconds * fps);
    this.active = true;
    return true;
  }

  update(speed = 0.55): ReplayFrame | null {
    if (!this.active) return null;
    const frame = this.frames[Math.floor(this.cursor)];
    if (!frame) { this.active = false; return null; }
    this.cursor += speed;
    if (this.cursor >= this.frames.length) this.active = false;
    return frame;
  }
}
