import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

describe('recipe edit form units', () => {
  it('uses the stored ingredient unit instead of hint-derived defaults', () => {
    const src = readFileSync(join(root, 'src/components/RecipeManager.tsx'), 'utf8');
    assert.match(src, /if \(item\.unit && item\.unit\.trim\(\)\)/);
    assert.match(src, /resolveSelectedUnit\(item\.unit, unitSelectOptions\(undefined/);
  });
});
