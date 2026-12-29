import { describe, expect, it } from 'vitest';
import { placeBackdrop, placePicture } from './photos';

describe('Kaach photos', () => {
  it('a place shows its own photo', () => {
    expect(placePicture({ name: 'Lal Mahal', kind: 'Wada', category: 'Heritage' }).photo).toBe('lal');
    expect(placeBackdrop({ name: 'Lal Mahal', kind: 'Wada', category: 'Heritage' })).toBe('lal');
  });

  it('keeps its photo when an admin renames it, and a namesake does not take it', () => {
    expect(placePicture({ name: 'Lal Mahal Museum', catalogueName: 'Lal Mahal', category: 'Heritage' }).photo).toBe('lal');
    expect(placeBackdrop({ name: 'Lal Mahal Museum', catalogueName: 'Lal Mahal', category: 'Heritage' })).toBe('lal');
    expect(placePicture({ name: 'Lal Mahal', catalogueName: 'Aga Khan Palace', category: 'Heritage' }).photo).toBeNull();
  });

  it("never another place's photo: an icon for its kind in lists, a general one of Pune behind the page", () => {
    expect(placePicture({ name: 'Dagdusheth Halwai Ganpati', category: 'Temple' })).toEqual({ photo: null, icon: 'temple' });
    expect(placePicture({ name: 'Rajgad Fort', category: 'Fort' })).toEqual({ photo: null, icon: 'fort' });
    expect(placePicture({ name: 'Pashan Lake', kind: 'Lake', category: 'Nature' }).icon).toBe('water');
    expect(placeBackdrop({ name: 'Rajgad Fort', category: 'Fort' })).toBe('monsoon');
    expect(placeBackdrop({ name: 'Kayani Bakery', category: 'Food' })).toBe('food');
    expect(placeBackdrop({ name: 'Aga Khan Palace', category: 'Heritage' })).toBe('night');
  });

  it('unknown or missing places still get a picture', () => {
    expect(placePicture(null)).toEqual({ photo: null, icon: 'heritage' });
    expect(placeBackdrop(undefined)).toBe('night');
  });
});
