# 生成架构与扩展边界

Talk2Shape 的课堂编辑器依赖“结构化意图 → 可编辑部件 → 校验 → 课堂保存”这条链路。外部模型接入时应保持这条链路不变。

## AI 的职责

AI 可以负责把自然语言整理成 `Intent JSON`，例如主体、颜色、特征、数量和需要移除的特征。随后服务端调用现有的 `generateSpecFromIntent()` 生成部件化 3D 作品。

AI 不应直接返回 Three.js 场景、二进制网格或不可追踪的顶点数据。这样可以继续支持部件清单、换颜色、换样式、撤销、审核和 GLB/OBJ 导出。

## 统一生成结果

本地引擎、备用引擎和外部引擎都返回同一份结果：

```js
{
  ok: true,
  provider: 'local',
  spec,
  warnings: [],
  elapsedMs: 1200
}
```

进入队列完成态前，结果必须经过 `server/generationContract.js` 和 `web/src/core/validator.js`。校验失败会进入故障切换或失败提示，不会把损坏模型传给学生端。

## 外部模型响应

外部 `/generate` 接口应返回以下任一形式：

```json
{ "intent": { "arch": "vehicle", "variant": "car", "colors": ["#E5482E"] } }
```

或

```json
{ "spec": { "parts": [] }, "warnings": [] }
```

返回原始网格文件、缺少 `parts` 的对象或未校验数据都会被拒绝。

## 解析回归集

`scripts/test-core.js` 现在覆盖小车/汽车/赛车同义词、道具短语、多颜色、并列数量、否定特征、蛋糕层数和建筑层数。新增字段 `negatedFeatures`、`cakeLayer`、`buildingFloor` 用于复述和后续扩展，同时保留 `counts.floor` 兼容已有建筑模板。

## 页面拆分

学生端的输入区已经拆为 `web/src/pages/student/PromptComposer.jsx`。后续可以沿着同样的边界继续拆出确认面板、生成队列、部件编辑器和提交说明面板。状态仍由 `StudentApp` 统一持有，避免拆分后出现多个草稿源。

## 生产配置

外部 API Key 通过 Render Secret 注入。队列默认不再读取数据库中的 `api_key` 字段，只有显式设置 `DTZ_ALLOW_DB_PROVIDER_KEYS=1` 才会启用旧字段兼容。多实例部署时应把内存限流替换为 Redis 或其他共享存储，并继续保持 Origin 校验和 CSRF 防护。

