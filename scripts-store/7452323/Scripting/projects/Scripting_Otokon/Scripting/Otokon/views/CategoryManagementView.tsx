// ============================================================
// CategoryManagementView — 书架自定义分类管理（增删改/排序）
// ============================================================

import {
  Button,
  HStack,
  Image,
  Label,
  List,
  Section,
  Spacer,
  Text,
  useEffect,
  useState,
} from "scripting"
import { StorageManager } from "../storage/StorageManager"
import { ACCENT, HIDDEN_NAV_BAR_BG, HIDDEN_TOP_SCROLL_EDGE } from "../utils/theme"

export function CategoryManagementView() {
  const [categories, setCategories] = useState(() => StorageManager.getLibraryCategories())
  const [counts, setCounts] = useState<Record<number, number>>({})

  useEffect(() => {
    const refresh = () => {
      setCategories(StorageManager.getLibraryCategories())
      const map: Record<number, number> = {}
      for (const m of StorageManager.getLibrary()) {
        const id = m.category ?? 0
        map[id] = (map[id] || 0) + 1
      }
      setCounts(map)
    }
    refresh()
    return StorageManager.subscribe(refresh)
  }, [])

  async function addCategory() {
    const name = await Dialog.prompt({
      title: "新建分类",
      placeholder: "输入分类名称",
      confirmLabel: "创建",
      cancelLabel: "取消",
    })
    if (name && name.trim()) {
      StorageManager.addLibraryCategory(name.trim())
      setCategories(StorageManager.getLibraryCategories())
    }
  }

  async function renameCategory(id: number, current: string) {
    const name = await Dialog.prompt({
      title: "重命名分类",
      defaultValue: current,
      selectAll: true,
      confirmLabel: "保存",
      cancelLabel: "取消",
    })
    if (name && name.trim()) {
      StorageManager.renameLibraryCategory(id, name.trim())
      setCategories(StorageManager.getLibraryCategories())
    }
  }

  function deleteCategory(id: number) {
    StorageManager.deleteLibraryCategory(id)
    setCategories(StorageManager.getLibraryCategories())
  }

  function moveCategory(id: number, direction: -1 | 1) {
    StorageManager.moveLibraryCategory(id, direction)
    setCategories(StorageManager.getLibraryCategories())
  }

  return (
    <List
      navigationTitle="分类管理"
      navigationBarTitleDisplayMode="inline"
      listStyle="insetGroup"
      toolbarBackgroundVisibility={HIDDEN_NAV_BAR_BG}
      scrollEdgeEffectHidden={HIDDEN_TOP_SCROLL_EDGE}
    >
      <Section title="书架分类">
        {categories.map((cat, idx) => {
          const count = counts[cat.id] || 0
          const actions: any[] = []
          if (idx > 0) {
            actions.push(
              <Button key="up" action={() => moveCategory(cat.id, -1)} tint={ACCENT}>
                <Label title="上移" systemImage="arrow.up" />
              </Button>,
            )
          }
          if (idx < categories.length - 1) {
            actions.push(
              <Button key="down" action={() => moveCategory(cat.id, 1)} tint={ACCENT}>
                <Label title="下移" systemImage="arrow.down" />
              </Button>,
            )
          }
          if (cat.id !== 0) {
            actions.push(
              <Button
                key="lock"
                action={() => StorageManager.toggleLibraryCategoryLock(cat.id)}
                tint={ACCENT}
              >
                <Label title={cat.locked ? "解锁" : "锁定"} systemImage={cat.locked ? "lock.open" : "lock"} />
              </Button>,
            )
            actions.push(
              <Button key="delete" action={() => deleteCategory(cat.id)} tint="systemRed">
                <Label title="删除" systemImage="trash" />
              </Button>,
            )
          }
          return (
            <HStack
              key={cat.id}
              spacing={10}
              alignment="center"
              padding={{ vertical: 4 }}
              frame={{ maxWidth: "infinity", alignment: "leading" }}
              contentShape="rect"
              trailingSwipeActions={{ allowsFullSwipe: false, actions }}
            >
              <Image
                systemName={cat.id === 0 ? "tray.fill" : "folder.fill"}
                font={15}
                foregroundStyle={ACCENT}
              />
              <Text foregroundStyle="label">{cat.name}</Text>
              {cat.locked ? (
                <Image systemName="lock.fill" font={12} foregroundStyle="secondaryLabel" />
              ) : undefined}
              <Spacer />
              <Text font="caption" foregroundStyle="secondaryLabel">{`${count} 部`}</Text>
              <Button
                buttonStyle="plain"
                accessibilityLabel="重命名"
                action={() => void renameCategory(cat.id, cat.name)}
              >
                <Image systemName="pencil" font={14} foregroundStyle={ACCENT} />
              </Button>
            </HStack>
          )
        })}
      </Section>
      <Section>
        <Button buttonStyle="plain" action={() => void addCategory()}>
          <HStack spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }} contentShape="rect">
            <Image systemName="plus.circle.fill" font={16} foregroundStyle={ACCENT} />
            <Text foregroundStyle={ACCENT}>新建分类</Text>
            <Spacer />
          </HStack>
        </Button>
      </Section>
      <Section>
        <Text font="caption" foregroundStyle="secondaryLabel" padding={{ vertical: 4 }}>
          左滑分类可调整顺序或删除；删除分类后其中的漫画会移回「未分类」。
        </Text>
      </Section>
    </List>
  )
}
