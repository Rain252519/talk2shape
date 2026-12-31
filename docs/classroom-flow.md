# 当堂造课堂主流程

## 主流程图

```mermaid
flowchart LR
  T[教师端\n建班 / 生成任务卡 / 开课] --> C[课堂服务\n任务卡与课堂状态]
  C --> S[学生端\n口述或涂鸦]
  S --> I[意图解析与确认]
  I --> Q[生成队列]
  Q --> L[本地 / 备用 / 外部适配器]
  L --> V[统一结果 + 模型校验]
  V --> E[学生端部件编辑器]
  E --> D[本地草稿与服务端草稿]
  D --> P[提交与五层预审]
  P --> B[教师看板审核]
  B --> G[学生私人展厅 / 班级展厅]
```

## 断网恢复与补交流程

```mermaid
sequenceDiagram
  participant S as 学生端
  participant L as 本地草稿
  participant API as 课堂服务
  participant T as 教师看板

  S->>L: 每次输入和修改立即暂存
  S--xAPI: 网络中断
  T->>API: 结束收件
  S->>S: 网络恢复并重新进入课堂
  S->>API: 拉取已有课堂草稿
  API-->>S: 返回未提交作品
  S->>API: 补交已有草稿
  API->>T: 广播 late submit
  T-->>API: 审核、评分、退回或精选
```

补交只适用于已经存在的草稿，避免课堂结束后新建作品绕过课堂时间边界。提交结果在教师看板中与正常提交使用同一审核队列，并保留 `late: true` 过程证据。

