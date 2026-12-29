import { Link, List, Section, Text } from "scripting"

export function About() {
  return (
    <List navigationTitle="关于" navigationBarTitleDisplayMode="inline">
      <Section header={<Text>致谢 · Stash Panel v1.1.7</Text>}>
        <Text>
          感谢 your98k 的 Stash Panel。它将多尺寸桌面小组件、策略组管理与订阅用量分析整合在同一面板中的思路，为本项目提供了宝贵启发。上游源码亦将部分小组件布局与订阅历史算法思路致谢于 MaYIHEI。
        </Text>
        <Link url="https://github.com/your98k/Stash-Panel">访问 Stash Panel 仓库</Link>
        <Text>
          上游版本声明为「仅供个人学习与自用。」未附公开再分发许可证。请遵守原作者发布条款。
        </Text>
        <Link url="https://github.com/your98k/Stash-Panel/blob/ddc655bc02d6a2c88ff2dc917d5746077ec66381/panels/stash-panel/README.md">
          查看所参考版本的说明原文
        </Link>
      </Section>
      <Section header={<Text>Loon Panel Plus · v1.0.2</Text>}>
        <Text>
          © 2026 Fanbuz · MIT License。面向 Loon 本机 MCP 与 Scripting 原生能力全新独立设计与实现，未包含 Stash Panel 的源码、图标、图片或安装包。MIT 许可仅适用于本项目原创代码。
        </Text>
        <Link url="https://github.com/fanbuz/oh-my-scripting/tree/main/scripts/Loon%20Panel%20Plus">查看本项目源码</Link>
        <Link url="https://github.com/fanbuz/oh-my-scripting/blob/main/LICENSE">MIT 许可全文</Link>
      </Section>
    </List>
  )
}
