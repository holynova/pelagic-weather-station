# 微景观测站

[English](./README.md)

拖动海水方块，绕到渔船的另一侧：浪头推起船首，航标跟着摇晃，斜雨掠过水面。切到「水下」，可以一路潜到约 160 米深的海床。

![暴风雨中的渔船与海洋剖面实景](./assets/screenshot.png)

[Cloudflare 在线体验](https://pelagic-weather-station.xiaosang.cc/) · [GitHub 源码（待发布）](https://github.com/holynova/pelagic-weather-station)

## 观察微景

「自然」有七个场景，可以看潮水退去后留在岩窝里的水，也可以等梯田从春水变成秋穗。「奇幻」收录了云上悬岛、月孢幽林和星轨仪庭。「末日」里可以沿铁轨找到被风沙埋没的旧站，穿过冰封的船坞，再去灰烬林地看看新芽。十三个场景各有四种动态状态，点卡片可切换，也可自动轮播。拖动旋转、双指或滚轮缩放，开启「环境音」即可听到相应的声景。

<img src="./assets/qr.png" width="130" alt="扫码在手机上打开微景观测站">

## 本地运行

使用 Node.js 22.12 或更高版本，以及支持 WebGL 2 的浏览器。

```sh
npm ci
npm run dev
```

## 发布

在项目主分支上登录配置所用的 Cloudflare 账户后，运行以下命令。它会构建站点，并将 `dist/` 中的静态文件手动发布到 Worker。

```sh
npm run deploy
```
