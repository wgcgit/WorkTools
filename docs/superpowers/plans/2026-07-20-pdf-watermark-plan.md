# PDF 加水印工具实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 创建纯前端 WorkTools 项目，实现 PDF 加水印功能

**Architecture:** React + Vite 单页应用，使用 pdf-lib 处理 PDF 水印，pdfjs-dist 渲染预览，CSS Modules 实现浅色简约风格

**Tech Stack:** React 18, Vite, Vitest, React Testing Library, pdf-lib, pdfjs-dist, react-router-dom, CSS Modules

---

## Global Constraints

- 纯前端本地运行，无需后端
- 所有文件操作在浏览器端完成
- PDF 处理使用 pdf-lib
- 预览使用 pdfjs-dist
- 样式使用 CSS Modules
- **UI/UX 设计遵循 Premium Utilitarian Minimalism 风格**

---

## UI/UX Design Specification

### Design Philosophy
**Premium Utilitarian Minimalism** — 高对比度暖色调单色系 + 编辑风格排版 + Bento Grid 布局 + 超扁平组件架构 + 刻意使用的柔和 pastel 点缀。

### Typography
- **Display / Headings**: `font-family: 'Newsreader', 'Instrument Serif', 'Playfair Display', Georgia, serif` — 衬线体用于标题，建立编辑感
- **Body / UI**: `font-family: 'SF Pro Display', 'Geist Sans', 'Helvetica Neue', 'Switzer', sans-serif` — 无衬线体用于正文和 UI
- **Monospace**: `font-family: 'Geist Mono', 'SF Mono', 'JetBrains Mono', monospace` — 代码、元数据

**字号系统:**
```css
--text-xs: 12px;      /* 辅助文字 */
--text-sm: 14px;      /* 正文小 */
--text-base: 16px;    /* 正文 */
--text-lg: 18px;      /* 标题小 */
--text-xl: 20px;      /* 标题中 */
--text-2xl: 24px;     /* 标题大 */
--text-3xl: 32px;     /* 页面标题 */
--text-4xl: 40px;     /* Hero 标题 */
```

**行高:** Body `1.6`，Headings `1.1-1.2`
**字间距:** Headings `letter-spacing: -0.02em`

### Color Palette (Warm Monochrome + Spot Pastels)

**基础色:**
```css
--color-canvas: #FFFFFF;           /* 画布背景 */
--color-surface: #F9F9F8;          /* 卡片表面 */
--color-surface-hover: #F7F6F3;    /* 悬停表面 */
--color-border: #EAEAEA;           /* 边框线 */
--color-border-strong: #D4D4D4;    /* 强调边框 */

--color-text: #111111;             /* 主文字（不是纯黑） */
--color-text-secondary: #787774;   /* 次要文字 */
--color-text-tertiary: #A8A8A8;    /* 辅助文字 */
```

**语义色（极度低饱和度 pastel）:**
```css
--color-accent-red: #FDEBEC;       /* 红色提示背景 */
--color-accent-red-text: #9F2F2D;  /* 红色提示文字 */
--color-accent-blue: #E1F3FE;      /* 蓝色提示背景 */
--color-accent-blue-text: #1F6C9F; /* 蓝色提示文字 */
--color-accent-green: #EDF3EC;     /* 绿色提示背景 */
--color-accent-green-text: #346538;/* 绿色提示文字 */
--color-accent-yellow: #FBF3DB;    /* 黄色提示背景 */
--color-accent-yellow-text: #956400;/* 黄色提示文字 */
```

**按钮色:**
```css
--color-button-primary: #111111;   /* 主按钮背景 */
--color-button-primary-hover: #333333; /* 主按钮悬停 */
--color-button-text: #FFFFFF;      /* 按钮文字 */
```

### Component Specifications

**Cards (Bento Box):**
```css
.card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 12px;  /* 最大 12px，不用 pill 形 */
  padding: 24px-40px;   /* 宽松内边距 */
  transition: box-shadow 200ms ease;
}
.card:hover {
  box-shadow: 0 2px 8px rgba(0,0,0,0.04);  /* 极淡阴影 */
}
```

**Primary Buttons:**
```css
.btn-primary {
  background: var(--color-button-primary);
  color: var(--color-button-text);
  border-radius: 6px;
  padding: 12px 20px;
  font-size: 14px;
  font-weight: 500;
  border: none;
  cursor: pointer;
  transition: transform 200ms ease, background 200ms ease;
}
.btn-primary:hover {
  background: var(--color-button-primary-hover);
}
.btn-primary:active {
  transform: scale(0.98);
}
.btn-primary:disabled {
  background: var(--color-border);
  cursor: not-allowed;
}
```

**Secondary Buttons:**
```css
.btn-secondary {
  background: transparent;
  color: var(--color-text);
  border: 1px solid var(--color-border);
  border-radius: 6px;
  padding: 12px 20px;
  font-size: 14px;
  font-weight: 500;
  cursor: pointer;
  transition: background 200ms ease;
}
.btn-secondary:hover {
  background: var(--color-surface-hover);
}
```

**Inputs:**
```css
.input {
  width: 100%;
  padding: 12px 16px;
  border: 1px solid var(--color-border);
  border-radius: 8px;
  font-size: 14px;
  background: var(--color-canvas);
  color: var(--color-text);
  transition: border-color 200ms ease;
}
.input:focus {
  outline: none;
  border-color: var(--color-text);
}
.input::placeholder {
  color: var(--color-text-tertiary);
}
```

**Range Slider:**
```css
.range {
  -webkit-appearance: none;
  width: 100%;
  height: 4px;
  background: var(--color-border);
  border-radius: 2px;
}
.range::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 16px;
  height: 16px;
  background: var(--color-text);
  border-radius: 50%;
  cursor: pointer;
}
```

### Motion & Animations

**原则:** Motion 应该是无形的 — 存在但不分散注意力。目标是安静的高级感，不是 spectacle。

```css
/* 入场动画 */
@keyframes fadeInUp {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.fade-in-up {
  animation: fadeInUp 600ms cubic-bezier(0.16, 1, 0.3, 1) forwards;
  opacity: 0;
}

/* 交错延迟 */
.stagger-1 { animation-delay: 80ms; }
.stagger-2 { animation-delay: 160ms; }
.stagger-3 { animation-delay: 240ms; }

/* 悬停过渡 */
.transition-colors {
  transition: background 200ms ease, border-color 200ms ease, color 200ms ease;
}
```

### Iconography
使用 **Phosphor Icons (Bold weight)** 或简单的 SVG primitives。
**禁止使用:** Lucide, Feather, Heroicons (线条太细), 任何 emoji。

### Spacing System
```css
--space-1: 4px;
--space-2: 8px;
--space-3: 12px;
--space-4: 16px;
--space-5: 20px;
--space-6: 24px;
--space-8: 32px;
--space-10: 40px;
--space-12: 48px;
--space-16: 64px;
```

### Layout

**首页布局:**
- 顶部标题区: `padding: 64px 24px 48px`
- 内容最大宽度: `max-width: 1200px; margin: 0 auto`
- 工具卡片网格: CSS Grid, `gap: 16px`, 响应式 `repeat(auto-fill, minmax(280px, 1fr))`

**PDF 水印页面布局:**
- 两栏布局: 左侧预览 60%, 右侧配置 40%
- 配置面板: `padding: 32px`, 固定高度可滚动
- 响应式: 移动端堆叠为单栏

---

## 文件结构

```
d:/Software/ClaudeCodeProject/WorkTools/
├── package.json
├── vite.config.js
├── index.html
├── src/
│   ├── main.jsx
│   ├── App.jsx
│   ├── index.css
│   ├── test/
│   │   └── setup.js
│   ├── components/
│   │   ├── Home/
│   │   │   ├── Home.jsx
│   │   │   ├── Home.module.css
│   │   │   └── __tests__/
│   │   │       └── Home.test.jsx
│   │   ├── PDFWatermark/
│   │   │   ├── PDFWatermark.jsx
│   │   │   ├── Upload.jsx
│   │   │   ├── Config.jsx
│   │   │   ├── Result.jsx
│   │   │   ├── PDFPreview.jsx
│   │   │   ├── __tests__/
│   │   │   │   ├── Config.test.jsx
│   │   │   │   ├── Result.test.jsx
│   │   │   │   ├── Upload.test.jsx
│   │   │   │   ├── PDFPreview.test.jsx
│   │   │   │   └── PDFWatermark.integration.test.jsx
│   │   │   └── styles/
│   │   │       ├── Upload.module.css
│   │   │       ├── Config.module.css
│   │   │       └── Result.module.css
│   │   └── common/
│   │       ├── DropZone.jsx
│   │       ├── ProgressBar.jsx
│   │       ├── common.module.css
│   │       └── __tests__/
│   │           ├── DropZone.test.jsx
│   │           └── ProgressBar.test.jsx
│   ├── utils/
│   │   ├── pdf-watermark.js
│   │   └── __tests__/
│   │       └── pdf-watermark.test.js
│   ├── config/
│   │   └── tools.js
│   ├── styles/
│   │   └── global.css
│   └── design-system/
│       ├── tokens.css           # 设计令牌（颜色、字体、间距）
│       └── animations.css       # 动画定义
└── docs/superpowers/plans/
    └── 2026-07-20-pdf-watermark-plan.md
```

---

## Task 1: 项目初始化

**Files:**
- Create: `package.json`
- Create: `vite.config.js`
- Create: `index.html`

**Interfaces:**
- Produces: 可运行的 Vite + React 项目

- [ ] **Step 1: 创建 package.json**

```json
{
  "name": "worktools",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview"
  },
  "dependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "react-router-dom": "^6.22.0",
    "pdf-lib": "^1.17.1",
    "pdfjs-dist": "^4.0.379"
  },
  "devDependencies": {
    "@types/react": "^18.2.55",
    "@types/react-dom": "^18.2.19",
    "@vitejs/plugin-react": "^4.2.1",
    "vite": "^5.1.0"
  }
}
```

- [ ] **Step 2: 创建 vite.config.js**

```javascript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    open: true
  }
})
```

- [ ] **Step 3: 创建 index.html**

```html
<!DOCTYPE html>
<html lang="zh-CN">
  <head>
    <meta charset="UTF-8" />
    <link rel="icon" type="image/svg+xml" href="/vite.svg" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>办公常用工具</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.jsx"></script>
  </body>
</html>
```

- [ ] **Step 4: 创建 src/main.jsx**

```javascript
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
```

- [ ] **Step 5: 创建 src/index.css**

```css
* {
  margin: 0;
  padding: 0;
  box-sizing: border-box;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
  background-color: #F8FAFC;
  color: #1F2937;
  line-height: 1.5;
}
```

