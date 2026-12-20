import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { canGeneratePhoto, classifyPhotoFailure, photoFailureKey, resolveMealThumb } from './recipePhoto.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

describe('classifyPhotoFailure', () => {
  it('maps the daily quota code and 429 to quota', () => {
    assert.equal(classifyPhotoFailure({ code: 'RECIPE_PHOTO_QUOTA_EXCEEDED', statusCode: 429 }), 'quota');
    assert.equal(classifyPhotoFailure({ statusCode: 429 }), 'quota');
  });
  it('maps everything else to failed', () => {
    assert.equal(classifyPhotoFailure({ code: 'RECIPE_PHOTO_FAILED', statusCode: 502 }), 'failed');
    assert.equal(classifyPhotoFailure({}), 'failed');
  });
  it('picks the matching i18n key', () => {
    assert.equal(photoFailureKey('quota'), 'recipes.photo.quotaExceeded');
    assert.equal(photoFailureKey('failed'), 'recipes.photo.failed');
  });
});

describe('resolveMealThumb', () => {
  it('prefers image, then recipe_image_url, then the recipe image', () => {
    assert.equal(resolveMealThumb({ image: ' a ', recipe_image_url: 'b' }, 'c'), 'a');
    assert.equal(resolveMealThumb({ image: null, recipe_image_url: 'b' }, 'c'), 'b');
    assert.equal(resolveMealThumb({ recipe_image_url: '  ' }, 'c'), 'c');
    assert.equal(resolveMealThumb({}, null), null);
  });
});

describe('canGeneratePhoto', () => {
  it('rejects missing and optimistic ids', () => {
    assert.equal(canGeneratePhoto({ id: 'r1' }), true);
    assert.equal(canGeneratePhoto({ id: 'tmp-1' }), false);
    assert.equal(canGeneratePhoto({ id: '' }), false);
  });
});

describe('recipe photo API client', () => {
  it('posts to /photo with force only when requested', () => {
    const src = readFileSync(join(root, 'src/api/recipes.ts'), 'utf8');
    assert.match(src, /export const generateRecipePhoto/);
    assert.match(src, /`\/api\/recipe\/\$\{id\}\/photo`, options\?\.force \? \{ force: true \} : \{\}/);
  });
});
