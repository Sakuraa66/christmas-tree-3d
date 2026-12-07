# 第三方依赖声明 / Third-Party Notices

本项目在某些模块中使用了以下第三方开源软件。它们的版权与许可归各自所有者所有，本项目对其作者表示感谢。

## Three.js

- **版本**：r160（本地文件 `vendor/three/`）
- **许可**：MIT License
- **版权**：Copyright © 2010-2024 three.js authors
- **主页**：https://threejs.org/
- **许可证全文**：https://github.com/mrdoob/three.js/blob/master/LICENSE

本项目使用了 `three.module.js`、`OrbitControls.js`、`RoomEnvironment.js`。

## MediaPipe Tasks Vision

- **版本**：0.10.21（本地文件 `vendor/mediapipe/` 与生成产物）
- **许可**：Apache License 2.0
- **版权**：Copyright © Google LLC
- **主页**：https://ai.google.dev/edge/mediapipe
- **许可证全文**：https://www.apache.org/licenses/LICENSE-2.0

本项目使用了 `vision_bundle.mjs`、`wasm/` 下的 WASM / JS 运行时，用于浏览器端手部关键点检测（Hand Landmarker）。

## hand_landmarker.task 模型

- **来源**：Google MediaPipe 官方预训练手部关键点模型
- **许可**：Apache License 2.0
- **说明**：模型文件仅用于浏览器端本地推理，随项目一同分发以便离线使用。

## MochiTree（软体互动、极光穹顶、镜面湖与 Web Audio 音效参考）

- **来源**：https://github.com/xjsbx8/mochi-tree
- **许可**：MIT License
- **版权**：Copyright © 2026 MochiServe Studio
- **说明**：本项目参考了其极光穹顶 GLSL、黑曜镜面湖涟漪、软体挤压回弹、多米诺摇晃、派对模式与 Web Audio 合成拟音设计思路，并在 Three.js r160 场景中以真 3D 模型形式重新实现。

## 卡通角色 IP 与素材版权声明

- **大肥鱼（DeepSeek 社区二创鲸鱼娘，非 DeepSeek 官方角色）**：原型参考 B站 UP 主「上善无形」原创角色「溟月」及「ZipZipPipe」等社区创作者接力二创。遵循 **CC BY-NC-SA 4.0（署名-非商业性使用-相同方式共享 4.0）** 协议。
- **吉伊卡哇（Nagano / Spiralcute）**、**水豚噜噜（铁罐北京文化传媒）**、**抹茶旦旦（兜里有羊）**、**呆猫八条（淑熊，声明自用允许/禁商用/需署名）**、**刀盾狗（网络迷因）**、**奶蛙/奶娃（网络迷因）**：本项目内置模型均为基于真实公开参考资料构建的 Three.js 程序化 3D 模型，仅用于个人学习与非商业互动演示；对外公开分发或商业使用前须另行核实版权与授权（详见 `assets/characters/*/metadata.json`）。

---

上述第三方组件的原始版权声明与许可条款仍然有效。本项目自己的源代码采用 [MIT License](./LICENSE)。