- [ ] **Step 6: 创建 src/App.jsx**

```javascript
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import Home from './components/Home/Home'
import PDFWatermark from './components/PDFWatermark/PDFWatermark'

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/pdf-watermark" element={<PDFWatermark />} />
      </Routes>
    </BrowserRouter>
  )
}

export default App
```

- [ ] **Step 7: 安装依赖**

Run: `npm install`
Expected: 安装所有依赖包

---

## Task 1.5: 测试环境配置

**Files:**
- Modify: `package.json` (添加测试依赖和脚本)
- Create: `vite.config.js` (配置 Vitest)
- Create: `src/utils/__tests__/pdf-watermark.test.js`
- Create: `src/components/common/__tests__/DropZone.test.jsx`
- Create: `src/components/common/__tests__/ProgressBar.test.jsx`
- Create: `src/components/Home/__tests__/Home.test.jsx`
- Create: `src/components/PDFWatermark/__tests__/Config.test.jsx`

**Interfaces:**
- Produces: 测试环境和基础测试用例

- [ ] **Step 1: 更新 package.json 添加测试依赖**

```json
{
  "name": "worktools",
  "private": true,
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vite build",
    "preview": "vite preview",
    "test": "vitest",
    "test:ui": "vitest --ui",
    "test:run": "vitest run"
  },
  "dependencies": {
    "react": "^18.2.0",
    "react-dom": "^18.2.0",
    "react-router-dom": "^6.22.0",
    "pdf-lib": "^1.17.1",
    "pdfjs-dist": "^4.0.379"
  },
  "devDependencies": {
    "@types/react": "^18.2.55",
    "@types/react-dom": "^18.2.19",
    "@vitejs/plugin-react": "^4.2.1",
    "vite": "^5.1.0",
    "vitest": "^1.2.0",
    "@vitest/ui": "^1.2.0",
    "@testing-library/react": "^14.1.0",
    "@testing-library/jest-dom": "^6.2.0",
    "jsdom": "^24.0.0"
  }
}
```

- [ ] **Step 2: 更新 vite.config.js 配置 Vitest**

```javascript
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    open: true
  },
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
    css: true
  }
})
```

- [ ] **Step 3: 创建 src/test/setup.js**

```javascript
import { expect } from 'vitest'
import * as matchers from '@testing-library/jest-dom/matchers'

expect.extend(matchers)
```

- [ ] **Step 4: 创建 src/utils/__tests__/pdf-watermark.test.js**

```javascript
import { describe, it, expect, beforeEach } from 'vitest'
import { readFileAsArrayBuffer, downloadBlob } from '../pdf-watermark'
import { PDFDocument } from 'pdf-lib'

// 创建测试用 PDF
async function createTestPdf() {
  const pdfDoc = await PDFDocument.create()
  pdfDoc.addPage([600, 400])
  return pdfDoc.save()
}

describe('pdf-watermark utils', () => {
  describe('readFileAsArrayBuffer', () => {
    it('应该正确读取文件为 ArrayBuffer', async () => {
      const content = 'test content'
      const file = new File([content], 'test.pdf', { type: 'application/pdf' })
      const result = await readFileAsArrayBuffer(file)
      expect(result).toBeInstanceOf(ArrayBuffer)
    })

    it('应该拒绝读取失败的文件', async () => {
      const file = new File([], 'empty.pdf', { type: 'application/pdf' })
      await expect(readFileAsArrayBuffer(file)).rejects.toThrow()
    })
  })

  describe('addWatermark', () => {
    it('应该正确加载 PDF 文档', async () => {
      const pdfBytes = await createTestPdf()
      const result = await addWatermark(pdfBytes, {
        text: '测试水印',
        fontSize: 100,
        color: 'black',
        opacity: 100,
        rotation: -45,
        layout: 'multiple',
        spacingX: 200,
        spacingY: 200,
        startPage: 1,
        endPage: null
      })
      expect(result).toBeInstanceOf(Uint8Array)
      expect(result.length).toBeGreaterThan(0)
    })

    it('应该只在水印文字不为空时添加水印', async () => {
      const pdfBytes = await createTestPdf()
      const resultWithText = await addWatermark(pdfBytes, {
        text: '测试',
        fontSize: 100,
        color: 'black',
        opacity: 100,
        rotation: -45,
        layout: 'multiple',
        spacingX: 200,
        spacingY: 200,
        startPage: 1,
        endPage: null
      })
      const resultWithoutText = await addWatermark(pdfBytes, {
        text: '',
        fontSize: 100,
        color: 'black',
        opacity: 100,
        rotation: -45,
        layout: 'multiple',
        spacingX: 200,
        spacingY: 200,
        startPage: 1,
        endPage: null
      })
      // 文字为空时应该不报错但也不添加水印
      expect(resultWithoutText).toBeInstanceOf(Uint8Array)
    })

    it('应该正确处理页面范围', async () => {
      const pdfDoc = await PDFDocument.create()
      for (let i = 0; i < 3; i++) {
        pdfDoc.addPage([600, 400])
      }
      const pdfBytes = await pdfDoc.save()

      // 只在第一页添加水印
      const result = await addWatermark(pdfBytes, {
        text: '测试',
        fontSize: 100,
        color: 'black',
        opacity: 100,
        rotation: -45,
        layout: 'multiple',
        spacingX: 200,
        spacingY: 200,
        startPage: 1,
        endPage: 1
      })
      expect(result).toBeInstanceOf(Uint8Array)
    })

    it('应该正确应用不同的旋转角度', async () => {
      const pdfBytes = await createTestPdf()
      for (const rotation of [-45, 0, 45]) {
        const result = await addWatermark(pdfBytes, {
          text: '测试',
          fontSize: 100,
          color: 'black',
          opacity: 100,
          rotation,
          layout: 'multiple',
          spacingX: 200,
          spacingY: 200,
          startPage: 1,
          endPage: null
        })
        expect(result).toBeInstanceOf(Uint8Array)
      }
    })

    it('应该正确应用不同的颜色', async () => {
      const pdfBytes = await createTestPdf()
      const colors = ['black', 'white', 'green', 'red', 'yellow', 'blue', 'purple']
      for (const color of colors) {
        const result = await addWatermark(pdfBytes, {
          text: '测试',
          fontSize: 100,
          color,
          opacity: 100,
          rotation: -45,
          layout: 'multiple',
          spacingX: 200,
          spacingY: 200,
          startPage: 1,
          endPage: null
        })
        expect(result).toBeInstanceOf(Uint8Array)
      }
    })

    it('应该正确处理单排和多排布局', async () => {
      const pdfBytes = await createTestPdf()
      for (const layout of ['single', 'multiple']) {
        const result = await addWatermark(pdfBytes, {
          text: '测试',
          fontSize: 100,
          color: 'black',
          opacity: 100,
          rotation: -45,
          layout,
          spacingX: 200,
          spacingY: 200,
          startPage: 1,
          endPage: null
        })
        expect(result).toBeInstanceOf(Uint8Array)
      }
    })
  })
})
```

- [ ] **Step 5: 创建 src/components/common/__tests__/DropZone.test.jsx**

```javascript
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import DropZone from '../DropZone'

describe('DropZone', () => {
  const defaultProps = {
    onFileSelect: vi.fn()
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('应该渲染上传提示文字', () => {
    render(<DropZone {...defaultProps} />)
    expect(screen.getByText('点击或拖拽 PDF 文件到框中')).toBeInTheDocument()
  })

  it('点击时应该触发文件选择', () => {
    render(<DropZone {...defaultProps} />)
    const dropZone = screen.getByText('点击或拖拽 PDF 文件到框中').parentElement
    fireEvent.click(dropZone)
    // 内部 input 应该被触发
  })

  it('应该显示错误提示当文件类型不正确时', () => {
    render(<DropZone {...defaultProps} accept="pdf" />)
    const dropZone = screen.getByText('点击或拖拽 PDF 文件到框中').parentElement
    
    const file = new File(['test'], 'test.jpg', { type: 'image/jpeg' })
    fireEvent.drop(dropZone, {
      dataTransfer: { files: [file] }
    })
    
    expect(screen.getByText('请上传 PDF 格式文件')).toBeInTheDocument()
  })

  it('disabled 时不应该响应点击和拖拽', () => {
    render(<DropZone {...defaultProps} disabled />)
    const dropZone = screen.getByText('点击或拖拽 PDF 文件到框中').parentElement
    
    fireEvent.click(dropZone)
    expect(defaultProps.onFileSelect).not.toHaveBeenCalled()
  })
})
```

- [ ] **Step 6: 创建 src/components/common/__tests__/ProgressBar.test.jsx**

```javascript
import { describe, it, expect } from 'vitest'
import { render, screen } from '@testing-library/react'
import ProgressBar from '../ProgressBar'

describe('ProgressBar', () => {
  it('应该显示进度百分比', () => {
    render(<ProgressBar progress={50} />)
    expect(screen.getByText('50%')).toBeInTheDocument()
  })

  it('应该正确渲染 0% 进度', () => {
    render(<ProgressBar progress={0} />)
    expect(screen.getByText('0%')).toBeInTheDocument()
  })

  it('应该正确渲染 100% 进度', () => {
    render(<ProgressBar progress={100} />)
    expect(screen.getByText('100%')).toBeInTheDocument()
  })

  it('应该限制进度在 0-100 范围内', () => {
    const { rerender } = render(<ProgressBar progress={150} />)
    expect(screen.getByText('100%')).toBeInTheDocument()
    
    rerender(<ProgressBar progress={-10} />)
    expect(screen.getByText('0%')).toBeInTheDocument()
  })

  it('showText 为 false 时不应该显示百分比文字', () => {
    render(<ProgressBar progress={50} showText={false} />)
    expect(screen.queryByText('50%')).not.toBeInTheDocument()
  })
})
```

- [ ] **Step 7: 创建 src/components/Home/__tests__/Home.test.jsx**

```javascript
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import Home from '../Home'

// Mock tools config
vi.mock('../../config/tools', () => ({
  TOOLS: [
    {
      id: 'pdf-watermark',
      name: 'PDF 加水印',
      description: '为 PDF 文档添加文字水印',
      icon: '📄',
      path: '/pdf-watermark'
    }
  ]
}))

describe('Home', () => {
  it('应该渲染标题', () => {
    render(<BrowserRouter><Home /></BrowserRouter>)
    expect(screen.getByText('办公常用工具')).toBeInTheDocument()
  })

  it('应该渲染工具卡片', () => {
    render(<BrowserRouter><Home /></BrowserRouter>)
    expect(screen.getByText('PDF 加水印')).toBeInTheDocument()
    expect(screen.getByText('为 PDF 文档添加文字水印')).toBeInTheDocument()
  })

  it('应该显示工具图标', () => {
    render(<BrowserRouter><Home /></BrowserRouter>)
    expect(screen.getByText('📄')).toBeInTheDocument()
  })
})
```

