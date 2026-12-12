const http = require('http');
const https = require('https');
const url = require('url');

const PORT = process.env.PORT || 3000;

http.createServer((req, res) => {
  // 解决跨域被拦截的问题
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  const parsedUrl = url.parse(req.url, true);

  // 语音转发接口（对接谷歌纯正真人发音）
  if (parsedUrl.pathname === '/api/tts' && req.method === 'GET') {
    const text = parsedUrl.query.text;
    if (!text) {
      res.writeHead(400);
      return res.end('Missing text');
    }
    const googleTtsUrl = `https://translate.google.com/translate_tts?ie=UTF-8&client=gtx&tl=de&q=${encodeURIComponent(text)}`;
    
    https.get(googleTtsUrl, {
      headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
    }, (googleRes) => {
      res.writeHead(googleRes.statusCode, googleRes.headers);
      googleRes.pipe(res);
    }).on('error', (e) => {
      res.writeHead(500);
      res.end(e.message);
    });
    return;
  }

  // AI 考官转发接口（对接 DeepSeek）
  if (parsedUrl.pathname === '/api/chat' && req.method === 'POST') {
    let body = '';
    req.on('data', chunk => body += chunk);
    req.on('end', () => {
      try {
        const payload = JSON.parse(body);
        const apiKey = req.headers.authorization;
        if (!apiKey) {
          res.writeHead(401);
          return res.end('Missing API Key');
        }

        const data = JSON.stringify(payload);
        const options = {
          hostname: 'api.deepseek.com',
          path: '/chat/completions',
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': apiKey,
            'Content-Length': Buffer.byteLength(data)
          }
        };

        const proxyReq = https.request(options, (proxyRes) => {
          res.writeHead(proxyRes.statusCode, proxyRes.headers);
          proxyRes.pipe(res);
        });

        proxyReq.on('error', (e) => {
          res.writeHead(500);
          res.end(e.message);
        });

        proxyReq.write(data);
        proxyReq.end();
      } catch(e) {
        res.writeHead(400);
        res.end('Invalid JSON');
      }
    });
    return;
  }

  res.writeHead(404);
  res.end('Not Found');
}).listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
