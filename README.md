# 闲玩 (XianWan)

专为悠闲时光打造的经典小游戏合集，大字清晰、界面温润舒适、纯净无广告，支持手机、平板与电脑自适应体验。

## 已上线游戏

- **蜘蛛纸牌 (Spider Solitaire)**
  - 支持 **单花色（入门）**、**双花色（进阶）**、**四花色（挑战）** 三种难度
  - 支持 **拖拽移牌**、**点选移牌** 与 **双击自动移牌**
  - 内置 **无限撤销**、**智能提示**、**柔和音效** 与 **自动存档**

## 本地开发

```bash
npm install
npm run dev
```

## 构建与部署到 Cloudflare

项目已配置好静态 SPA 构建与 `wrangler.jsonc`，支持两种 Cloudflare 部署方式：

1. **Cloudflare Pages（推荐，连接 GitHub 自动部署）**：
   - Framework preset: `Vite`
   - Build command: `npm run build`
   - Build output directory: `dist`

2. **Cloudflare Workers Static Assets（CLI 部署）**：
   ```bash
   npm run build
   npx wrangler deploy
   ```