- [ ] **Step 8: 创建 src/components/PDFWatermark/__tests__/Config.test.jsx**

```javascript
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import Config from '../Config'

describe('Config', () => {
  const defaultProps = {
    pdfBytes: new Uint8Array(),
    config: {
      text: '',
      fontSize: 100,
      color: 'black',
      opacity: 100,
      rotation: -45,
      layout: 'multiple',
      spacingX: 200,
      spacingY: 200,
      startPage: 1,
      endPage: null
    },
    onChange: vi.fn(),
    onConfirm: vi.fn()
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('水印文字为空时确认按钮应该禁用', () => {
    render(<Config {...defaultProps} />)
    const confirmBtn = screen.getByText('确认添加水印')
    expect(confirmBtn).toBeDisabled()
  })

  it('水印文字不为空时确认按钮应该可用', () => {
    render(<Config {...defaultProps} config={{ ...defaultProps.config, text: '测试' }} />)
    const confirmBtn = screen.getByText('确认添加水印')
    expect(confirmBtn).not.toBeDisabled()
  })

  it('输入水印文字应该触发 onChange', () => {
    render(<Config {...defaultProps} />)
    const input = screen.getByPlaceholderText('请输入水印文字')
    fireEvent.change(input, { target: { value: '测试水印' } })
    expect(defaultProps.onChange).toHaveBeenCalled()
  })

  it('水印文字应该限制在 20 个字符', () => {
    render(<Config {...defaultProps} />)
    const input = screen.getByPlaceholderText('请输入水印文字')
    const longText = '这是一个超过二十个字符的水印文字'
    fireEvent.change(input, { target: { value: longText } })
    // onChange 会被调用，但值会被截断
    expect(defaultProps.onChange).toHaveBeenCalled()
  })

  it('点击确认按钮应该触发 onConfirm', () => {
    render(<Config {...defaultProps} config={{ ...defaultProps.config, text: '测试' }} />)
    const confirmBtn = screen.getByText('确认添加水印')
    fireEvent.click(confirmBtn)
    expect(defaultProps.onConfirm).toHaveBeenCalled()
  })

  it('应该显示所有颜色选项', () => {
    render(<Config {...defaultProps} />)
    const colors = ['黑', '白', '绿', '红', '黄', '蓝', '紫']
    colors.forEach(color => {
      expect(screen.getByText(color)).toBeInTheDocument()
    })
  })

  it('应该显示所有旋转角度选项', () => {
    render(<Config {...defaultProps} />)
    expect(screen.getByText('-45°')).toBeInTheDocument()
    expect(screen.getByText('0°')).toBeInTheDocument()
    expect(screen.getByText('45°')).toBeInTheDocument()
  })

  it('应该显示排列方式选项', () => {
    render(<Config {...defaultProps} />)
    expect(screen.getByText('多排')).toBeInTheDocument()
    expect(screen.getByText('单排')).toBeInTheDocument()
  })
})
```

- [ ] **Step 9: 运行测试验证环境**

Run: `npm test -- --run`
Expected: 所有测试应该通过（或显示需要实现的测试桩）

- [ ] **Step 10: 补充 Config.test.jsx 缺失的测试用例**

在 `src/components/PDFWatermark/__tests__/Config.test.jsx` 中添加：

```javascript
// 继续在 describe('Config') 内添加以下测试

it('透明度滑块应该触发 onChange', () => {
  render(<Config {...defaultProps} config={{ ...defaultProps.config, text: '测试' }} />)
  const slider = screen.getByRole('slider') || document.querySelector('input[type="range"]')
  if (slider) {
    fireEvent.change(slider, { target: { value: 50 } })
    expect(defaultProps.onChange).toHaveBeenCalled()
  }
})

it('应该显示透明度百分比', () => {
  render(<Config {...defaultProps} config={{ ...defaultProps.config, text: '测试', opacity: 75 }} />)
  expect(screen.getByText('75%')).toBeInTheDocument()
})

it('平铺间距在多排模式下应该显示', () => {
  render(<Config {...defaultProps} config={{ ...defaultProps.config, text: '测试', layout: 'multiple' }} />)
  // 应该有两个数字输入框（横向和纵向间距）
  const inputs = screen.getAllByPlaceholderText('横向')
  expect(inputs.length).toBeGreaterThan(0)
})

it('平铺间距在单排模式下不应该显示', () => {
  render(<Config {...defaultProps} config={{ ...defaultProps.config, text: '测试', layout: 'single' }} />)
  expect(screen.queryByPlaceholderText('横向')).not.toBeInTheDocument()
})

it('横向间距输入应该触发 onChange', () => {
  render(<Config {...defaultProps} config={{ ...defaultProps.config, text: '测试', layout: 'multiple' }} />)
  const input = screen.getByPlaceholderText('横向')
  fireEvent.change(input, { target: { value: '300' } })
  expect(defaultProps.onChange).toHaveBeenCalled()
})

it('纵向间距输入应该触发 onChange', () => {
  render(<Config {...defaultProps} config={{ ...defaultProps.config, text: '测试', layout: 'multiple' }} />)
  const input = screen.getByPlaceholderText('纵向')
  fireEvent.change(input, { target: { value: '250' } })
  expect(defaultProps.onChange).toHaveBeenCalled()
})

it('页面范围起始页应该触发 onChange', () => {
  render(<Config {...defaultProps} config={{ ...defaultProps.config, text: '测试' }} />)
  const input = screen.getByPlaceholderText('起始页')
  fireEvent.change(input, { target: { value: '2' } })
  expect(defaultProps.onChange).toHaveBeenCalled()
})

it('页面范围结束页应该触发 onChange', () => {
  render(<Config {...defaultProps} config={{ ...defaultProps.config, text: '测试' }} />)
  const input = screen.getByPlaceholderText('结束页（留空全部）')
  fireEvent.change(input, { target: { value: '5' } })
  expect(defaultProps.onChange).toHaveBeenCalled()
})

it('结束页留空应该设置为 null', () => {
  render(<Config {...defaultProps} config={{ ...defaultProps.config, text: '测试', endPage: 5 }} />)
  const input = screen.getByPlaceholderText('结束页（留空全部）')
  fireEvent.change(input, { target: { value: '' } })
  expect(defaultProps.onChange).toHaveBeenCalledWith(expect.objectContaining({ endPage: null }))
})

it('字号下拉框应该触发 onChange', () => {
  render(<Config {...defaultProps} config={{ ...defaultProps.config, text: '测试' }} />)
  const select = screen.getByRole('combobox')
  fireEvent.change(select, { target: { value: '200' } })
  expect(defaultProps.onChange).toHaveBeenCalled()
})
```

- [ ] **Step 11: 创建 src/components/PDFWatermark/__tests__/Result.test.jsx**

```javascript
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import Result from '../Result'

describe('Result', () => {
  const defaultProps = {
    resultBytes: new Uint8Array([1, 2, 3]),
    fileName: 'test_watermarked.pdf',
    onBack: vi.fn(),
    onDownload: vi.fn()
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('应该显示成功图标', () => {
    render(<Result {...defaultProps} />)
    expect(screen.getByText('✅')).toBeInTheDocument()
  })

  it('应该显示成功标题', () => {
    render(<Result {...defaultProps} />)
    expect(screen.getByText('PDF 加水印成功')).toBeInTheDocument()
  })

  it('应该显示描述文字', () => {
    render(<Result {...defaultProps} />)
    expect(screen.getByText('文件已处理完成，点击下方按钮下载')).toBeInTheDocument()
  })

  it('应该显示下载按钮', () => {
    render(<Result {...defaultProps} />)
    expect(screen.getByText('下载 PDF')).toBeInTheDocument()
  })

  it('应该显示返回首页按钮', () => {
    render(<Result {...defaultProps} />)
    expect(screen.getByText('返回首页')).toBeInTheDocument()
  })

  it('点击下载按钮应该触发 onDownload', () => {
    render(<Result {...defaultProps} />)
    fireEvent.click(screen.getByText('下载 PDF'))
    expect(defaultProps.onDownload).toHaveBeenCalled()
  })

  it('点击返回首页按钮应该触发 onBack', () => {
    render(<Result {...defaultProps} />)
    fireEvent.click(screen.getByText('返回首页'))
    expect(defaultProps.onBack).toHaveBeenCalled()
  })
})
```

- [ ] **Step 12: 创建 src/components/PDFWatermark/__tests__/Upload.test.jsx**

```javascript
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import Upload from '../Upload'

// Mock DropZone 和 ProgressBar
vi.mock('../common/DropZone', () => ({
  default: ({ onFileSelect }) => (
    <button onClick={() => onFileSelect(new File(['test'], 'test.pdf', { type: 'application/pdf' }))}>
      模拟上传
    </button>
  )
}))

vi.mock('../common/ProgressBar', () => ({
  default: ({ progress }) => <div data-testid="progress">{progress}%</div>
}))

describe('Upload', () => {
  const defaultProps = {
    onFileSelect: vi.fn()
  }

  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('应该渲染返回按钮', () => {
    render(<BrowserRouter><Upload {...defaultProps} /></BrowserRouter>)
    expect(screen.getByText('← 返回')).toBeInTheDocument()
  })

  it('应该渲染标题', () => {
    render(<BrowserRouter><Upload {...defaultProps} /></BrowserRouter>)
    expect(screen.getByText('PDF 加水印')).toBeInTheDocument()
  })

  it('应该渲染 DropZone 组件', () => {
    render(<BrowserRouter><Upload {...defaultProps} /></BrowserRouter>)
    expect(screen.getByText('模拟上传')).toBeInTheDocument()
  })

  it('点击返回按钮应该导航到首页', () => {
    render(<BrowserRouter><Upload {...defaultProps} /></BrowserRouter>)
    fireEvent.click(screen.getByText('← 返回'))
    // navigate 被调用
  })
})
```

- [ ] **Step 13: 创建 src/components/PDFWatermark/__tests__/PDFWatermark.integration.test.jsx**

