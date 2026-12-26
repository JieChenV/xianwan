# 闲玩 (XianWan)

专为悠闲时光打造的经典小游戏合集，大字清晰、界面温润舒适、纯净无广告，支持手机、平板与电脑自适应体验。

线上访问：https://xianwan.dingxiang103.xyz

## 已上线 6 款经典游戏

- **蜘蛛纸牌 (Spider Solitaire)**：单 / 双 / 四花色三档难度，支持拖拽、点选与双击自动移牌、无限撤销、智能提示与自动存档。
- **空当接龙 (FreeCell)**：4 个空当与 4 个收牌堆，支持多牌连移（Supermove）、双击智能走牌、安全自动收牌、无限撤销与提示。
- **麻将连连看 (Mahjong Connect)**：大字麻将牌面，支持 `6×6` / `8×6` / `10×6` 三种棋盘，最多两次转弯连线消除，内置提示、免费重排与防死局自动重排。
- **经典数独 (Sudoku)**：轻松 / 标准 / 挑战三档唯一解题目，支持候选笔记、冲突柔和提醒、剩余数字计数、键盘操作、撤销与提示。
- **开心消消乐 (Match-3)**：护眼植物色系 6 款原创图案，支持点击或滑动交换、四连直线与五连/T·L 型炸弹特效、连击动画、提示与重排。
- **中国象棋 (Xiangqi)**：完整象棋规则（含马腿、象眼、炮架与将帅照面），支持休闲/标准人机对弈及 5 局经典残局（双车错、马后炮、重炮杀、卧槽马、车马冷着）。

## 本地开发

```bash
npm install
npm run dev
```

## 构建与部署到 Cloudflare

项目已配置好 `wrangler.jsonc`（Workers Static Assets + 自定义域名 `xianwan.dingxiang103.xyz`），推送到 `main` 分支即可通过 Cloudflare Workers Builds 自动构建部署。

手动部署命令：

```bash
npm run build
npx wrangler deploy
```
