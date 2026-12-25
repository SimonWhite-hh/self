<div align="center">
  <img src="docs/images/app-icon.png" width="108" alt="self 应用图标">
  <h1>self</h1>
  <p>把日程、训练、记账与生活记录放在一个 Android 应用里。</p>
  <h2><a href="https://github.com/SimonWhite-hh/self/releases/download/v0.31/self-0.31.apk">⬇ 下载 Android APK · v0.31</a></h2>
  <p>Android 9 及以上 · <a href="https://github.com/SimonWhite-hh/self/releases/tag/v0.31">更新说明与下载校验</a></p>
</div>

## 安装

1. 点击上方 **下载 Android APK**，保存 `self-0.31.apk`。
2. 在手机上打开下载的文件，按系统提示安装。如果系统询问，允许当前浏览器或文件管理器安装应用。
3. 打开 **self** 即可开始使用。已有同签名版本可以覆盖升级，建议先在应用设置中导出备份。

## 能做什么

| 功能 | 使用场景 |
| --- | --- |
| 今天与待办 | 查看今日进度和下一件事，用日历、分类、子任务、重复规则及提醒安排事项。 |
| 健身 | 制定训练周期，记录力量、自重和有氧训练，查看训练历史和动作趋势。 |
| Tips | 用最多五级的标签整理便签，在错位双栏纸墙上展开、移动和管理记录。 |
| 记账 | 记录收入、支出和转账，管理账户与消费计划，查看账本汇总。 |
| 成长 | 管理技能、读书和学习项目，记录进度与笔记，回顾成长足迹。 |
| 小记 | 按时间线写日记，添加心情、标签和照片，翻阅往年今日。 |

数据默认保存在设备上，可在设置中导出备份或按需配置同步。

## 功能截图

截图来自使用示例数据运行的 v0.31 界面。点击图片可查看原尺寸。

| 今天 · 今日进度 | Tips · 分层便签墙 | 记账 · 个人账本 |
| :---: | :---: | :---: |
| <a href="docs/images/today.png"><img src="docs/images/today.png" width="220" alt="今天的待办与完成进度"></a> | <a href="docs/images/tips.png"><img src="docs/images/tips.png" width="220" alt="Tips 便签墙与错位双栏"></a> | <a href="docs/images/ledger.png"><img src="docs/images/ledger.png" width="220" alt="个人账本收入支出汇总"></a> |

| 健身 · 训练记录 | 成长 · 技能与书架 | 小记 · 生活时间线 |
| :---: | :---: | :---: |
| <a href="docs/images/fitness.png"><img src="docs/images/fitness.png" width="220" alt="当天的健身动作与组数"></a> | <a href="docs/images/growth.png"><img src="docs/images/growth.png" width="220" alt="成长模块的技能、读书和学习项目"></a> | <a href="docs/images/journal.png"><img src="docs/images/journal.png" width="220" alt="小记编辑入口和时间线"></a> |

另可查看[待办月历](docs/images/todo.png)和[五级标签同色对比](tips-0.31.png)。

## 从源码构建

Android 外壳使用 Java，界面使用本地 HTML、CSS 和 JavaScript。Windows 构建需准备 PowerShell 7、JDK 21、Android SDK Platform 35 和 Android Build Tools 35.0.0，并设置 `JAVA_HOME` 与 `ANDROID_HOME`。

```powershell
pwsh -File build-android.ps1
```

构建产物为 `out/self-unsigned.apk`，安装前需要自行签名。使用不同密钥签名的 APK 无法覆盖安装 GitHub Release 版。

第三方 SheetJS 组件许可见 [XLSX-LICENSE.txt](XLSX-LICENSE.txt)。