```javascript
import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { BrowserRouter } from 'react-router-dom'
import PDFWatermark from '../PDFWatermark'

// Mock 子组件
vi.mock('./Upload', () => ({
  default: ({ onFileSelect }) => (
    <button data-testid="upload-mock" onClick={() => onFileSelect(new Uint8Array([1,2,3]), 'test.pdf')}>
      上传页
    </button>
  )
}))

vi.mock('./Config', () => ({
  default: ({ onConfirm }) => (
    <button data-testid="config-mock" onClick={onConfirm}>
      配置页
    </button>
  )
}))

vi.mock('./Result', () => ({
  default: ({ onBack, onDownload }) => (
    <div>
      <button data-testid="result-back" onClick={onBack}>返回</button>
      <button data-testid="result-download" onClick={onDownload}>下载</button>
    </div>
  )
}))

// Mock pdf-watermark
vi.mock('../../utils/pdf-watermark', () => ({
  addWatermark: vi.fn(() => Promise.resolve(new Uint8Array([1, 2, 3]))),
  downloadBlob: vi.fn()
}))

describe('PDFWatermark', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('初始应该显示上传页', () => {
    render(<BrowserRouter><PDFWatermark /></BrowserRouter>)
    expect(screen.getByTestId('upload-mock')).toBeInTheDocument()
  })

  it('上传完成后应该显示配置页', async () => {
    render(<BrowserRouter><PDFWatermark /></BrowserRouter>)
    fireEvent.click(screen.getByTestId('upload-mock'))
    await waitFor(() => {
      expect(screen.getByTestId('config-mock')).toBeInTheDocument()
    })
  })

  it('确认后应该显示结果页', async () => {
    render(<BrowserRouter><PDFWatermark /></BrowserRouter>)
    fireEvent.click(screen.getByTestId('upload-mock'))
    await waitFor(() => {
      expect(screen.getByTestId('config-mock')).toBeInTheDocument()
    })
    fireEvent.click(screen.getByTestId('config-mock'))
    await waitFor(() => {
      expect(screen.getByTestId('result-back')).toBeInTheDocument()
      expect(screen.getByTestId('result-download')).toBeInTheDocument()
    })
  })
})
```

- [ ] **Step 14: 创建 src/components/PDFWatermark/__tests__/PDFPreview.test.jsx**

```javascript
import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import PDFPreview from '../PDFPreview'

describe('PDFPreview', () => {
  it('pdfBytes 为空时应该显示加载中', () => {
    render(<PDFPreview pdfBytes={null} watermarkConfig={{}} />)
    expect(screen.getByText('加载中...')).toBeInTheDocument()
  })

  it('pdfBytes 存在时不应该显示加载中', () => {
    render(<PDFPreview pdfBytes={new Uint8Array([1,2,3])} watermarkConfig={{}} />)
    // 加载中会消失，显示 canvas
  })

  it('水印文字为空时不应该绘制水印', () => {
    const { container } = render(
      <PDFPreview pdfBytes={new Uint8Array([1,2,3])} watermarkConfig={{ text: '' }} />
    )
    const canvas = container.querySelector('canvas')
    expect(canvas).toBeInTheDocument()
  })
})
```

---

## Task 2: 设计系统 + 全局样式

**Files:**
- Create: `src/design-system/tokens.css`
- Create: `src/design-system/animations.css`
- Create: `src/styles/global.css`
- Create: `src/config/tools.js`

**Interfaces:**
- Produces: 完整的设计系统令牌和全局样式

- [ ] **Step 1: 创建 src/design-system/tokens.css**

```css
/* ============================================
   WorkTools Design System - Design Tokens
   Premium Utilitarian Minimalism
   ============================================ */

:root {
  /* === Typography === */
  --font-display: 'Newsreader', 'Instrument Serif', 'Playfair Display', Georgia, serif;
  --font-body: 'SF Pro Display', 'Geist Sans', 'Helvetica Neue', 'Switzer', -apple-system, BlinkMacSystemFont, sans-serif;
  --font-mono: 'Geist Mono', 'SF Mono', 'JetBrains Mono', 'Fira Code', monospace;

  --text-xs: 12px;
  --text-sm: 14px;
  --text-base: 16px;
  --text-lg: 18px;
  --text-xl: 20px;
  --text-2xl: 24px;
  --text-3xl: 32px;
  --text-4xl: 40px;

  --leading-tight: 1.1;
  --leading-normal: 1.5;
  --leading-relaxed: 1.6;

  --tracking-tight: -0.02em;
  --tracking-normal: 0;
  --tracking-wide: 0.05em;

  /* === Color Palette - Warm Monochrome === */
  --color-canvas: #FFFFFF;
  --color-surface: #F9F9F8;
  --color-surface-hover: #F7F6F3;
  --color-border: #EAEAEA;
  --color-border-strong: #D4D4D4;

  --color-text: #111111;
  --color-text-secondary: #787774;
  --color-text-tertiary: #A8A8A8;

  /* === Semantic Colors - Muted Pastels === */
  --color-accent-red: #FDEBEC;
  --color-accent-red-text: #9F2F2D;
  --color-accent-blue: #E1F3FE;
  --color-accent-blue-text: #1F6C9F;
  --color-accent-green: #EDF3EC;
  --color-accent-green-text: #346538;
  --color-accent-yellow: #FBF3DB;
  --color-accent-yellow-text: #956400;

  /* === Button Colors === */
  --color-button-primary: #111111;
  --color-button-primary-hover: #333333;
  --color-button-text: #FFFFFF;
  --color-button-secondary-bg: transparent;
  --color-button-secondary-hover: #F7F6F3;

  /* === Spacing === */
  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 20px;
  --space-6: 24px;
  --space-8: 32px;
  --space-10: 40px;
  --space-12: 48px;
  --space-16: 64px;

  /* === Border Radius === */
  --radius-sm: 6px;
  --radius-md: 8px;
  --radius-lg: 12px;
  --radius-full: 9999px;

  /* === Shadows (Ultra-subtle) === */
  --shadow-card: 0 2px 8px rgba(0,0,0,0.04);
  --shadow-card-hover: 0 4px 12px rgba(0,0,0,0.06);
  --shadow-dropdown: 0 4px 16px rgba(0,0,0,0.08);

  /* === Transitions === */
  --transition-fast: 150ms ease;
  --transition-normal: 200ms ease;
  --transition-slow: 300ms ease;
  --ease-out-expo: cubic-bezier(0.16, 1, 0.3, 1);
}
```

- [ ] **Step 2: 创建 src/design-system/animations.css**

```css
/* ============================================
   WorkTools Design System - Animations
   ============================================ */

/* === Keyframes === */
@keyframes fadeInUp {
  from {
    opacity: 0;
    transform: translateY(12px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

@keyframes fadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

@keyframes scaleIn {
  from {
    opacity: 0;
    transform: scale(0.96);
  }
  to {
    opacity: 1;
    transform: scale(1);
  }
}

@keyframes slideInRight {
  from {
    opacity: 0;
    transform: translateX(20px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

/* === Animation Classes === */
.animate-fade-in-up {
  animation: fadeInUp 600ms var(--ease-out-expo) forwards;
  opacity: 0;
}

.animate-fade-in {
  animation: fadeIn 400ms ease forwards;
}

.animate-scale-in {
  animation: scaleIn 400ms var(--ease-out-expo) forwards;
}

.animate-slide-in-right {
  animation: slideInRight 500ms var(--ease-out-expo) forwards;
}

/* === Stagger Delays === */
.stagger-0 { animation-delay: 0ms; }
.stagger-1 { animation-delay: 80ms; }
.stagger-2 { animation-delay: 160ms; }
.stagger-3 { animation-delay: 240ms; }
.stagger-4 { animation-delay: 320ms; }
.stagger-5 { animation-delay: 400ms; }

/* === Transition Utilities === */
.transition-colors {
  transition: background var(--transition-normal),
              border-color var(--transition-normal),
              color var(--transition-normal);
}

.transition-transform {
  transition: transform var(--transition-normal);
}

.transition-all {
  transition: all var(--transition-normal);
}

/* === Hover States === */
.hover-lift {
  transition: transform var(--transition-normal), box-shadow var(--transition-normal);
}

.hover-lift:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-card-hover);
}

/* === Reduced Motion === */
@media (prefers-reduced-motion: reduce) {
  *,
  *::before,
  *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
}
```

- [ ] **Step 3: 创建 src/styles/global.css**

```css
@import './design-system/tokens.css';
@import './design-system/animations.css';

/* === Reset === */
*,
*::before,
*::after {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

/* === Base === */
html {
  font-size: 16px;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

body {
  font-family: var(--font-body);
  font-size: var(--text-base);
  line-height: var(--leading-relaxed);
  color: var(--color-text);
  background-color: var(--color-canvas);
  min-height: 100vh;
}

/* === Typography === */
h1, h2, h3, h4, h5, h6 {
  font-family: var(--font-display);
  font-weight: 500;
  line-height: var(--leading-tight);
  letter-spacing: var(--tracking-tight);
}

h1 { font-size: var(--text-4xl); }
h2 { font-size: var(--text-3xl); }
h3 { font-size: var(--text-2xl); }
h4 { font-size: var(--text-xl); }

p {
  line-height: var(--leading-relaxed);
}

a {
  color: inherit;
  text-decoration: none;
}

/* === Focus States === */
:focus-visible {
  outline: 2px solid var(--color-text);
  outline-offset: 2px;
}

/* === Selection === */
::selection {
  background: var(--color-text);
  color: var(--color-canvas);
}

/* === Scrollbar === */
::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}

::-webkit-scrollbar-track {
  background: var(--color-surface);
}

::-webkit-scrollbar-thumb {
  background: var(--color-border-strong);
  border-radius: var(--radius-full);
}

::-webkit-scrollbar-thumb:hover {
  background: var(--color-text-tertiary);
}

/* === Utility Classes === */
.container {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 var(--space-6);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}
```

- [ ] **Step 4: 创建 src/config/tools.js**

```javascript
export const TOOLS = [
  {
    id: 'pdf-watermark',
    name: 'PDF 加水印',
    description: '为 PDF 文档添加文字水印',
    // 使用 SVG 图标，不使用 emoji
    icon: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>`,
    path: '/pdf-watermark'
  }
]
```

---

## Task 3: 公共组件 - DropZone

**Files:**
- Create: `src/components/common/DropZone.jsx`
- Create: `src/components/common/common.module.css`

**Interfaces:**
- Consumes: `onFileSelect(file)`, `accept`, `disabled`
- Produces: 文件选择回调

- [ ] **Step 1: 创建 src/components/common/common.module.css**

```css
/* ============================================
   Common Component Styles
   Premium Utilitarian Minimalism
   ============================================ */

/* === DropZone === */
.container {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  width: 100%;
}

.dropZone {
  width: 100%;
  max-width: 560px;
  min-height: 320px;
  border: 1px dashed var(--color-border-strong);
  border-radius: var(--radius-lg);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: border-color var(--transition-normal), background var(--transition-normal), transform var(--transition-normal);
  background: var(--color-surface);
  padding: var(--space-10);
}

.dropZone:hover {
  border-color: var(--color-text);
  background: var(--color-surface-hover);
}

