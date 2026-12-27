# 维护指南

日常只维护题解、测试和原始笔记。统计、索引和导航数据都从这些文件生成。

算法手记的题面由生成器读取已跟踪的 Go 文件头部题面注释，优先选用当前题解中的版本；不会在浏览器里抓取题库，也不用单独维护一份题面。无法识别题面时，页面会在有链接的情况下引导打开原题。思路和完整实现仍分别来自笔记和题解源文件。

## 日常流程

1. 用 GoLand LeetCode Editor 生成 `leetcode/editor/cn/pXXXX/solution.go`，按需添加同目录的 `*_test.go`，运行改动包的 Go 测试。
2. 思路继续写在 `2026/README.md` 的顶层编号条目中，以页面题号和题名开头；也可写入 `leetcode/editor/cn/doc/note/` 下以题号、题名命名的非空 Markdown 文件。空占位和只有标题的路线条目不算题解笔记。
3. 将题解和笔记用 `git add` 暂存，再执行 `git commit`。启用本地 hook 后，提交前自动检查收录情况、生成并暂存索引。
4. 推送到 `master`。Actions 仍会生成索引、运行检查、发布 GitHub Pages，并在需要时回写生成文件；拉取请求只检查，不发布。

提交前检查变更范围，保留题解、测试、笔记及必要的配置；题面缓存、IDE 状态、cookie 和 token 留在本地。提交信息使用 `feat:`、`fix:`、`docs:` 或 `chore:` 加简述。

## 本地提交前校验

每次新克隆仓库后安装一次，需要 Python 3.10 或更新版本，无第三方依赖：

```bash
python3 scripts/pre_commit.py --install
```

安装命令只设置本仓库的 `core.hooksPath=.githooks`，可重复执行。如果已有其他 hook 路径或活动 hook，会提示手工合并，不会直接覆盖。

日常提交可按以下流程操作：

```bash
git add leetcode/editor/cn/p0031/solution.go 2026/README.md
python3 scripts/pre_commit.py --check  # 可选：只读预览，不写文件或暂存区
git commit -m "feat: add daily leetcode solutions"
```

hook 使用暂存区的题解、笔记、元数据和生成脚本，部分暂存时也不会混入未暂存内容；检查通过后自动更新并暂存 `docs/CATALOG.md`、`docs/explorer/data.js`。若生成文件已有未暂存改动，会阻止提交，保留文件供你处理。

检查结果会显示文件和行号：

- `OK`：题解或笔记已被索引实际收录。
- `WARN`：只有标题、TODO 或空笔记暂不收录，仍允许提交。
- `ERROR`：题解路径或题号映射缺失、笔记无法关联题解、题号与题名不符、顶层编号格式错误、题目条目缩进、代码块未闭合或配置/元数据 JSON 格式错误。修正并重新 `git add` 后再提交。

沿用原有格式即可，例如：

```text
51. 31 下一个排列
    // 从右向左找下降位置，交换后翻转右侧。
```

hook 比较 `HEAD` 与暂存区，只阻止本次新增或修改后出现的问题；原有未收录记录、历史题名别称不会阻塞无关提交，数量会在摘要中提示。新增笔记应使用页面题号和正式题名。Go 测试仍按改动包单独运行，收录不代表算法正确或在线判题通过。

请使用“先 `git add`，再普通 `git commit`”的方式。如果 `git commit 文件名`、`--only` 或 IDE 创建了临时暂存区，且本次需要更新索引，hook 会阻止提交并提示上述操作，避免提交后留下反向索引差异。

本地 hook 可由 Git 跳过，也不会随克隆自动启用，因此远端 Actions 继续保留。需要停用时执行 `git config --local --unset core.hooksPath`，之后仍可手工生成索引。

## 需要修改哪里

| 内容 | 修改位置 |
| --- | --- |
| 题解与测试 | 原来的 Go 文件和同目录测试文件 |
| 思路、边界与易错点 | 原始笔记，不另抄一份目录 |
| 缺少映射或其他平台题 | `catalog.config.json` 的 `sources`，参照现有条目补充路径、`id`、`title`，按需补 `url`、`topics` |
| 题名、题型等修正 | 同配置的 `overrides`，键使用页面展示题号 |
| 精选比较路线（可选） | `docs/explorer/learning-paths.js`；每一步写清楚比较什么，相邻步骤说明变化理由 |

标准目录中的数字是插件内部 `questionId`，通过已入库的 `leetcode/editor/cn/all.json` 转换成页面题号，不要直接当成页面题号。该元数据文件由插件维护，索引不使用其中的通过状态。其他平台的编号与 LeetCode 重复时，笔记题名须与 `sources` 配置一致。普通题目关联按题型计算，无需逐题连线。

`docs/explorer/data.js` 和 `docs/CATALOG.md` 是生成结果，不直接编辑。导航统计只从题目记录计算；README 不保存题数、题型统计表或统计图片。收录表示有代码记录，“有测试”表示存在测试文件，都不代表在线判题或测试已通过。

## 本地预览（可选）

新题解和笔记先用 `git add <文件路径>` 纳入 Git，再运行：

```bash
python scripts/build_catalog.py
```

