// The preview picture shown when a FlatFit link is shared on WhatsApp, LinkedIn or X.
import { ImageResponse } from 'next/og'

export const alt = 'FlatFit: find your kind of flatmate'
export const size = { width: 1200, height: 630 }
export const contentType = 'image/png'

/** Draws the preview card: the logo, the tagline and a call to action on the cream background. */
export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        padding: 80,
        background: '#f4efe6',
        border: '16px solid #111',
        fontFamily: 'sans-serif',
      }}
    >
      <div style={{ display: 'flex', fontSize: 64, fontWeight: 800, letterSpacing: -4 }}>
        flat<span style={{ color: '#ff4d2e' }}>fit</span>
      </div>
      <div style={{ display: 'flex', marginTop: 24, fontSize: 96, fontWeight: 800, letterSpacing: -5, lineHeight: 1 }}>
        Find your kind of flatmate.
      </div>
      <div style={{ display: 'flex', marginTop: 32, fontSize: 36, color: '#444' }}>
        Swipe, match on real habits and chat. Made for Indian cities.
      </div>
      <div
        style={{
          display: 'flex',
          marginTop: 48,
          alignSelf: 'flex-start',
          padding: '18px 32px',
          background: '#c8ff3d',
          border: '4px solid #111',
          fontSize: 32,
          fontWeight: 700,
        }}
      >
        Free to start
      </div>
    </div>,
    size,
  )
}
