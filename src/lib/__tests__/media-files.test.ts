import { fileExtension, isStoredFileName, planImage } from '../media-files';

/**
 * The app's own copies of photos and clips.
 *
 * Wrong here is silent: an image the app thinks it already has is never
 * copied, and the picker's temporary file it was pointing at disappears a day
 * later; a copy given a name the restore rejects comes back missing on a new
 * phone.
 */

const FOLDER = 'file:///data/user/0/com.ramyrxr.greyfox/files/food-images/';
const PICKED = 'file:///data/user/0/com.ramyrxr.greyfox/cache/ImagePicker/0c1f.jpeg';
const NAME = '3f9c2b1e-7a4d-4e1b-9c55-2d8f0a6b7e10.jpg';

describe('fileExtension', () => {
  it('keeps an ordinary extension, lower-cased', () => {
    expect(fileExtension('IMG_2041.JPG', '.jpg')).toBe('.jpg');
    expect(fileExtension('clip.mp4', '.mp4')).toBe('.mp4');
    expect(fileExtension('photo.heic', '.jpg')).toBe('.heic');
  });

  it('falls back when there is no extension to keep', () => {
    expect(fileExtension('photo', '.jpg')).toBe('.jpg');
    expect(fileExtension('.hidden', '.jpg')).toBe('.jpg');
    expect(fileExtension('photo.', '.jpg')).toBe('.jpg');
  });

  it('refuses an extension that would make an unsafe name', () => {
    expect(fileExtension('IMG 4.JPG?x=1', '.jpg')).toBe('.jpg');
    expect(fileExtension('a.j p g', '.jpg')).toBe('.jpg');
    expect(fileExtension('a.toolongext', '.jpg')).toBe('.jpg');
  });

  it('always gives a name the backup restore accepts', () => {
    for (const picked of ['IMG 4.JPG?x=1', 'photo', 'clip.MOV', 'x.heic']) {
      expect(isStoredFileName(`${NAME.slice(0, 36)}${fileExtension(picked, '.jpg')}`)).toBe(true);
    }
  });
});

describe('planImage', () => {
  it('has nothing to keep when the form has no image', () => {
    expect(planImage(null, FOLDER)).toEqual({ kind: 'none' });
    expect(planImage('', FOLDER)).toEqual({ kind: 'none' });
  });

  it('recognises the stored copy, so it is not copied again', () => {
    expect(planImage(`${FOLDER}${NAME}`, FOLDER)).toEqual({ kind: 'stored', name: NAME });
  });

  it('reads the folder the same with or without its closing slash', () => {
    expect(planImage(`${FOLDER}${NAME}`, FOLDER.slice(0, -1))).toEqual({ kind: 'stored', name: NAME });
  });

  it('copies anything the picker handed back', () => {
    expect(planImage(PICKED, FOLDER)).toEqual({ kind: 'copy', source: PICKED });
    expect(planImage('content://media/external/images/media/41', FOLDER))
      .toEqual({ kind: 'copy', source: 'content://media/external/images/media/41' });
  });

  it('copies a path that only starts like the folder', () => {
    const nested = `${FOLDER}old/${NAME}`;
    expect(planImage(nested, FOLDER)).toEqual({ kind: 'copy', source: nested });
    const sibling = `${FOLDER.slice(0, -1)}-old/${NAME}`;
    expect(planImage(sibling, FOLDER)).toEqual({ kind: 'copy', source: sibling });
  });
});

describe('isStoredFileName', () => {
  it('accepts the name of a copy', () => {
    expect(isStoredFileName(NAME)).toBe(true);
  });

  it('flags a full path written before photos were copied in', () => {
    expect(isStoredFileName(PICKED)).toBe(false);
    expect(isStoredFileName('content://media/external/images/media/41')).toBe(false);
    expect(isStoredFileName('../SQLite/greyfox.db')).toBe(false);
  });
});