用浏览器打开 `docs/explorer/index.html`。生成脚本只读取 Git 已跟踪的相关文件，不扫描缓存；无需安装前端依赖。

### 2026 交互手册

在仓库根目录运行以下命令，再用浏览器打开 [手册](explorer/handbook/index.html) 或 [练习目录](explorer/handbook/index.html#catalog)。手册入口与复习导航各自独立。手册有自己的年度目录，无需加载完整题库。

```bash
python3 scripts/build_handbook.py
python3 scripts/build_handbook.py --check
```

新增练习仍写到 [2026/README.md](../2026/README.md)。每个章节用 Markdown 标题，每条记录用顶格编号、公开题号和题名。下面的例子会保留两次阅读位置，共用一份实现。

```markdown
# 数组

1. 704 二分查找

   左闭右开，右端点本身不参与比较。

# 再读

1. 704 二分查找

   把目标放在最后一格，检查每轮是否都在缩小区间。
```

- 原文件决定顺序和范围。裸标题、TODO 和没有代码的笔记也保留。可在目录筛选多次出现、待补笔记和待核对代码。题号或平台存疑时先保留原文，核对后再修正来源。
- 代码关联复用题库生成器和 Git 已跟踪的路径。新增题解纳入 Git 后，再运行两个生成器以同步本地题解库和手册。只有独立笔记或代码、未进入年度清单的题不会自动加入手册。原有提交前校验仍独立执行。
- `docs/explorer/handbook/route.js` 是忽略的构建产物，含本版笔记、来源路径和讲解所用的函数。Pages 打包前自动生成，无须提交。已提交的原文链接定位至构建时的版本，本地改动显示标记，避免行号指向旧内容。
- 导读维护在 `handbook/book.js` 的 `guides`，章节没有导读也能显示。比较路径沿用 `docs/explorer/learning-paths.js`，仅显示全部题目都在年度清单内的路径。讲解正文、演示和计算模型分别在 `docs/explorer/handbook/` 下的 `index.html`、`lessons.js` 与 `model.js`。新增记录无需改这些文件。
- 背包练习由 `handbook/transfer.js` 提供。题库中的五题和复习入口沿用 `knapsack-state` 路径。修改后按[背包往返步骤](handbook-study/integration.md)核对手册与题库，尤其注意阅读队列、历史代码版本和手动自评。
- 修改讲解对应的 Go 代码后，运行下方测试并复核高亮与状态转移。可用 `node docs/handbook-study/check_model.cjs` 做有限枚举。枚举和源码锚点不能代替对新算法的正确性检查。

### 预览与 Pages 相同的加载方式

在仓库根目录依次运行，完成后用浏览器打开 `.cache/pages/index.html`。可直接打开本地文件，也可以在这个目录启动静态服务。打包脚本会替换上一次构建的整个目录，请勿在其中维护源文件。

```bash
python3 scripts/build_catalog.py
python3 scripts/build_handbook.py
python3 scripts/build_site.py
```

直接打开 `docs/explorer/index.html` 仍使用完整的 `data.js`，便于离线阅读和调试。Pages 上传 `.cache/pages`。性能对比请使用打包版。

- 打包器把 `style.css` 内联到首页，并将标记区间替换为一个带内容指纹的索引脚本。索引保留笔记搜索、排序、题解版本路径和手册关联题号。调整首页依赖时一并核对 `scripts/build_site.py` 的 `SCRIPTS` 顺序和 HTML 标记。
- 打开题目才请求 `details/` 下对应的题面和各版代码。高亮库在查看含代码的内容时加载，失败仍可看纯文本。手册目录继续使用 `handbook/route.js`，构建时只把有关联代码的题号带给题库。打包后的手册为本地脚本和样式添加内容指纹参数，减少新版正文误用旧缓存的概率。
- 原有 `data.js` 随站保留，用于兼容旧页面。提交钩子和索引回写流程不需要维护新的分片。遇到旧标签页中某题详情持续失败，可刷新索引再打开，部署后旧指纹文件可能已经移除。

### 生成器与导航测试

修改导航或生成脚本后，运行：

```bash
python scripts/build_catalog.py --check
python -m unittest discover -s scripts -p "test_*.py"
node --test scripts/study-model.test.cjs scripts/assets.test.cjs
```

`--check` 只检查是否过期，不写文件；若提示过期，重新生成。Actions 也会运行这些检查。题解代码另跑改动包的 Go 测试。

## 遇到问题

- **新题没出现**：先确认文件已加入 Git，再检查元数据映射；无法识别的文件列在 [待补映射](CATALOG.md#待补映射)，按上表补配置后重新生成。
- **线上没更新**：查看仓库 Actions 的 `Build catalog and deploy Pages`；确认推送分支是 `master`、工作流已启用，Pages 来源是 GitHub Actions。工作流不能回写时，在本地生成并将生成文件一并提交。
- **生成文件有冲突**：保留正确的题解、笔记和配置后重新生成，不逐条手改索引。

插件模板与配置分别见[模板说明](leetcode-editor-template.md)、[配置示例](leetcode-editor-config.example.md)。历史题解保留在 `_legacy/`；需要继续维护时迁入标准题解目录。
