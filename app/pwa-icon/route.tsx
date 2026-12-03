// /pwa-icon?size=192|512[&maskable=1]: the home screen icon, drawn as a PNG.
// Maskable icons keep the logo inside the middle 80%, because Android crops them to a circle or squircle.
import { ImageResponse } from 'next/og'


export function GET(req: Request) {
  const url = new URL(req.url)
  const size = ({ '180': 180, '192': 192 } as Record<string, number>)[url.searchParams.get('size') ?? ''] ?? 512
  const pad = url.searchParams.get('maskable') ? size * 0.2 : size * 0.08
  return new ImageResponse(
    <div style={{ width: '100%', height: '100%', display: 'flex', background: '#f4efe6', padding: pad }}>
      <div
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#ff4d2e',
          border: `${Math.round(size / 40)}px solid #111`,
          borderRadius: size * 0.18,
          color: '#fff',
          fontSize: size * 0.42,
          fontWeight: 800,
          letterSpacing: -size * 0.02,
        }}
      >
        ff
      </div>
    </div>,
    { width: size, height: size, headers: { 'Cache-Control': 'public, max-age=86400' } },
  )
}