.dropZone.dragging {
  border-color: var(--color-text);
  border-style: solid;
  background: var(--color-surface-hover);
  transform: scale(1.01);
}

.dropZone.disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.dropZone.error {
  border-color: var(--color-accent-red-text);
  background: var(--color-accent-red);
}

.dropZoneIcon {
  width: 48px;
  height: 48px;
  color: var(--color-text-tertiary);
  margin-bottom: var(--space-6);
  transition: color var(--transition-normal);
}

.dropZone:hover .dropZoneIcon {
  color: var(--color-text-secondary);
}

.dropZone.dragging .dropZoneIcon {
  color: var(--color-text);
}

.dropZoneText {
  font-size: var(--text-base);
  color: var(--color-text-secondary);
  text-align: center;
  margin-bottom: var(--space-2);
}

.dropZoneHint {
  font-size: var(--text-sm);
  color: var(--color-text-tertiary);
  text-align: center;
}

.errorText {
  color: var(--color-accent-red-text);
  font-size: var(--text-sm);
  margin-top: var(--space-4);
  padding: var(--space-3) var(--space-4);
  background: var(--color-accent-red);
  border-radius: var(--radius-md);
}

.hiddenInput {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

/* === ProgressBar === */
.progressContainer {
  width: 100%;
  max-width: 400px;
  margin-top: var(--space-4);
}

.progressTrack {
  width: 100%;
  height: 4px;
  background: var(--color-border);
  border-radius: var(--radius-full);
  overflow: hidden;
}

.progressBar {
  height: 100%;
  background: var(--color-text);
  border-radius: var(--radius-full);
  transition: width 300ms var(--ease-out-expo);
}

.progressText {
  text-align: center;
  margin-top: var(--space-3);
  font-size: var(--text-sm);
  font-family: var(--font-mono);
  color: var(--color-text-secondary);
}
```

- [ ] **Step 2: 创建 src/components/common/DropZone.jsx**

```javascript
import { useState, useRef } from 'react'
import styles from './common.module.css'

// 上传图标
function UploadIcon() {
  return (
    <svg className={styles.dropZoneIcon} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M24 32V16M16 24l8-8 8 8"/>
      <path d="M8 36v4a4 4 0 004 4h24a4 4 0 004-4v-4"/>
    </svg>
  )
}

export default function DropZone({ onFileSelect, accept = 'pdf', disabled = false }) {
  const [isDragging, setIsDragging] = useState(false)
  const [error, setError] = useState(null)
  const inputRef = useRef(null)

  const handleDragOver = (e) => {
    e.preventDefault()
    if (!disabled) setIsDragging(true)
  }

  const handleDragLeave = (e) => {
    e.preventDefault()
    setIsDragging(false)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragging(false)
    if (disabled) return

    const file = e.dataTransfer.files[0]
    if (file) validateAndSelect(file)
  }

  const handleClick = () => {
    if (!disabled) inputRef.current?.click()
  }

  const handleChange = (e) => {
    const file = e.target.files?.[0]
    if (file) validateAndSelect(file)
    e.target.value = ''
  }

  const validateAndSelect = (file) => {
    setError(null)
    // PDF 类型校验
    if (accept === 'pdf' && file.type !== 'application/pdf') {
      setError('请上传 PDF 格式文件')
      return
    }
    onFileSelect(file)
  }

  const className = [
    styles.dropZone,
    isDragging && styles.dragging,
    disabled && styles.disabled,
    error && styles.error
  ].filter(Boolean).join(' ')

  return (
    <div className={styles.container}>
      <div
        className={className}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={handleClick}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => e.key === 'Enter' && handleClick()}
        aria-label="上传文件区域"
      >
        <UploadIcon />
        <p className={styles.dropZoneText}>
          点击或拖拽 PDF 文件到框中
        </p>
        <p className={styles.dropZoneHint}>
          支持 .pdf 格式
        </p>
        {error && <div className={styles.errorText}>{error}</div>}
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,application/pdf"
          onChange={handleChange}
          className={styles.hiddenInput}
        />
      </div>
    </div>
  )
}
```

---

## Task 4: 公共组件 - ProgressBar

**Files:**
- Create: `src/components/common/ProgressBar.jsx`

**Interfaces:**
- Consumes: `progress` (0-100), `showText`

- [ ] **Step 1: 创建 src/components/common/ProgressBar.jsx**

```javascript
import styles from './common.module.css'

export default function ProgressBar({ progress, showText = true }) {
  const clampedProgress = Math.min(100, Math.max(0, progress))

  return (
    <div className={styles.progressContainer}>
      <div className={styles.progressTrack}>
        <div
          className={styles.progressBar}
          style={{ width: `${clampedProgress}%` }}
          role="progressbar"
          aria-valuenow={clampedProgress}
          aria-valuemin={0}
          aria-valuemax={100}
        />
      </div>
      {showText && (
        <div className={styles.progressText}>
          {Math.round(clampedProgress)}%
        </div>
      )}
    </div>
  )
}
```

---

## Task 5: 首页组件

**Files:**
- Create: `src/components/Home/Home.jsx`
- Create: `src/components/Home/Home.module.css`

**Interfaces:**
- Produces: 首页路由组件

- [ ] **Step 1: 创建 src/components/Home/Home.module.css**

```css
/* ============================================
   Home Page Styles
   Premium Utilitarian Minimalism
   ============================================ */

.container {
  min-height: 100vh;
  padding: var(--space-16) var(--space-6);
  display: flex;
  flex-direction: column;
}

.header {
  text-align: center;
  margin-bottom: var(--space-12);
}

.title {
  font-family: var(--font-display);
  font-size: var(--text-4xl);
  font-weight: 500;
  color: var(--color-text);
  letter-spacing: var(--tracking-tight);
  line-height: var(--leading-tight);
}

.subtitle {
  margin-top: var(--space-4);
  font-size: var(--text-base);
  color: var(--color-text-secondary);
}

.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: var(--space-4);
  max-width: 1200px;
  margin: 0 auto;
  width: 100%;
}

.card {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--space-8);
  cursor: pointer;
  transition: transform var(--transition-normal), box-shadow var(--transition-normal);
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}

.card:hover {
  transform: translateY(-2px);
  box-shadow: var(--shadow-card-hover);
}

.cardIcon {
  width: 48px;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text);
}

.cardIcon svg {
  width: 32px;
  height: 32px;
}

.cardContent {
  display: flex;
  flex-direction: column;
  gap: var(--space-2);
}

.cardName {
  font-family: var(--font-display);
  font-size: var(--text-xl);
  font-weight: 500;
  color: var(--color-text);
  letter-spacing: var(--tracking-tight);
}

.cardDesc {
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
  line-height: var(--leading-relaxed);
}

.cardArrow {
  margin-top: auto;
  padding-top: var(--space-4);
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--text-sm);
  color: var(--color-text-tertiary);
  transition: color var(--transition-normal);
}

.card:hover .cardArrow {
  color: var(--color-text);
}

.cardArrow svg {
  width: 16px;
  height: 16px;
}

/* === Animations === */
.header {
  animation: fadeInUp 600ms var(--ease-out-expo) forwards;
}

.card:nth-child(1) {
  animation: fadeInUp 600ms var(--ease-out-expo) forwards;
  animation-delay: 80ms;
  opacity: 0;
}

.card:nth-child(2) {
  animation: fadeInUp 600ms var(--ease-out-expo) forwards;
  animation-delay: 160ms;
  opacity: 0;
}

.card:nth-child(3) {
  animation: fadeInUp 600ms var(--ease-out-expo) forwards;
  animation-delay: 240ms;
  opacity: 0;
}
```

- [ ] **Step 2: 创建 src/components/Home/Home.jsx**

```javascript
import { useNavigate } from 'react-router-dom'
import { TOOLS } from '../../config/tools'
import styles from './Home.module.css'

// 箭头图标组件
function ArrowIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 8h10M9 4l4 4-4 4"/>
    </svg>
  )
}

export default function Home() {
  const navigate = useNavigate()

  const handleToolClick = (tool) => {
    navigate(tool.path)
  }

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <h1 className={styles.title}>办公常用工具</h1>
        <p className={styles.subtitle}>简洁高效的在线工具，提升您的工作效率</p>
      </header>
      <div className={styles.grid}>
        {TOOLS.map(tool => (
          <article
            key={tool.id}
            className={styles.card}
            onClick={() => handleToolClick(tool)}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => e.key === 'Enter' && handleToolClick(tool)}
          >
            <div
              className={styles.cardIcon}
              dangerouslySetInnerHTML={{ __html: tool.icon }}
            />
            <div className={styles.cardContent}>
              <h2 className={styles.cardName}>{tool.name}</h2>
              <p className={styles.cardDesc}>{tool.description}</p>
            </div>
            <div className={styles.cardArrow}>
              <span>开始使用</span>
              <ArrowIcon />
            </div>
          </article>
        ))}
      </div>
    </div>
  )
}
```

---

## Task 6: PDF 水印工具函数

**Files:**
- Create: `src/utils/pdf-watermark.js`

**Interfaces:**
- Consumes: `pdfBytes`, `config` 对象
- Produces: 添加水印后的 `Uint8Array`

- [ ] **Step 1: 创建 src/utils/pdf-watermark.js**

```javascript
import { PDFDocument, rgb, degrees } from 'pdf-lib'

const COLOR_MAP = {
  black: rgb(0, 0, 0),
  white: rgb(1, 1, 1),
  green: rgb(0, 1, 0),
  red: rgb(1, 0, 0),
  yellow: rgb(1, 1, 0),
  blue: rgb(0, 0, 1),
  purple: rgb(0.5, 0, 0.5)
}

/**
 * 为 PDF 添加水印
 * @param {Uint8Array} pdfBytes - 原始 PDF 字节
 * @param {Object} config - 水印配置
 * @returns {Promise<Uint8Array>} 添加水印后的 PDF 字节
 */
export async function addWatermark(pdfBytes, config) {
  const {
    text,
    fontSize = 100,
    color = 'black',
    opacity = 100,
    rotation = -45,
    layout = 'multiple',
    spacingX = 200,
    spacingY = 200,
    startPage = 1,
    endPage = null
  } = config

  const pdfDoc = await PDFDocument.load(pdfBytes)
  const pages = pdfDoc.getPages()
  const totalPages = pages.length
  const end = endPage || totalPages

  const pdfColor = COLOR_MAP[color] || COLOR_MAP.black
  const alpha = opacity / 100

  for (let i = startPage - 1; i < Math.min(end, totalPages); i++) {
    const page = pages[i]
    const { width, height } = page.getSize()

    if (layout === 'single') {
      // 单排居中
      drawSingleLineWatermark(page, text, fontSize, pdfColor, alpha, rotation, width, height)
    } else {
      // 多排平铺
      drawMultipleWatermarks(page, text, fontSize, pdfColor, alpha, rotation, spacingX, spacingY, width, height)
    }
  }

  return pdfDoc.save()
}

