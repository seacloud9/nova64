export interface SceneFrame {
  /** Seconds, continuous across scenes. */
  time: number;
  /** Seconds since the previous frame. */
  dt: number;
  /** Smoothed pointer, 0..1 from the bottom-left. */
  mouse: [number, number];
}

/** Anything that can paint itself behind the desktop. */
export interface Scene {
  resize(width: number, height: number): void;
  /** Return false once the picture is finished and needs no more frames. */
  draw(frame: SceneFrame): boolean | void;
  dispose(): void;
}
