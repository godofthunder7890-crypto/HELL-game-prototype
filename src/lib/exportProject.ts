import JSZip from 'jszip';

const FILES: Record<string, string> = {};

async function fetchText(path: string): Promise<string> {
  const resp = await fetch(path);
  if (!resp.ok) throw new Error(`Failed to fetch ${path}`);
  return resp.text();
}

export async function exportProjectAsZip(): Promise<void> {
  const zip = new JSZip();

  const fileEntries: [string, string][] = [
    ['package.json', '/package.json'],
    ['index.html', '/index.html'],
    ['vite.config.ts', '/vite.config.ts'],
    ['tsconfig.json', '/tsconfig.json'],
    ['tsconfig.app.json', '/tsconfig.app.json'],
    ['tsconfig.node.json', '/tsconfig.node.json'],
    ['tailwind.config.js', '/tailwind.config.js'],
    ['postcss.config.js', '/postcss.config.js'],
    ['eslint.config.js', '/eslint.config.js'],
    ['.gitignore', '/.gitignore'],
    ['src/main.tsx', '/src/main.tsx'],
    ['src/App.tsx', '/src/App.tsx'],
    ['src/index.css', '/src/index.css'],
    ['src/vite-env.d.ts', '/src/vite-env.d.ts'],
    ['src/lib/supabaseClient.ts', '/src/lib/supabaseClient.ts'],
    ['src/lib/exportProject.ts', '/src/lib/exportProject.ts'],
    ['src/game/types.ts', '/src/game/types.ts'],
    ['src/game/engine.ts', '/src/game/engine.ts'],
    ['src/game/renderer.ts', '/src/game/renderer.ts'],
    ['src/game/GameComponent.tsx', '/src/game/GameComponent.tsx'],
    ['supabase/migrations/20260527193358_create_game_sessions_table.sql', '/supabase/migrations/20260527193358_create_game_sessions_table.sql'],
  ];

  const results = await Promise.allSettled(
    fileEntries.map(([name, url]) => fetchText(url).then(text => ({ name, text })))
  );

  for (const r of results) {
    if (r.status === 'fulfilled') {
      zip.file(r.value.name, r.value.text);
    }
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'HELL-game-source.zip';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