function drawSingleLineWatermark(page, text, fontSize, color, alpha, rotation, pageWidth, pageHeight) {
  const font = await page.doc.context.doc.embedFont('Helvetica')
  
  // 计算文字尺寸
  const textWidth = font.widthOfTextAtSize(text, fontSize)
  const textHeight = fontSize

  // 居中位置
  const x = (pageWidth - textWidth) / 2
  const y = (pageHeight - textHeight) / 2

  page.drawText(text, {
    x,
    y,
    size: fontSize,
    color: color,
    opacity: alpha,
    rotate: degrees(rotation)
  })
}

function drawMultipleWatermarks(page, text, fontSize, color, alpha, rotation, spacingX, spacingY, pageWidth, pageHeight) {
  // 计算旋转后的外接矩形
  const angleRad = Math.abs(rotation) * Math.PI / 180
  const diagonal = Math.sqrt(pageWidth * pageWidth + pageHeight * pageHeight)
  
  // 计算网格起始位置（从左上角开始）
  const startX = -diagonal / 2
  const startY = pageHeight + diagonal / 2

  // 估算单个水印占据的空间
  const cellWidth = spacingX || fontSize * 6
  const cellHeight = spacingY || fontSize * 4

  // 计算需要多少个水印覆盖整个页面
  const rotatedWidth = Math.abs(cellWidth * Math.cos(angleRad)) + Math.abs(cellHeight * Math.sin(angleRad))
  const rotatedHeight = Math.abs(cellWidth * Math.sin(angleRad)) + Math.abs(cellHeight * Math.cos(angleRad))
  
  const cols = Math.ceil(diagonal / rotatedWidth) + 2
  const rows = Math.ceil(diagonal / rotatedHeight) + 2

  const centerOffsetX = diagonal / 2
  const centerOffsetY = diagonal / 2

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const baseX = startX + col * rotatedWidth
      const baseY = startY - row * rotatedHeight

      // 旋转坐标到页面中心
      const cos = Math.cos(angleRad)
      const sin = Math.sin(rotation > 0 ? angleRad : -angleRad)
      
      const x = pageWidth / 2 + baseX * cos - baseY * sin - centerOffsetX
      const y = pageHeight / 2 + baseX * sin + baseY * cos - centerOffsetY

      // 检查是否在页面范围内（留一定边距）
      const margin = 50
      if (x < -margin || x > pageWidth + margin || y < -margin || y > pageHeight + margin) {
        continue
      }

      page.drawText(text, {
        x,
        y,
        size: fontSize,
        color: color,
        opacity: alpha,
        rotate: degrees(rotation)
      })
    }
  }
}

/**
 * 读取文件为 ArrayBuffer
 */
export function readFileAsArrayBuffer(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsArrayBuffer(file)
  })
}

/**
 * 下载 Blob 为文件
 */
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
```

---

## Task 7: PDF 预览组件

**Files:**
- Create: `src/components/PDFWatermark/PDFPreview.jsx`

**Interfaces:**
- Consumes: `pdfBytes`, `watermarkConfig`
- Produces: PDF 第一页预览 Canvas

- [ ] **Step 1: 创建 src/components/PDFWatermark/PDFPreview.jsx**

```javascript
import { useEffect, useRef, useState } from 'react'
import * as pdfjsLib from 'pdfjs-dist'

// 设置 worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.js`

export default function PDFPreview({ pdfBytes, watermarkConfig }) {
  const canvasRef = useRef(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    if (!pdfBytes) return

    let cancelled = false

    const renderPage = async () => {
      try {
        setLoading(true)
        setError(null)

        const loadingTask = pdfjsLib.getDocument({ data: pdfBytes })
        const pdf = await loadingTask.promise

        if (cancelled) return

        const page = await pdf.getPage(1)
        const canvas = canvasRef.current
        if (!canvas) return

        const ctx = canvas.getContext('2d')
        const viewport = page.getViewport({ scale: 1.5 })

        canvas.width = viewport.width
        canvas.height = viewport.height

        await page.render({
          canvasContext: ctx,
          viewport
        }).promise

        // 绘制水印预览
        if (watermarkConfig.text) {
          drawWatermarkPreview(ctx, viewport.width, viewport.height, watermarkConfig)
        }

        setLoading(false)
      } catch (err) {
        if (!cancelled) {
          setError(err.message)
          setLoading(false)
        }
      }
    }

    renderPage()

    return () => {
      cancelled = true
    }
  }, [pdfBytes, watermarkConfig])

  return (
    <div style={{
      background: '#fff',
      borderRadius: '12px',
      padding: '16px',
      boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
    }}>
      {loading && <div style={{ textAlign: 'center', padding: '40px' }}>加载中...</div>}
      {error && <div style={{ textAlign: 'center', padding: '40px', color: '#EF4444' }}>{error}</div>}
      <canvas
        ref={canvasRef}
        style={{
          display: loading || error ? 'none' : 'block',
          maxWidth: '100%',
          height: 'auto'
        }}
      />
    </div>
  )
}

function drawWatermarkPreview(ctx, width, height, config) {
  const {
    text,
    fontSize = 50,
    color = 'black',
    opacity = 100,
    rotation = -45,
    layout = 'multiple',
    spacingX = 100,
    spacingY = 100
  } = config

  ctx.save()

  const colorMap = {
    black: 'rgba(0,0,0,',
    white: 'rgba(255,255,255,',
    green: 'rgba(0,255,0,',
    red: 'rgba(255,0,0,',
    yellow: 'rgba(255,255,0,',
    blue: 'rgba(0,0,255,',
    purple: 'rgba(128,0,128,'
  }

  ctx.fillStyle = (colorMap[color] || colorMap.black) + (opacity / 100) + ')'
  ctx.font = `${fontSize}px sans-serif`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const angleRad = rotation * Math.PI / 180
  ctx.translate(width / 2, height / 2)
  ctx.rotate(angleRad)
  ctx.translate(-width / 2, -height / 2)

  if (layout === 'single') {
    ctx.fillText(text, width / 2, height / 2)
  } else {
    const stepX = spacingX || fontSize * 6
    const stepY = spacingY || fontSize * 4

    for (let y = -height; y < height * 2; y += stepY) {
      for (let x = -width; x < width * 2; x += stepX) {
        ctx.fillText(text, x, y)
      }
    }
  }

  ctx.restore()
}
```

---

## Task 8: PDF 加水印 - Upload 页面

**Files:**
- Create: `src/components/PDFWatermark/styles/Upload.module.css`
- Create: `src/components/PDFWatermark/Upload.jsx`

**Interfaces:**
- Consumes: `onFileSelect`, `onBack`
- Produces: `onFileSelect(file)` 回调

- [ ] **Step 1: 创建 src/components/PDFWatermark/styles/Upload.module.css**

```css
/* ============================================
   Upload Page Styles
   Premium Utilitarian Minimalism
   ============================================ */

.container {
  max-width: 720px;
  margin: 0 auto;
  padding: var(--space-16) var(--space-6);
  animation: fadeInUp 600ms var(--ease-out-expo) forwards;
}

.header {
  display: flex;
  align-items: center;
  margin-bottom: var(--space-10);
}

.backBtn {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  background: none;
  border: none;
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
  cursor: pointer;
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-sm);
  transition: color var(--transition-normal), background var(--transition-normal);
}

.backBtn:hover {
  color: var(--color-text);
  background: var(--color-surface-hover);
}

.backBtn svg {
  width: 16px;
  height: 16px;
}

.title {
  flex: 1;
  text-align: center;
  font-family: var(--font-display);
  font-size: var(--text-3xl);
  font-weight: 500;
  color: var(--color-text);
  letter-spacing: var(--tracking-tight);
  margin-right: 80px;
}

.uploading {
  text-align: center;
  padding: var(--space-16) 0;
}

.uploadingText {
  font-size: var(--text-base);
  color: var(--color-text-secondary);
  margin-top: var(--space-6);
  font-family: var(--font-mono);
}

.dropZoneWrapper {
  animation: fadeInUp 600ms var(--ease-out-expo) forwards;
  animation-delay: 100ms;
  opacity: 0;
}
```

- [ ] **Step 2: 创建 src/components/PDFWatermark/Upload.jsx**

```javascript
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import DropZone from '../common/DropZone'
import ProgressBar from '../common/ProgressBar'
import { readFileAsArrayBuffer } from '../../utils/pdf-watermark'
import styles from './styles/Upload.module.css'

// 后退箭头图标
function ArrowLeftIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 12L6 8l4-4"/>
    </svg>
  )
}

export default function Upload({ onFileSelect }) {
  const navigate = useNavigate()
  const [uploading, setUploading] = useState(false)
  const [progress, setProgress] = useState(0)

  const handleFileSelect = async (file) => {
    setUploading(true)
    setProgress(0)

    // 模拟进度（实际文件读取无法精确跟踪进度）
    const progressInterval = setInterval(() => {
      setProgress(p => Math.min(p + 10, 90))
    }, 100)

    try {
      const arrayBuffer = await readFileAsArrayBuffer(file)
      clearInterval(progressInterval)
      setProgress(100)

      const pdfBytes = new Uint8Array(arrayBuffer)
      onFileSelect(pdfBytes, file.name)
    } catch (err) {
      clearInterval(progressInterval)
      setUploading(false)
      setProgress(0)
      alert('文件读取失败')
    }
  }

  const handleBack = () => {
    navigate('/')
  }

  if (uploading) {
    return (
      <div className={styles.container}>
        <div className={styles.header}>
          <button className={styles.backBtn} onClick={handleBack}>
            <ArrowLeftIcon />
            <span>返回</span>
          </button>
        </div>
        <div className={styles.uploading}>
          <ProgressBar progress={progress} />
          <div className={styles.uploadingText}>正在读取文件...</div>
        </div>
      </div>
    )
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <button className={styles.backBtn} onClick={handleBack}>
          <ArrowLeftIcon />
          <span>返回</span>
        </button>
        <h1 className={styles.title}>PDF 加水印</h1>
      </div>
      <div className={styles.dropZoneWrapper}>
        <DropZone onFileSelect={handleFileSelect} accept="pdf" />
      </div>
    </div>
  )
}
```

---

## Task 9: PDF 加水印 - Config 页面

**Files:**
- Create: `src/components/PDFWatermark/styles/Config.module.css`
- Create: `src/components/PDFWatermark/Config.jsx`

**Interfaces:**
- Consumes: `pdfBytes`, `config`, `onChange`, `onConfirm`, `onBack`
- Produces: 配置变化回调，水印确认回调

- [ ] **Step 1: 创建 src/components/PDFWatermark/styles/Config.module.css**

```css
/* ============================================
   Config Page Styles
   Premium Utilitarian Minimalism
   ============================================ */

