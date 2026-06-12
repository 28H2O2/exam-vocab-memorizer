# 学术英语社科 · 考试单词记忆助手

基于 `Units_1_2_3_4_9_vocabulary整理.xlsx`（269 个精选学术词汇）打造的精美、专注、高效的本地记忆网站。

**Units 分布**：Unit 1 (54) · Unit 2 (44) · Unit 3 (80) · Unit 4 (64) · Unit 9 (27)

## 核心特色

- **四种高效模式**：闪卡（主力）、选择题、拼写回忆、匹配练习
- **精炼学术美学**：温暖羊皮纸米背景 + 深墨文本 + 单一 teal accent，英文词头使用优雅衬线字体（EB Garamond / Georgia 栈），克制留白
- **简单 SRS**：基于 streak 的待复习推荐
- **本地持久化**：所有掌握度、笔记存在 localStorage，支持一键导出/导入 JSON
- **键盘优先**：空格翻卡、1/2/3 反馈、F/Q/T 切换模式、S 朗读
- **语音朗读**：浏览器原生 SpeechSynthesis（英文）
- **响应式**：桌面大卡片沉浸学习，手机也能顺畅使用
- **零后端**：纯静态，Vite + React + TS + Tailwind + framer-motion

## 快速开始

```bash
cd vocab-memorizer
npm install          # 首次
npm run dev          # 开发预览 http://localhost:5173
npm run build        # 生产构建（dist/）
npm run extract      # 从 data/ 原始 xlsx 重新生成 src/data/words.json（改 Excel 后用）
```

## 从 Excel 更新单词

1. 直接编辑 `data/Units_1_2_3_4_9_vocabulary整理.xlsx`（列保持原样）
2. `npm run extract`
3. 提交 `src/data/words.json` + xlsx 即可

## 键盘快捷键

- **闪卡模式**：空格/点击 翻转、1 认识、2 困难、3 再来、S 朗读
- 全局：F 闪卡 / Q 选择题 / T 拼写 / D 切换「只看待复习」

## 数据与隐私

- 全部数据与进度仅存在浏览器 localStorage
- 提供完整 JSON 导出/导入，支持跨设备 / 备份
- 不联网、不收集任何信息

## 部署到 Vercel（用户手动）

1. 把整个 `vocab-memorizer` 文件夹用 gh cli 推送到 GitHub（见下方）
2. 打开 https://vercel.com/new
3. Import GitHub Repository → 选择你刚创建的仓库
4. Vercel 会自动识别 Vite 项目，点击 Deploy 即可
5. 部署完成后可绑定自定义域名

推荐仓库名：`exam-vocab-memorizer` 或 `academic-english-vocab-trainer`

## gh cli 推送示例（执行前 cd 到 vocab-memorizer）

```bash
git init
git add .
git commit -m "feat: 精美学术英语社科考试单词记忆网站 v1

- 269 词完整数据
- 闪卡 + 选择 + 拼写 + 匹配 四模式
- 本地 SRS 进度 + 导出导入
- 精炼学术美学（frontend-design + huashu 反 slop 原则）"

gh repo create exam-vocab-memorizer --public --source . --remote origin --push
```

推送成功后把仓库地址告诉 Vercel 导入即可。

## 技术说明

- Vite 8 + React 19 + TypeScript
- Tailwind v4 + @tailwindcss/vite
- framer-motion（翻转、进入动效）
- lucide-react（图标）
- sonner（优雅 toast）
- canvas-confetti（里程碑庆祝）
- xlsx（仅 dev 依赖，用于 extract）

## 致谢

数据来源于你的学术英语社科考试单词整理表。  
本项目严格遵循第一性原理与本地可用 skill（frontend-design 主美学、huashu-design 反 slop + 细节哲学、xlsx 数据处理思路）打造。

---

有任何改进想法（增加例句、更多 SRS 参数、PWA 支持等）随时说，代码已为后续扩展做好准备。
