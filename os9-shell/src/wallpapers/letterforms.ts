// The NOVA 64 letterforms, on a grid one unit tall.
import * as THREE from 'three';

type Point = [number, number];

const polygon = (points: Point[]) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
const hole = (shape: THREE.Shape, path: THREE.Path) => (shape.holes.push(path), shape);

function roundedRect<T extends THREE.Path>(path: T, x: number, y: number, w: number, h: number, r: number): T {
  path.moveTo(x + r, y);
  path.lineTo(x + w - r, y).quadraticCurveTo(x + w, y, x + w, y + r);
  path.lineTo(x + w, y + h - r).quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  path.lineTo(x + r, y + h).quadraticCurveTo(x, y + h, x, y + h - r);
  path.lineTo(x, y + r).quadraticCurveTo(x, y, x + r, y);
  return path;
}

function six(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(0.3, 1).lineTo(0.82, 1).lineTo(0.82, 0.77).lineTo(0.37, 0.77).quadraticCurveTo(0.27, 0.77, 0.27, 0.67);
  s.lineTo(0.27, 0.62).lineTo(0.62, 0.62).quadraticCurveTo(0.9, 0.62, 0.9, 0.34).lineTo(0.9, 0.28);
  s.quadraticCurveTo(0.9, 0, 0.62, 0).lineTo(0.28, 0).quadraticCurveTo(0, 0, 0, 0.28).lineTo(0, 0.7).quadraticCurveTo(0, 1, 0.3, 1);
  return hole(s, roundedRect(new THREE.Path(), 0.27, 0.21, 0.36, 0.2, 0.08));
}

export const LETTERS: Record<string, { width: number; shape: () => THREE.Shape }> = {
  N: { width: 0.9, shape: () => polygon([[0, 0], [0, 1], [0.27, 1], [0.63, 0.46], [0.63, 1], [0.9, 1], [0.9, 0], [0.63, 0], [0.27, 0.54], [0.27, 0]]) },
  O: { width: 0.95, shape: () => hole(roundedRect(new THREE.Shape(), 0, 0, 0.95, 1, 0.3), roundedRect(new THREE.Path(), 0.27, 0.25, 0.41, 0.5, 0.12)) },
  V: { width: 0.98, shape: () => polygon([[0, 1], [0.29, 1], [0.49, 0.34], [0.69, 1], [0.98, 1], [0.65, 0], [0.33, 0]]) },
  A: { width: 0.98, shape: () => hole(polygon([[0, 0], [0.33, 1], [0.65, 1], [0.98, 0], [0.7, 0], [0.64, 0.18], [0.34, 0.18], [0.28, 0]]), polygon([[0.41, 0.39], [0.49, 0.66], [0.57, 0.39]])) },
  '6': { width: 0.9, shape: six },
  '4': { width: 0.92, shape: () => hole(polygon([[0.52, 0], [0.52, 0.2], [0, 0.2], [0, 0.42], [0.42, 1], [0.78, 1], [0.78, 0.42], [0.92, 0.42], [0.92, 0.2], [0.78, 0.2], [0.78, 0]]), polygon([[0.27, 0.42], [0.52, 0.77], [0.52, 0.42]])) },
};
