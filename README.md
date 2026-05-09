# GravatarProxy

> 基于 Express 的 Gravatar 反向代理服务，强制边缘缓存并配备精美的介绍页面。

[![License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

## 功能

- **反向代理** — 将 `/avatar/*` 请求转发至 `secure.gravatar.com`，自动清理请求头以避免 CDN 绕过
- **强制缓存** — 响应头注入 `Cache-Control: public, max-age=86400`，最大化边缘节点命中率
- **介绍页面** — Claude 风格暖色调 UI，含使用示例和官方 vs 代理速度对比演示
- **安全加固** — Helmet 安全头、CORS 控制、请求头清理
- **双语言 + 双主题** — 中英文切换、Light / Dark 主题

## 快速开始

```bash
npm install
npm start
```

访问 `http://localhost:56321`。

## 使用方式

将 Gravatar URL 中的域名替换为你的代理地址：

```
https://secure.gravatar.com/avatar/<hash>
→ https://g.moci.uk/avatar/<hash>
```

## 环境变量

| 变量 | 默认值 | 说明 |
|------|--------|------|
| `PORT` | `56321` | 服务端口 |
| `CUSTOM_DOMAIN` | 自动 | UI 中展示的域名 |
| `GRAVATAR_TARGET` | `https://secure.gravatar.com` | 上游 Gravatar 地址 |
| `PROXY_URL` | — | 出站请求的转发代理 |
| `ORG_NAME` | `Moci` | 组织名称 |

## License

MIT © 2026 Nomancia
