import { describe, expect, it } from 'vitest';
import { rotatedBox } from './image';

describe('rotatedBox', () => {
  it('swaps sides at 90 and 270 degrees and keeps them at 0 and 180', () => {
    expect(rotatedBox(400, 300, 0)).toEqual({ width: 400, height: 300 });
    expect(rotatedBox(400, 300, 90)).toEqual({ width: 300, height: 400 });
    expect(rotatedBox(400, 300, 180)).toEqual({ width: 400, height: 300 });
    expect(rotatedBox(400, 300, 270)).toEqual({ width: 300, height: 400 });
  });
});
