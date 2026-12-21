import { defineConfig } from 'vite'
import { BlockList } from 'node:net'

const privateClients = new BlockList()
privateClients.addSubnet('127.0.0.0', 8)
privateClients.addSubnet('10.0.0.0', 8)
privateClients.addSubnet('172.16.0.0', 12)
privateClients.addSubnet('192.168.0.0', 16)

export default defineConfig({
  base: './',
  preview: { host: '0.0.0.0', port: 4173, strictPort: true },
  plugins: [
    {
      name: 'lan-preview',
      configurePreviewServer(server) {
        server.middlewares.use((req, res, next) => {
          const client = req.socket.remoteAddress
          if (client && privateClients.check(client)) return next()
          res.writeHead(403).end()
        })
      },
    },
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks: { three: ['three'] },
      },
    },
  },
})
