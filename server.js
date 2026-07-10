const http = require('http');
const fs = require('fs');
const path = require('path');
const { WebSocketServer } = require('ws');

// Static file server
const server = http.createServer((req, res) => {
  let filePath = req.url.split('?')[0].split('#')[0];
  if (filePath === '/') filePath = '/index.html';
  const fullPath = path.join(__dirname, filePath);
  const ext = path.extname(fullPath);
  const mimeTypes = {
    '.html': 'text/html',
    '.js': 'application/javascript',
    '.css': 'text/css',
  };
  fs.readFile(fullPath, (err, data) => {
    if (err) {
      // SPA fallback: serve index.html for any unmatched route
      fs.readFile(path.join(__dirname, 'index.html'), (e2, d2) => {
        res.writeHead(200, { 'Content-Type': 'text/html' });
        res.end(d2);
      });
      return;
    }
    res.writeHead(200, { 'Content-Type': mimeTypes[ext] || 'text/plain' });
    res.end(data);
  });
});

// WebSocket relay - keeps orders in sync across all devices
const wss = new WebSocketServer({ server });
let currentOrders = [];
let counter = 0;

wss.on('connection', (ws, req) => {
  console.log('🔗 客户端连接:', req.socket.remoteAddress);

  // Send current state to newly connected client
  ws.send(JSON.stringify({ type: 'init', orders: currentOrders, counter }));

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw);
      if (msg.type === 'update') {
        currentOrders = msg.orders || [];
        counter = msg.counter || 0;
        console.log('📦 订单更新:', currentOrders.length, '个菜品');
        // Broadcast to all OTHER clients
        wss.clients.forEach(client => {
          if (client !== ws && client.readyState === 1) {
            client.send(JSON.stringify({ type: 'sync', orders: currentOrders, counter }));
          }
        });
      }
    } catch (e) {
      console.error('消息解析失败:', e.message);
    }
  });

  ws.on('close', () => {
    console.log('🔌 客户端断开');
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`\n🍽️  家里吃饭 - 服务器已启动`);
  console.log(`   本地: http://localhost:${PORT}`);
  console.log(`   点餐: http://localhost:${PORT}/#/order`);
  console.log(`   厨房: http://localhost:${PORT}/#/kitchen\n`);
});