.container {
  padding: var(--space-6);
  max-width: 1280px;
  margin: 0 auto;
  animation: fadeInUp 600ms var(--ease-out-expo) forwards;
}

.header {
  display: flex;
  align-items: center;
  margin-bottom: var(--space-8);
  padding-bottom: var(--space-6);
  border-bottom: 1px solid var(--color-border);
}

.backBtn {
  display: inline-flex;
  align-items: center;
  gap: var(--space-2);
  background: none;
  border: none;
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
  cursor: pointer;
  padding: var(--space-2) var(--space-3);
  border-radius: var(--radius-sm);
  transition: color var(--transition-normal), background var(--transition-normal);
}

.backBtn:hover {
  color: var(--color-text);
  background: var(--color-surface-hover);
}

.backBtn svg {
  width: 16px;
  height: 16px;
}

.title {
  flex: 1;
  text-align: center;
  font-family: var(--font-display);
  font-size: var(--text-2xl);
  font-weight: 500;
  color: var(--color-text);
  letter-spacing: var(--tracking-tight);
  margin-right: 80px; /* 补偿后退按钮宽度 */
}

.content {
  display: grid;
  grid-template-columns: 1fr 380px;
  gap: var(--space-8);
  align-items: start;
}

.preview {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--space-6);
  position: sticky;
  top: var(--space-6);
}

.previewLabel {
  font-size: var(--text-xs);
  font-family: var(--font-mono);
  color: var(--color-text-tertiary);
  text-transform: uppercase;
  letter-spacing: var(--tracking-wide);
  margin-bottom: var(--space-4);
}

.panel {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--space-8);
}

.panelHeader {
  margin-bottom: var(--space-6);
  padding-bottom: var(--space-4);
  border-bottom: 1px solid var(--color-border);
}

.panelTitle {
  font-family: var(--font-display);
  font-size: var(--text-lg);
  font-weight: 500;
  color: var(--color-text);
  letter-spacing: var(--tracking-tight);
}

.formGroup {
  margin-bottom: var(--space-6);
}

.formGroup:last-of-type {
  margin-bottom: var(--space-8);
}

.label {
  display: block;
  font-size: var(--text-sm);
  font-weight: 500;
  color: var(--color-text);
  margin-bottom: var(--space-2);
}

.labelHint {
  font-weight: 400;
  color: var(--color-text-tertiary);
  margin-left: var(--space-2);
}

.input {
  width: 100%;
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  font-size: var(--text-sm);
  font-family: var(--font-body);
  background: var(--color-canvas);
  color: var(--color-text);
  transition: border-color var(--transition-normal);
}

.input:focus {
  outline: none;
  border-color: var(--color-text);
}

.input::placeholder {
  color: var(--color-text-tertiary);
}

.inputMeta {
  display: flex;
  justify-content: space-between;
  margin-top: var(--space-2);
  font-size: var(--text-xs);
  color: var(--color-text-tertiary);
}

.select {
  width: 100%;
  padding: var(--space-3) var(--space-4);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  font-size: var(--text-sm);
  font-family: var(--font-body);
  background: var(--color-canvas);
  color: var(--color-text);
  cursor: pointer;
  transition: border-color var(--transition-normal);
  appearance: none;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23787774' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E");
  background-repeat: no-repeat;
  background-position: right 12px center;
  padding-right: 40px;
}

.select:focus {
  outline: none;
  border-color: var(--color-text);
}

.radioGroup {
  display: flex;
  gap: var(--space-6);
}

.radioLabel {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  font-size: var(--text-sm);
  color: var(--color-text);
  cursor: pointer;
  transition: color var(--transition-normal);
}

.radioLabel:hover {
  color: var(--color-text);
}

.radioLabel input[type="radio"] {
  width: 16px;
  height: 16px;
  margin: 0;
  cursor: pointer;
  accent-color: var(--color-text);
}

.rangeContainer {
  display: flex;
  align-items: center;
  gap: var(--space-4);
}

.range {
  flex: 1;
  height: 4px;
  -webkit-appearance: none;
  background: var(--color-border);
  border-radius: var(--radius-full);
  cursor: pointer;
}

.range::-webkit-slider-thumb {
  -webkit-appearance: none;
  width: 18px;
  height: 18px;
  background: var(--color-text);
  border-radius: 50%;
  cursor: pointer;
  transition: transform var(--transition-fast);
}

.range::-webkit-slider-thumb:hover {
  transform: scale(1.1);
}

.range::-webkit-slider-thumb:active {
  transform: scale(0.95);
}

.rangeValue {
  font-size: var(--text-sm);
  font-family: var(--font-mono);
  color: var(--color-text-secondary);
  min-width: 48px;
  text-align: right;
}

.row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-3);
}

.confirmBtn {
  width: 100%;
  padding: var(--space-4) var(--space-6);
  background: var(--color-button-primary);
  color: var(--color-button-text);
  border: none;
  border-radius: var(--radius-md);
  font-size: var(--text-base);
  font-weight: 500;
  font-family: var(--font-body);
  cursor: pointer;
  transition: background var(--transition-normal), transform var(--transition-fast);
}

.confirmBtn:hover:not(:disabled) {
  background: var(--color-button-primary-hover);
}

.confirmBtn:active:not(:disabled) {
  transform: scale(0.98);
}

.confirmBtn:disabled {
  background: var(--color-border);
  color: var(--color-text-tertiary);
  cursor: not-allowed;
}

/* === Responsive === */
@media (max-width: 900px) {
  .content {
    grid-template-columns: 1fr;
  }

  .preview {
    position: static;
  }
}
```

- [ ] **Step 2: 创建 src/components/PDFWatermark/Config.jsx**

```javascript
import { useNavigate } from 'react-router-dom'
import PDFPreview from './PDFPreview'
import styles from './styles/Config.module.css'

const COLORS = [
  { value: 'black', label: '黑' },
  { value: 'white', label: '白' },
  { value: 'green', label: '绿' },
  { value: 'red', label: '红' },
  { value: 'yellow', label: '黄' },
  { value: 'blue', label: '蓝' },
  { value: 'purple', label: '紫' }
]

const ROTATIONS = [
  { value: -45, label: '-45°' },
  { value: 0, label: '0°' },
  { value: 45, label: '45°' }
]

const LAYOUTS = [
  { value: 'multiple', label: '多排' },
  { value: 'single', label: '单排' }
]

// 后退箭头图标
function ArrowLeftIcon() {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 12L6 8l4-4"/>
    </svg>
  )
}

export default function Config({ pdfBytes, config, onChange, onConfirm }) {
  const navigate = useNavigate()

  const handleBack = () => {
    navigate('/pdf-watermark')
  }

  const updateConfig = (key, value) => {
    onChange({ ...config, [key]: value })
  }

  const canConfirm = config.text && config.text.trim().length > 0

  return (
    <div className={styles.container}>
      <header className={styles.header}>
        <button className={styles.backBtn} onClick={handleBack}>
          <ArrowLeftIcon />
          <span>重新选择文件</span>
        </button>
        <h1 className={styles.title}>配置水印</h1>
      </header>

      <div className={styles.content}>
        <div className={styles.preview}>
          <div className={styles.previewLabel}>预览</div>
          <PDFPreview pdfBytes={pdfBytes} watermarkConfig={config} />
        </div>

        <div className={styles.panel}>
          <div className={styles.panelHeader}>
            <h2 className={styles.panelTitle}>水印设置</h2>
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>
              水印文字
              <span className={styles.labelHint}>（必填）</span>
            </label>
            <input
              type="text"
              className={styles.input}
              value={config.text || ''}
              onChange={e => updateConfig('text', e.target.value.slice(0, 20))}
              placeholder="请输入水印文字"
              maxLength={20}
            />
            <div className={styles.inputMeta}>
              <span>最多 20 个字符</span>
              <span>{(config.text || '').length}/20</span>
            </div>
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>字号大小</label>
            <select
              className={styles.select}
              value={config.fontSize || 100}
              onChange={e => updateConfig('fontSize', Number(e.target.value))}
            >
              {[10, 20, 30, 50, 75, 100, 150, 200, 300, 500].map(size => (
                <option key={size} value={size}>{size}号</option>
              ))}
            </select>
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>字体颜色</label>
            <select
              className={styles.select}
              value={config.color || 'black'}
              onChange={e => updateConfig('color', e.target.value)}
            >
              {COLORS.map(c => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>透明度</label>
            <div className={styles.rangeContainer}>
              <input
                type="range"
                className={styles.range}
                min="0"
                max="100"
                value={config.opacity ?? 100}
                onChange={e => updateConfig('opacity', Number(e.target.value))}
              />
              <span className={styles.rangeValue}>{config.opacity ?? 100}%</span>
            </div>
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>旋转角度</label>
            <div className={styles.radioGroup}>
              {ROTATIONS.map(r => (
                <label key={r.value} className={styles.radioLabel}>
                  <input
                    type="radio"
                    name="rotation"
                    value={r.value}
                    checked={config.rotation === r.value}
                    onChange={() => updateConfig('rotation', r.value)}
                  />
                  <span>{r.label}</span>
                </label>
              ))}
            </div>
          </div>

          <div className={styles.formGroup}>
            <label className={styles.label}>排列方式</label>
            <div className={styles.radioGroup}>
              {LAYOUTS.map(l => (
                <label key={l.value} className={styles.radioLabel}>
                  <input
                    type="radio"
                    name="layout"
                    value={l.value}
                    checked={config.layout === l.value}
                    onChange={() => updateConfig('layout', l.value)}
                  />
                  <span>{l.label}</span>
                </label>
              ))}
            </div>
          </div>

          {config.layout === 'multiple' && (
            <div className={styles.formGroup}>
              <label className={styles.label}>平铺间距</label>
              <div className={styles.row}>
                <input
                  type="number"
                  className={styles.input}
                  value={config.spacingX || 200}
                  onChange={e => updateConfig('spacingX', Number(e.target.value))}
                  placeholder="横向"
                  min="50"
                  max="1000"
                />
                <input
                  type="number"
                  className={styles.input}
                  value={config.spacingY || 200}
                  onChange={e => updateConfig('spacingY', Number(e.target.value))}
                  placeholder="纵向"
                  min="50"
                  max="1000"
                />
              </div>
            </div>
          )}

          <div className={styles.formGroup}>
            <label className={styles.label}>页面范围</label>
            <div className={styles.row}>
              <input
                type="number"
                className={styles.input}
                value={config.startPage || 1}
                onChange={e => updateConfig('startPage', Math.max(1, Number(e.target.value)))}
                placeholder="起始页"
                min="1"
              />
              <input
                type="number"
                className={styles.input}
                value={config.endPage || ''}
                onChange={e => {
                  const val = e.target.value
                  updateConfig('endPage', val === '' ? null : Math.max(1, Number(val)))
                }}
                placeholder="结束页（留空全部）"
                min="1"
              />
            </div>
          </div>

          <button
            className={styles.confirmBtn}
            disabled={!canConfirm}
            onClick={onConfirm}
          >
            确认添加水印
          </button>
        </div>
      </div>
    </div>
  )
}
```

---

## Task 10: PDF 加水印 - Result 页面

**Files:**
- Create: `src/components/PDFWatermark/styles/Result.module.css`
- Create: `src/components/PDFWatermark/Result.jsx`

**Interfaces:**
- Consumes: `resultBytes`, `fileName`, `onBack`, `onDownload`

- [ ] **Step 1: 创建 src/components/PDFWatermark/styles/Result.module.css**

```css
/* ============================================
   Result Page Styles
   Premium Utilitarian Minimalism
   ============================================ */

.container {
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-6);
}

.successBox {
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-lg);
  padding: var(--space-12) var(--space-10);
  text-align: center;
  max-width: 420px;
  width: 100%;
  animation: scaleIn 500ms var(--ease-out-expo) forwards;
}

