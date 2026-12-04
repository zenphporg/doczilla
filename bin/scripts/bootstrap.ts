// Unties the bootstrap knot for a fresh clone.
//
// .vitepress/config.ts imports the generated theme/data/versions.ts and sidebar.ts at load,
// and sidebarBuilder.ts imports config.ts, so on a clone where neither file exists yet the
// generators die before they can write them. Entry points call this first and import the
// generators afterwards (dynamically, so the import runs after the stubs exist). The stubs are
// empty and are overwritten by the first real run; existing files are never touched.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const data = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../.vitepress/theme/data');

const STUBS: Record<string, string> = {
  'versions.ts': "import type { Version } from '../types';\n\nexport const versions: Version[] = [];\n",
  'sidebar.ts':
    "import type { SidebarEntry } from '../types';\n\nexport const sidebar: Record<string, SidebarEntry[]> = {};\n",
};

export const ensureThemeData = () => {
  mkdirSync(data, { recursive: true });

  for (const [file, stub] of Object.entries(STUBS)) {
    if (!existsSync(path.join(data, file))) {
      writeFileSync(path.join(data, file), stub);
    }
  }
};
