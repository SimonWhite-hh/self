# self

一个面向 Android 的个人工作生活管理应用，包含今天、待办、健身、Tips、记账、成长和小记。默认在设备上保存数据，可按需配置同步和导出备份。

## 安装

从 [GitHub Releases](https://github.com/SimonWhite-hh/self/releases) 下载 `self-0.31.apk`。支持 Android 9 及以上，建议将 Android System WebView 保持更新。升级已有版本时建议先在应用设置中导出一份独立备份，再覆盖安装。

## v0.31

Tips 的各级标签采用索引手账、夹叠双页、双角折纸、燕尾书签和票根五种造型。原有错位双栏、自定义纸色与长按交互保留。下图为合成示例数据。

![Tips 五级标签预览](tips-0.31.png)

## 源码与构建

Android 外壳使用 Java，界面使用本地 HTML、CSS 和 JavaScript。Windows 构建请准备 PowerShell 7、JDK 21、Android SDK Platform 35 和 Android Build Tools 35.0.0，并设置 `JAVA_HOME` 和 `ANDROID_HOME`。运行 `pwsh -File build-android.ps1` 得到 `out/self-unsigned.apk`。本地安装前需用自己的 Android 签名密钥签署。GitHub Release 中的 APK 已签名，使用其他签名自行构建的 APK 无法覆盖安装它。

随附的 SheetJS 组件许可见 [XLSX-LICENSE.txt](XLSX-LICENSE.txt)。