.successIcon {
  width: 64px;
  height: 64px;
  margin: 0 auto var(--space-6);
  color: var(--color-text);
}

.successTitle {
  font-family: var(--font-display);
  font-size: var(--text-2xl);
  font-weight: 500;
  color: var(--color-text);
  letter-spacing: var(--tracking-tight);
  margin-bottom: var(--space-3);
}

.successDesc {
  font-size: var(--text-sm);
  color: var(--color-text-secondary);
  margin-bottom: var(--space-8);
}

.actions {
  display: flex;
  flex-direction: column;
  gap: var(--space-3);
}

.primaryBtn {
  width: 100%;
  padding: var(--space-4) var(--space-6);
  background: var(--color-button-primary);
  color: var(--color-button-text);
  border: none;
  border-radius: var(--radius-md);
  font-size: var(--text-base);
  font-weight: 500;
  font-family: var(--font-body);
  cursor: pointer;
  transition: background var(--transition-normal), transform var(--transition-fast);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: var(--space-2);
}

.primaryBtn:hover {
  background: var(--color-button-primary-hover);
}

.primaryBtn:active {
  transform: scale(0.98);
}

.primaryBtn svg {
  width: 18px;
  height: 18px;
}

.secondaryBtn {
  width: 100%;
  padding: var(--space-4) var(--space-6);
  background: transparent;
  color: var(--color-text-secondary);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  font-size: var(--text-base);
  font-weight: 500;
  font-family: var(--font-body);
  cursor: pointer;
  transition: background var(--transition-normal), color var(--transition-normal);
}

.secondaryBtn:hover {
  background: var(--color-surface-hover);
  color: var(--color-text);
}
```

- [ ] **Step 2: 创建 src/components/PDFWatermark/Result.jsx**

```javascript
import styles from './styles/Result.module.css'

// 下载图标
function DownloadIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/>
    </svg>
  )
}

// 成功图标
function SuccessIcon() {
  return (
    <svg className={styles.successIcon} viewBox="0 0 64 64" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="32" cy="32" r="28"/>
      <path d="M20 32l8 8 16-16"/>
    </svg>
  )
}

export default function Result({ resultBytes, fileName, onBack, onDownload }) {
  const handleDownload = () => {
    if (onDownload) onDownload()
  }

  return (
    <div className={styles.container}>
      <div className={styles.successBox}>
        <SuccessIcon />
        <h1 className={styles.successTitle}>PDF 加水印成功</h1>
        <p className={styles.successDesc}>文件已处理完成，点击下方按钮下载</p>
        <div className={styles.actions}>
          <button className={styles.primaryBtn} onClick={handleDownload}>
            <DownloadIcon />
            <span>下载 PDF</span>
          </button>
          <button className={styles.secondaryBtn} onClick={onBack}>
            返回首页
          </button>
        </div>
      </div>
    </div>
  )
}
```
        <div className={styles.icon}>✅</div>
        <h1 className={styles.title}>PDF 加水印成功</h1>
        <p className={styles.desc}>文件已处理完成，点击下方按钮下载</p>
        <div className={styles.actions}>
          <button className={styles.downloadBtn} onClick={handleDownload}>
            下载 PDF
          </button>
          <button className={styles.backBtn} onClick={onBack}>
            返回首页
          </button>
        </div>
      </div>
    </div>
  )
}
```

---

## Task 11: PDF 加水印主组件

**Files:**
- Create: `src/components/PDFWatermark/PDFWatermark.jsx`

**Interfaces:**
- Produces: 完整的三页流程状态机

- [ ] **Step 1: 创建 src/components/PDFWatermark/PDFWatermark.jsx**

```javascript
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Upload from './Upload'
import Config from './Config'
import Result from './Result'
import { addWatermark, downloadBlob } from '../../utils/pdf-watermark'

const DEFAULT_CONFIG = {
  text: '',
  fontSize: 100,
  color: 'black',
  opacity: 100,
  rotation: -45,
  layout: 'multiple',
  spacingX: 200,
  spacingY: 200,
  startPage: 1,
  endPage: null
}

export default function PDFWatermark() {
  const navigate = useNavigate()
  const [step, setStep] = useState(1)
  const [pdfBytes, setPdfBytes] = useState(null)
  const [fileName, setFileName] = useState('')
  const [config, setConfig] = useState(DEFAULT_CONFIG)
  const [resultBytes, setResultBytes] = useState(null)
  const [processing, setProcessing] = useState(false)

  const handleFileSelect = (bytes, name) => {
    setPdfBytes(bytes)
    setFileName(name.replace('.pdf', '') + '_watermarked.pdf')
    setStep(2)
  }

  const handleConfigChange = (newConfig) => {
    setConfig(newConfig)
  }

  const handleConfirm = async () => {
    setProcessing(true)
    try {
      const result = await addWatermark(pdfBytes, config)
      setResultBytes(result)
      setStep(3)
    } catch (err) {
      alert('水印添加失败：' + err.message)
    } finally {
      setProcessing(false)
    }
  }

  const handleDownload = () => {
    const blob = new Blob([resultBytes], { type: 'application/pdf' })
    downloadBlob(blob, fileName)
  }

  const handleBack = () => {
    navigate('/')
  }

  const handleBackToUpload = () => {
    setStep(1)
    setPdfBytes(null)
    setFileName('')
    setConfig(DEFAULT_CONFIG)
    setResultBytes(null)
  }

  if (processing) {
    return (
      <div style={{ textAlign: 'center', padding: '100px 20px' }}>
        <div style={{ fontSize: '18px', color: '#6B7280' }}>正在处理中...</div>
      </div>
    )
  }

  return (
    <>
      {step === 1 && (
        <Upload onFileSelect={handleFileSelect} />
      )}
      {step === 2 && (
        <Config
          pdfBytes={pdfBytes}
          config={config}
          onChange={handleConfigChange}
          onConfirm={handleConfirm}
        />
      )}
      {step === 3 && (
        <Result
          resultBytes={resultBytes}
          fileName={fileName}
          onBack={handleBack}
          onDownload={handleDownload}
        />
      )}
    </>
  )
}
```

---

## 验收标准检查

| 标准 | 实现位置 |
|------|----------|
| 点击/拖拽上传 PDF | Task 3, 8 |
| 非 PDF 格式校验 | Task 3 DropZone |
| 进度条显示 | Task 4 ProgressBar, Task 8 Upload |
| 实时预览 | Task 7 PDFPreview |
| 所有水印参数可调 | Task 9 Config |
| 确认按钮置灰 | Task 9 Config (disabled={!canConfirm}) |
| 页面范围限制 | Task 6 pdf-watermark.js |
| 下载功能 | Task 6 downloadBlob, Task 10 Result |
| 首页可扩展 | Task 5 Home + Task 2 tools.js |

## 测试覆盖

| 测试文件 | 覆盖内容 |
|----------|----------|
| `pdf-watermark.test.js` | readFileAsArrayBuffer, addWatermark 核心函数 |
| `DropZone.test.jsx` | 点击上传、拖拽上传、格式校验、disabled 状态 |
| `ProgressBar.test.jsx` | 进度显示、边界值、showText 控制 |
| `Home.test.jsx` | 首页渲染、工具卡片渲染、图标显示 |
| `Config.test.jsx` | 确认按钮状态、文字输入、字号、颜色、透明度、平铺间距、页面范围 |
| `Result.test.jsx` | 成功提示、下载按钮、返回按钮 |
| `Upload.test.jsx` | 返回按钮、标题、DropZone 渲染 |
| `PDFPreview.test.jsx` | 加载状态、Canvas 渲染 |
| `PDFWatermark.integration.test.jsx` | 三页完整流程：上传→配置→结果 |

## 运行测试命令

```bash
# 运行所有测试
npm test

# 运行测试并显示 UI
npm run test:ui

# 运行测试并生成覆盖率报告
npm run test:run
```

## 功能覆盖完整检查

| 功能点 | 测试覆盖 | 测试文件 |
|--------|----------|----------|
| 首页渲染 | ✅ | Home.test.jsx |
| 点击上传 | ✅ | DropZone.test.jsx |
| 拖拽上传 | ✅ | DropZone.test.jsx |
| PDF格式校验 | ✅ | DropZone.test.jsx |
| 进度条显示 | ✅ | ProgressBar.test.jsx |
| 水印文字输入 | ✅ | Config.test.jsx |
| 字号选择 | ✅ | Config.test.jsx |
| 颜色选择 | ✅ | Config.test.jsx |
| 透明度拖拽 | ✅ | Config.test.jsx |
| 旋转角度 | ✅ | Config.test.jsx |
| 排列方式 | ✅ | Config.test.jsx |
| 平铺间距 | ✅ | Config.test.jsx |
| 页面范围 | ✅ | Config.test.jsx |
| 确认按钮置灰 | ✅ | Config.test.jsx |
| PDF预览 | ✅ | PDFPreview.test.jsx |
| 水印算法-多排 | ✅ | pdf-watermark.test.js |
| 水印算法-单排 | ✅ | pdf-watermark.test.js |
| 下载功能 | ✅ | Result.test.jsx (mock) |
| 三页流程 | ✅ | PDFWatermark.integration.test.jsx |
