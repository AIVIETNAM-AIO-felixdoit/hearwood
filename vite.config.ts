import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig, loadEnv, type Plugin } from 'vite'

/** Lets multi-threaded WebAssembly run where WebGPU is missing. */
const isolation = { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' }

/** Serves api/report.ts during development, the way Vercel does in production. */
const api = (): Plugin => ({
  name: 'local-api',
  configureServer(server) {
    server.middlewares.use('/api/report', async (req, res) => {
      const parts: Buffer[] = []
      for await (const c of req) parts.push(c as Buffer)
      const { default: handler } = await server.ssrLoadModule('/api/report.ts')
      const r: Response = await handler(new Request('http://localhost/api/report', { method: req.method, body: req.method === 'POST' ? Buffer.concat(parts) : undefined }))
      res.statusCode = r.status; r.headers.forEach((v, k) => res.setHeader(k, v))
      if (r.body) for await (const c of r.body as unknown as AsyncIterable<Uint8Array>) res.write(c)
      res.end()
    })
  },
})

export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ['MODEL_API_KEY', 'REPORT_MODEL']))
  return {
    plugins: [react(), tailwindcss(), api()],
    worker: { format: 'es' as const },
    optimizeDeps: { exclude: ['onnxruntime-web'] },
    server: { headers: isolation }, preview: { headers: isolation },
    build: { chunkSizeWarningLimit: 1600 },
  }
})
