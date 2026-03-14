import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

const VOICE_ID = '7f6H8mstwSBsh6DmaGsu'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  return {
    plugins: [react()],
    server: {
      proxy: {
        '/api/tts': {
          target: 'https://api.elevenlabs.io',
          changeOrigin: true,
          rewrite: () => `/v1/text-to-speech/${VOICE_ID}?output_format=mp3_44100_128`,
          configure: (proxy) => {
            proxy.on('proxyReq', (proxyReq) => {
              const key = env.ELEVENLABS_API_KEY
              if (key) proxyReq.setHeader('xi-api-key', key)
            })
          },
        },
      },
    },
  }
})
