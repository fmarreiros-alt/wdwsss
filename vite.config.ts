import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { handleAiRequest } from './server/ai.ts'

// Expõe POST /api/reply no servidor do Vite (npm run dev e npm run preview).
function aiApi(): Plugin {
  return {
    name: 'whatsapp-clone-ai',
    configureServer(server) {
      server.middlewares.use('/api/reply', (req, res) => void handleAiRequest(req, res))
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/reply', (req, res) => void handleAiRequest(req, res))
    },
  }
}

export default defineConfig(({ mode }) => {
  // Permite colocar ANTHROPIC_API_KEY / GEMINI_API_KEY em .env.local (ficam só no servidor).
  const env = loadEnv(mode, process.cwd(), '')
  for (const key of ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'ANTHROPIC_PROFILE', 'GEMINI_API_KEY', 'GOOGLE_API_KEY']) {
    if (env[key] && !process.env[key]) process.env[key] = env[key]
  }
  return {
    plugins: [react(), aiApi()],
  }
})
