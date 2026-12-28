import { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'PawLL Pet',
    short_name: 'PawLL',
    description: 'Premium pet supplies for dogs and cats',
    start_url: '/',
    display: 'standalone',
    background_color: '#FAF7F2',
    theme_color: '#FAF7F2',
    icons: [{ src: '/icon.png', sizes: '512x512', type: 'image/png' }],
  }
}
