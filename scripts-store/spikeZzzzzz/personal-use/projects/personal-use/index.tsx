import {
  Script,
  Navigation,
  NavigationStack,
  TabView,
  Slider,
  SecureField,
  List,
  ForEach,
  Group,
  VStack,
  HStack,
  LazyVStack,
  LazyHStack,
  FlowLayout,
  ZStack,
  Text,
  Image,
  Button,
  TextField,
  Toolbar,
  ToolbarItem,
  Label,
  Toggle,
  Spacer,
  Section,
  Rectangle,
  ProgressView,
  Menu,
  ScrollView,
  ScrollViewReader,
  AppEvents,
  EnvironmentValuesReader,
  useObservable,
  useEffect,
  useRef,
} from "scripting";
import type { Color, DynamicShapeStyle, ScrollViewProxy, VirtualNode } from "scripting";


declare function alert(options: { message: string; title?: string; buttonLabel?: string }): Promise<void>;
declare function confirm(options: { message: string; title?: string; cancelLabel?: string; confirmLabel?: string }): Promise<boolean>;
declare namespace Pasteboard {
  function setString(string: string | null): Promise<void>;
}
declare namespace Photos {
  function savePhoto(path: string, options?: { fileName?: string; shouldMoveFile?: boolean }): Promise<boolean>;
  function savePhoto(image: Data, options?: { fileName?: string }): Promise<boolean>;
}
declare namespace DocumentInteraction {
  function optionsMenu(filePath: string): Promise<string | null>;
  function openInMenu(filePath: string): Promise<string | null>;
}
import {
  api,
} from "./api";
import {
  clearLocalFavorites,
  clearLocalHistory,
  clearLocalTagFavorites,
  isLocalFavorite,
  isPrivateBrowsingEnabled,
  listLocalFavorites,
  listLocalHistory,
  listLocalTagFavorites,
  localRecordToGalleryItem,
  localTagFavoriteKey,
  recordGalleryVisit,
  removeLocalFavorite,
  removeLocalHistory,
  removeLocalTagFavorite,
  setLocalFavorite,
  setLocalTagFavorite,
  setPrivateBrowsingEnabled,
  subscribeLocalLibrary,
  isApplyingRemoteLibraryMerge,
  type LocalGalleryRecord,
  type LocalTagFavoriteRecord,
} from "./local-library";
import {
  getGitHubToken,
  destroyGitHubToken,
  connectGitHub,
  uploadGitHubData,
  downloadAndMergeGitHubData,
  deleteRemoteGitHubData,
  getGitHubSyncStatus,
  subscribeGitHubSync,
  githubSyncFilePath,
  getGitHubSyncDebugInfo,
  scheduleGitHubUpload,
} from "./github-sync";
import {
  EHCategory,
  EHGalleryListItem,
  EHGallerySearchPage,
  EHGalleryDetail,
  EHComment,
  EHImageItem,
  Config,
  defaultConfig,
  extractTitle,
  categoryTranslations,
  categoryColors,
  namespaceTranslations,
  ParsedCookie,
  AppearanceMode,
  formatFileSize,
} from "./types";



import { Filters, Rule, categoryKeys, categoryName, groups, groupName, tagCount, displayQuery, label as tagLabel, summary, emptyFilters, hasFilters, searchOptions, toggleRule, findTags } from "./filters";

type GlassMaterial = "navigation" | "content" | "elevated" | "media";

const GLASS_TOKENS: {
  accent: Color;
  radius: { control: number; content: number; media: number };
  spacing: { compact: number; regular: number; comfortable: number; section: number };
  material: Record<GlassMaterial, { interactive: boolean; shadow: Color }>;
} = {
  accent: "accentColor",
  radius: { control: 12, content: 16, media: 18 },
  spacing: { compact: 8, regular: 12, comfortable: 16, section: 24 },
  material: {
    navigation: { interactive: true, shadow: "rgba(72,88,120,0.24)" },
    content: { interactive: false, shadow: "rgba(72,88,120,0.16)" },
    elevated: { interactive: true, shadow: "rgba(38,92,160,0.18)" },
    media: { interactive: false, shadow: "rgba(80,54,120,0.18)" },
  },
};

 
let currentAppearance: AppearanceMode = "system";
let systemAppearance: "light" | "dark" = "light";
let resolvedAppearance: "light" | "dark" = systemAppearance;

 
const appearanceSubscribers = new Set<(v: number) => void>();

function notifyAppearanceChanged(): void {
  const tick = Date.now();
  appearanceSubscribers.forEach((fn) => {
    try {
      fn(tick);
    } catch {}
  });
}

function pageBackgroundFill(): DynamicShapeStyle {
  const lightGradient = {
    colors: ["#ece7f8", "#dcd4f0"] as Color[],
    startPoint: "topLeading" as const,
    endPoint: "bottomTrailing" as const,
  };
  if (resolvedAppearance === "dark") {
    return { light: "#161618", dark: "#161618" };
  }
  if (resolvedAppearance === "light") {
    return { light: lightGradient, dark: lightGradient };
  }
  return { light: lightGradient, dark: "#161618" };
}

 
function labelColor(): Color {
  if (resolvedAppearance === "light") return "#1a1a1c" as Color;
  if (resolvedAppearance === "dark") return "#ffffff" as Color;
  return "label" as Color;
}

function secondaryLabelColor(): DynamicShapeStyle {
  const light = "#211B28" as Color;
  const dark = "#D6D2DC" as Color;
  if (resolvedAppearance === "light") return controlFill(light, light);
  if (resolvedAppearance === "dark") return controlFill(dark, dark);
  return controlFill(light, dark);
}

function settingsPrimaryTextColor(): Color {
  return labelColor();
}

function settingsSecondaryTextColor(): Color {
  return labelColor();
}

function settingsTertiaryTextColor(): Color {
  if (resolvedAppearance === "light") return "#1A1520" as Color;
  if (resolvedAppearance === "dark") return "#D7D0DE" as Color;
  return "secondaryLabel" as Color;
}

function inputGuidanceTextColor(): Color {
  if (resolvedAppearance === "light") return "#62586C" as Color;
  if (resolvedAppearance === "dark") return "#C7BFCE" as Color;
  return "secondaryLabel" as Color;
}

function tertiaryLabelColor(): DynamicShapeStyle {
  const light = "#1C1722" as Color;
  const dark = "#B8B1C1" as Color;
  if (resolvedAppearance === "light") return controlFill(light, light);
  if (resolvedAppearance === "dark") return controlFill(dark, dark);
  return controlFill(light, dark);
}

function controlFill(lightColor: Color, darkColor: Color): DynamicShapeStyle {
  return { light: lightColor, dark: darkColor };
}

function glassShadowColor(material: GlassMaterial): Color {
  if (resolvedAppearance === "light") {
    const opacity = material === "navigation" ? "0.40" : "0.36";
    return `rgba(72,88,120,${opacity})` as Color;
  }
  return GLASS_TOKENS.material[material].shadow;
}

function glassRowShadow() {
  if (resolvedAppearance === "light") {
    return { color: "rgba(72,88,120,0.42)" as Color, radius: 15, y: 8 };
  }
  return { color: "rgba(142,20,55,0.14)" as Color, radius: 10, y: 4 };
}

function spinnerTint(): DynamicShapeStyle {
  return controlFill("#7C6CF0", "#C4B5FD");
}

function coverBackdropFill(): DynamicShapeStyle {
  const light = {
    colors: ["rgba(255,255,255,0.42)", "rgba(205,196,229,0.38)"] as Color[],
    startPoint: "topLeading" as const,
    endPoint: "bottomTrailing" as const,
  };
  const dark = {
    colors: ["rgba(64,61,72,0.58)", "rgba(31,29,36,0.72)"] as Color[],
    startPoint: "topLeading" as const,
    endPoint: "bottomTrailing" as const,
  };
  if (resolvedAppearance === "light") return light as any;
  if (resolvedAppearance === "dark") return dark as any;
  return controlFill(light as any, dark as any);
}

function detailImageLighting(): DynamicShapeStyle {
  const light = {
    colors: [
      "rgba(255,255,255,0.48)",
      "rgba(255,255,255,0.10)",
      "rgba(125,102,176,0.08)",
      "rgba(61,45,94,0.25)",
    ] as Color[],
    startPoint: "topLeading" as const,
    endPoint: "bottomTrailing" as const,
  };
  const dark = {
    colors: [
      "rgba(255,255,255,0.22)",
      "rgba(255,255,255,0.04)",
      "rgba(42,34,61,0.13)",
      "rgba(5,4,9,0.42)",
    ] as Color[],
    startPoint: "topLeading" as const,
    endPoint: "bottomTrailing" as const,
  };
  if (resolvedAppearance === "light") return light as any;
  if (resolvedAppearance === "dark") return dark as any;
  return controlFill(light as any, dark as any);
}

function detailSurfaceFill(): DynamicShapeStyle {
  const light = {
    colors: ["rgba(255,255,255,0.98)", "rgba(250,248,253,0.97)", "rgba(239,233,248,0.94)"] as Color[],
    startPoint: "topLeading" as const,
    endPoint: "bottomTrailing" as const,
  };
  const dark = {
    colors: ["rgba(55,52,64,0.92)", "rgba(31,29,37,0.94)", "rgba(16,15,20,0.98)"] as Color[],
    startPoint: "topLeading" as const,
    endPoint: "bottomTrailing" as const,
  };
  if (resolvedAppearance === "light") return light as any;
  if (resolvedAppearance === "dark") return dark as any;
  return controlFill(light as any, dark as any);
}

function elevatedControlFill(): DynamicShapeStyle {
  const light = {
    colors: ["rgba(255,255,255,0.98)", "rgba(244,240,250,0.97)", "rgba(224,215,240,0.94)"] as Color[],
    startPoint: "topLeading" as const,
    endPoint: "bottomTrailing" as const,
  };
  const dark = {
    colors: ["rgba(91,86,104,0.86)", "rgba(53,50,62,0.90)", "rgba(29,27,34,0.96)"] as Color[],
    startPoint: "topLeading" as const,
    endPoint: "bottomTrailing" as const,
  };
  if (resolvedAppearance === "light") return light as any;
  if (resolvedAppearance === "dark") return dark as any;
  return controlFill(light as any, dark as any);
}

function elevatedControlShadow() {
  return resolvedAppearance === "dark"
    ? { color: "rgba(0,0,0,0.76)" as Color, radius: 11, y: 7 }
    : { color: "rgba(105,82,158,0.26)" as Color, radius: 11, y: 5 };
}

function detailSurfaceShadow() {
  return resolvedAppearance === "dark"
    ? { color: "rgba(0,0,0,0.76)" as Color, radius: 11, y: 7 }
    : { color: "rgba(111,88,171,0.34)" as Color, radius: 18, y: 6 };
}

function detailImageShadow() {
  return resolvedAppearance === "dark"
    ? { color: "rgba(0,0,0,0.82)" as Color, radius: 12, y: 9 }
    : { color: "rgba(72,55,101,0.22)" as Color, radius: 8, y: 5 };
}

function detailImageRowFill(): DynamicShapeStyle {
  if (resolvedAppearance === "light") return "#F7F4FB" as any;
  if (resolvedAppearance === "dark") return "#27252D" as any;
  return controlFill("#F7F4FB", "#27252D");
}

function detailThumbnailFill(): DynamicShapeStyle {
  if (resolvedAppearance === "light") return "#ECE7F2" as any;
  if (resolvedAppearance === "dark") return "#211F26" as any;
  return controlFill("#ECE7F2", "#211F26");
}

function reloginLabelColor(): Color {
  if (resolvedAppearance === "light") return "#302F36" as Color;
  if (resolvedAppearance === "dark") return "#E2DFE8" as Color;
  return "label" as Color;
}

function browserImportLabelColor(): Color {
  if (resolvedAppearance === "light") return "#24192F" as Color;
  if (resolvedAppearance === "dark") return "#EEE9F6" as Color;
  return "label" as Color;
}

function shelfAccentGradient(): DynamicShapeStyle {
  const lightGradient = {
    colors: ["#A78BFA", "#9B8CFB"] as Color[],
    startPoint: "leading" as const,
    endPoint: "trailing" as const,
  };
  if (resolvedAppearance === "dark") {
    return { light: "#6D5BD0", dark: "#6D5BD0" };
  }
  if (resolvedAppearance === "light") {
    return { light: lightGradient, dark: lightGradient };
  }
  return { light: lightGradient, dark: "#6D5BD0" };
}

function PageBackground() {
  
  const appearanceTick = useObservable(0);
  useEffect(() => {
    const listener = (v: number) => appearanceTick.setValue(v);
    appearanceSubscribers.add(listener);
    return () => {
      appearanceSubscribers.delete(listener);
    };
  }, []);
  void appearanceTick.value;

  return (
    <Rectangle
      fill={pageBackgroundFill()}
      ignoresSafeArea={true}
      allowsHitTesting={false}
    />
  );
}

 
function glassShape(material: GlassMaterial) {
  if (material === "navigation") return "capsule" as const;
  const radius =
    material === "media"
      ? GLASS_TOKENS.radius.media
      : material === "content"
      ? GLASS_TOKENS.radius.content
      : GLASS_TOKENS.radius.control;
  return {
    type: "rect" as const,
    cornerRadius: radius,
    style: "continuous" as const,
  };
}

 
function glassWithAppearance(glass: UIGlass): UIGlass {
  return glass;
}

function glassEffectFor(material: GlassMaterial, shape?: any, interactive?: boolean) {
  const def = GLASS_TOKENS.material[material];
  return {
    glass: glassWithAppearance(UIGlass.clear().interactive(interactive ?? def.interactive)),
    shape: shape ?? glassShape(material),
  };
}

 
function glassListRowStyleProps() {
  const base = {
    frame: { maxWidth: "infinity" as const, alignment: "leading" as const },
    padding: { horizontal: 12, vertical: 10 },
    clipShape: roundedClip(GLASS_TOKENS.radius.content),
    glassEffect: {
      glass: glassWithAppearance(UIGlass.clear().interactive(true)),
      shape: { type: "rect" as const, cornerRadius: GLASS_TOKENS.radius.content, style: "continuous" as const },
    },
    listRowBackground: <></>,
    listRowSeparator: "hidden" as const,
    shadow: glassRowShadow(),
  };
  if (resolvedAppearance === "light") {
    return {
      ...base,
      background: {
        style: controlFill("rgba(255,255,255,0.60)", "rgba(255,255,255,0.60)"),
        shape: { type: "rect" as const, cornerRadius: GLASS_TOKENS.radius.content, style: "continuous" as const },
      },
    };
  }
  return base;
}

 
function GlassSurface({ material = "content", sculpted = false, children }: { material?: GlassMaterial; sculpted?: boolean; children?: any }) {
  const radius = resolvedAppearance === "light" ? 14 : 12;
  const y = resolvedAppearance === "light" ? 6 : 5;
  return (
    <ZStack
      frame={{ maxWidth: "infinity" as const }}
      background={sculpted ? { style: detailSurfaceFill(), shape: glassShape(material) } : undefined}
      clipShape={sculpted ? glassShape(material) : undefined}
      glassEffect={sculpted && resolvedAppearance === "light" ? undefined : glassEffectFor(material)}
      shadow={sculpted ? detailSurfaceShadow() : { color: glassShadowColor(material), radius, y }}
      listRowBackground={<></>}
      listRowSeparator="hidden"
    >
      {children}
    </ZStack>
  );
}

 
function GlassListRow({ children }: { children?: any }) {
  return (
    <ZStack {...glassListRowStyleProps()}>
      {children}
    </ZStack>
  );
}

function GalleryListRow({ children, onAppear, onDisappear }: { children?: any; onAppear?: () => void; onDisappear?: () => void }) {
  return (
    <ZStack {...glassListRowStyleProps()} onAppear={onAppear} onDisappear={onDisappear}>
      {children}
    </ZStack>
  );
}

function DetailImageListRow({ children }: { children?: any }) {
  return (
    <ZStack
      frame={{ maxWidth: "infinity" as const, alignment: "leading" as const }}
      padding={{ horizontal: 12, vertical: 10 }}
      background={{
        style: detailImageRowFill(),
        shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.content, style: "continuous" },
      }}
      clipShape={roundedClip(GLASS_TOKENS.radius.content)}
      listRowBackground={<></>}
      listRowSeparator="hidden"
    >
      {children}
    </ZStack>
  );
}

 
function ShelfHeader({ title, caption }: { title: string; caption?: string }) {
  return (
    <HStack
      alignment="center"
      spacing={10}
      frame={{ maxWidth: "infinity", alignment: "leading" }}
      padding={{ top: 4, bottom: 2 }}
      listRowBackground={<></>}
      listRowSeparator="hidden"
    >
      <ZStack
        frame={{ width: 4, height: 20 }}
        background={{ style: shelfAccentGradient(), shape: "capsule" }}
        clipShape="capsule"
        shadow={{ color: "rgba(124,108,240,0.28)", radius: 5, y: 2 }}
      />
      <VStack alignment="leading" spacing={1} frame={{ maxWidth: "infinity", alignment: "leading" }}>
        <Text font="headline" fontWeight="semibold" foregroundStyle={labelColor()} lineLimit={2} multilineTextAlignment="leading">
          {title}
        </Text>
        {caption ? (
          <Text font="caption2" foregroundStyle={secondaryLabelColor()} lineLimit={1} multilineTextAlignment="leading">
            {caption}
          </Text>
        ) : null}
      </VStack>
    </HStack>
  );
}

 
function GlassIconButton({
  title,
  systemName,
  tint = "accentColor",
  action,
}: {
  title: string;
  systemName: string;
  tint?: "accentColor" | "systemPink" | "systemBlue" | "systemRed" | "label";
  action: () => void;
}) {
  return (
    <Button
      action={action}
      buttonStyle="plain"
      frame={{ minWidth: 44, minHeight: 44 }}
      glassEffect={glassEffectFor("navigation", "capsule", true)}
      background={{ style: controlFill("rgba(255,255,255,0.78)", "rgba(120,120,128,0.30)"), shape: "capsule" }}
      shadow={{ color: glassShadowColor("navigation"), radius: 8, y: 3 }}
    >
      <Image systemName={systemName} font="headline" foregroundStyle={tint} />
    </Button>
  );
}

 
function GlassActionButton({
  title,
  systemImage,
  tint = "label" as Color,
  destructive = false,
  loading = false,
  disabled = false,
  action,
}: {
  title: string;
  systemImage?: string;
  tint?: Color;
  destructive?: boolean;
  loading?: boolean;
  disabled?: boolean;
  action: () => void;
}) {
  return (
    <Button
      action={action}
      disabled={disabled}
      buttonStyle="plain"
      frame={{ maxWidth: "infinity" as const }}
      background={{ style: elevatedControlFill(), shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.control, style: "continuous" } }}
      shadow={elevatedControlShadow()}
    >
      <HStack
        alignment="center"
        spacing={6}
        padding={{ horizontal: 14, vertical: 10 }}
        frame={{ maxWidth: "infinity" as const, minHeight: 46, alignment: "center" }}
      >
        {systemImage ? <Image systemName={systemImage} font="subheadline" foregroundStyle={destructive ? "#ff453a" as Color : tint} /> : null}
        <Text font="subheadline" fontWeight="semibold" foregroundStyle={destructive ? "#ff453a" as Color : tint}>
          {loading ? "处理中..." : title}
        </Text>
      </HStack>
    </Button>
  );
}

function LoadingRow() {
  return (
    <ZStack
      frame={{ maxWidth: "infinity", alignment: "center" }}
      padding={{ horizontal: 20 }}
      allowsHitTesting={false}
    >
      <ZStack
        {...glassListRowStyleProps()}
        frame={{ maxWidth: "infinity", alignment: "center" }}
      >
        <VStack spacing={8} alignment="center">
          <ProgressView tint={spinnerTint()} />
          <Text font="caption2" foregroundStyle={secondaryLabelColor()}>加载中...</Text>
        </VStack>
      </ZStack>
    </ZStack>
  );
}

 
function GlassInputRow({ children }: { children?: any }) {
  return (
    <HStack
      spacing={8}
      padding={{ horizontal: 12, vertical: 2 }}
      frame={{ maxWidth: "infinity" as const, minHeight: 46 }}
      background={{ style: controlFill("rgba(255,255,255,0.72)", "rgba(120,120,128,0.18)"), shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.control, style: "continuous" } }}
      shadow={{ color: glassShadowColor("content"), radius: 8, y: 3 }}
    >
      {children}
    </HStack>
  );
}

 
function roundedClip(radius: number) {
  return {
    type: "concentricRect" as const,
    corners: { style: "fixed" as const, radius },
    isUniform: true,
  };
}

function roundedImage(radius: number = 10) {
  return { clipShape: roundedClip(radius) };
}

function parseCookieString(cookieStr: string): ParsedCookie[] {
  return cookieStr
    .split(";")
    .map((pair: string) => {
      const [name, ...rest] = pair.trim().split("=");
      return { name: name.trim(), value: rest.join("=").trim() };
    })
    .filter((c: any) => c.name && c.value);
}

function GlassTextField({
  value,
  onChanged,
  prompt,
  title = "",
  systemImage,
  autofocus,
  promptLabel = "示例",
}: {
  value: string;
  onChanged: (v: string) => void;
  prompt?: string;
  title?: string;
  systemImage?: string;
  autofocus?: boolean;
  promptLabel?: string;
}) {
  return (
    <VStack alignment="leading" spacing={5} frame={{ maxWidth: "infinity", alignment: "leading" }}>
      <GlassInputRow>
        {systemImage ? (
          <Image systemName={systemImage} font="caption" foregroundStyle={secondaryLabelColor()} />
        ) : null}
        <ZStack alignment="leading" frame={{ maxWidth: "infinity", alignment: "leading" }}>
          {value.length === 0 ? (
            <Text
              font="body"
              foregroundStyle={inputGuidanceTextColor()}
              lineLimit={1}
              allowsHitTesting={false}
            >
              {title ? `请输入 ${title}` : "请输入内容"}
            </Text>
          ) : null}
          <TextField
            title=""
            value={value}
            onChanged={onChanged}
            textFieldStyle="plain"
            autofocus={autofocus}
            foregroundStyle={settingsPrimaryTextColor()}
            frame={{ maxWidth: "infinity" as const }}
          />
        </ZStack>
      </GlassInputRow>
      {prompt ? (
        <Text
          font="caption"
          foregroundStyle={inputGuidanceTextColor()}
          multilineTextAlignment="leading"
          padding={{ horizontal: 12 }}
        >
          {promptLabel}：{prompt}
        </Text>
      ) : null}
    </VStack>
  );
}

function LoginView({ onLogin }: { onLogin: () => void }) {
  
  const appearanceTick = useObservable(0);
  useEffect(() => {
    const listener = (v: number) => appearanceTick.setValue(v);
    appearanceSubscribers.add(listener);
    return () => {
      appearanceSubscribers.delete(listener);
    };
  }, []);
  void appearanceTick.value;
  const dismiss = Navigation.useDismiss();
  const cookieInput = useObservable("");
  const exhentaiToggle = useObservable(true);
  const loading = useObservable(false);
  const errorMsg = useObservable("");

  const handleLogin = async () => {
    const cookieStr = cookieInput.value.trim();
    if (!cookieStr) {
      errorMsg.setValue("请输入 Cookie");
      return;
    }

    loading.setValue(true);
    errorMsg.setValue("");

    try {
      const cookies = parseCookieString(cookieStr);

      if (!cookies.find((c: any) => c.name === "ipb_member_id") || !cookies.find((c: any) => c.name === "ipb_pass_hash")) {
        errorMsg.setValue("Cookie 缺少必要的 ipb_member_id 或 ipb_pass_hash");
        loading.setValue(false);
        return;
      }

      api.updateCookie(cookies);


      const valid = await api.validateLogin();
      if (!valid) {
        errorMsg.setValue("登录验证失败，Cookie 可能已过期");
        loading.setValue(false);
        return;
      }

      api.exhentai = exhentaiToggle.value;
      saveConfig({ cookie: cookieStr, exhentai: api.exhentai, siteChosen140: true });
      onLogin();
      dismiss();
    } catch (e: any) {
      errorMsg.setValue(e.message || "登录失败");
      loading.setValue(false);
    }
  };

  return (
    <NavigationStack>
      <ZStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        <PageBackground />
        <List
          listStyle="plain"
          listRowSpacing={10}
          listSectionSpacing={24}
          scrollContentBackground="hidden"
          listRowBackground={<></>}
          listRowSeparator="hidden"
          navigationTitle="登录"
          navigationBarTitleDisplayMode="inline"
          toolbar={{
            cancellationAction: <Button title="取消" action={() => dismiss()} />,
          }}
        >
          <Section>
            <GlassSurface>
              <VStack alignment="leading" spacing={14} padding={14} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                <Text font="headline" fontWeight="semibold" foregroundStyle={labelColor()}>Cookie 登录</Text>
                <Text font="caption" foregroundStyle={secondaryLabelColor()} multilineTextAlignment="leading">
                  外站免登录即可浏览和搜索。{"\n"}
                  登录后可访问账号收藏，并可开启里站。
                </Text>

                <GlassTextField
                  value={cookieInput.value}
                  onChanged={(v) => cookieInput.setValue(v)}
                  title="Cookie"
                  prompt="ipb_member_id=xxx; ipb_pass_hash=xxx"
                  systemImage="key"
                />

                <SettingsToggle
                  title="ExHentai（里站）"
                  value={exhentaiToggle.value}
                  onChanged={(v) => exhentaiToggle.setValue(v)}
                />

                {errorMsg.value ? (
                  <Text font="caption" foregroundStyle="red" multilineTextAlignment="leading">{errorMsg.value}</Text>
                ) : null}

                <GlassActionButton
                  title="从浏览器导入"
                  systemImage="square.and.arrow.down"
                  tint={browserImportLabelColor()}
                  action={async () => {
                    try {
                      const imported = readBrowserCookie();
                      if (imported) {
                        cookieInput.setValue(imported.text);
                        errorMsg.setValue("已导入并校验 Cookie（来源：" + imported.source + "）");
                      } else {
                        errorMsg.setValue("未找到有效 Cookie。请先在 Safari 目标站点登录，再点「获取 Cookie」并刷新此页面。");
                      }
                    } catch (e: any) {
                      errorMsg.setValue(e.message || "导入失败");
                    }
                  }}
                />

                <GlassActionButton
                  title={loading.value ? "登录中" : "登录"}
                  systemImage="checkmark"
                  tint="accentColor"
                  loading={loading.value}
                  action={handleLogin}
                />
              </VStack>
            </GlassSurface>
          </Section>
        </List>
      </ZStack>
    </NavigationStack>
  );
}

function CategoryBadge({ category }: { category: string }) {
  const label = categoryTranslations[category] || category;
  const color = categoryColors[category] || "#999";
  return (
    <Text
      font="caption"
      foregroundStyle={color}
      padding={{ horizontal: 10, vertical: 3 }}
      background={{ style: "thinMaterial" as Color, shape: "capsule" }}
    >
      {label}
    </Text>
  );
}

function CachedRemoteImage({
  url,
  width,
  height,
  radius = 10,
  fill,
}: {
  url: string;
  width: number;
  height: number;
  radius?: number;
  fill: DynamicShapeStyle;
}) {
  const path = useObservable<string | null>(getCachedImagePath(url));
  const started = useRef(false);
  useEffect(() => {
    started.current = false;
    path.setValue(getCachedImagePath(url));
    const listener = (cachedPath: string | null) => {
      if (cachedPath) path.setValue(cachedPath);
    };
    let listeners = thumbnailCacheListeners.get(url);
    if (!listeners) {
      listeners = new Set();
      thumbnailCacheListeners.set(url, listeners);
    }
    listeners.add(listener);
    return () => {
      listeners?.delete(listener);
      if (listeners?.size === 0) thumbnailCacheListeners.delete(url);
    };
  }, [url]);
  const load = () => {
    if (started.current) return;
    started.current = true;
    requestThumbnailCache(url, true);
  };
  return (
    <ZStack
      frame={{ width, height }}
      background={{ style: fill, shape: { type: "rect", cornerRadius: radius, style: "continuous" } }}
      clipShape={roundedClip(radius)}
      onAppear={load}
    >
      {path.value ? (
        <Image filePath={path.value} resizable aspectRatio={{ value: null, contentMode: "fit" }} frame={{ width, height }} />
      ) : (
        <ProgressView tint={spinnerTint()} />
      )}
    </ZStack>
  );
}

function isPadScreen(): boolean {
  try { return (Device.screen.width || 0) >= 680; } catch { return false; }
}
function presentFull(element: any) {
  return Navigation.present({ element, modalPresentationStyle: "fullScreen" });
}
function gridColumnCount(isDetail = false): number {
  let w = 0;
  try { w = Device.screen.width || 0; } catch {}
  if (isDetail) return w >= 1000 ? 5 : w >= 680 ? 4 : 2;
  return w >= 1000 ? 4 : w >= 680 ? 3 : 2;
}
function gridCardWidth(cols: number, gap = 12, pad = 28): number {
  let w = 390;
  try { w = Device.screen.width || 390; } catch {}
  return Math.max(130, Math.floor((w - pad - gap * (cols - 1)) / cols));
}
function chunkRows<T>(items: T[], cols: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += cols) out.push(items.slice(i, i + cols));
  return out;
}
function GalleryPosterCard({ item, cardWidth, onLanguageDetected, onAppear, onDisappear }: {
  item: EHGalleryListItem; cardWidth: number; onLanguageDetected?: (gid: number, language: string) => void;
  onAppear?: () => void; onDisappear?: () => void;
}) {
  const title = extractTitle(item);
  const coverHeight = Math.round(cardWidth * 1.38);
  const thumbPath = useObservable<string | null>(item.thumbnailUrl ? getCachedImagePath(item.thumbnailUrl) : null);
  const started = useRef(false);
  useEffect(() => {
    const url = item.thumbnailUrl; started.current = false;
    thumbPath.setValue(url ? getCachedImagePath(url) : null);
    if (!url) return;
    const fn = (p: string | null) => { if (p) thumbPath.setValue(p); };
    let ls = thumbnailCacheListeners.get(url);
    if (!ls) { ls = new Set(); thumbnailCacheListeners.set(url, ls); }
    ls.add(fn);
    return () => { ls?.delete(fn); if (ls?.size === 0) thumbnailCacheListeners.delete(url); };
  }, [item.thumbnailUrl]);
  const appear = () => {
    if (item.thumbnailUrl && !started.current) { started.current = true; requestThumbnailCache(item.thumbnailUrl, true); }
    onAppear?.();
  };
  return (
    <Button buttonStyle="plain" frame={{ width: cardWidth, alignment: "topLeading" }} onAppear={appear} onDisappear={onDisappear}
      action={() => void presentFull(<NavigationStack><GalleryDetailView gid={item.gid} token={item.token} initialTitle={title} onLanguageDetected={onLanguageDetected} /></NavigationStack>)}>
      <VStack alignment="leading" spacing={6} padding={8} frame={{ width: cardWidth, alignment: "topLeading" }}
        background={{ style: detailSurfaceFill(), shape: { type: "rect", cornerRadius: 14, style: "continuous" } }} clipShape={roundedClip(14)}>
        <ZStack frame={{ width: cardWidth - 16, height: coverHeight }} background={{ style: coverBackdropFill(), shape: { type: "rect", cornerRadius: 10, style: "continuous" } }} clipShape={roundedClip(10)}>
          {thumbPath.value ? <Image filePath={thumbPath.value} resizable aspectRatio={{ value: null, contentMode: "fit" }} frame={{ width: cardWidth - 16, height: coverHeight }} /> : <ProgressView tint={spinnerTint()} />}
        </ZStack>
        <Text font={isPadScreen() ? "subheadline" : "caption"} fontWeight="semibold" foregroundStyle={labelColor()} lineLimit={2} multilineTextAlignment="leading" frame={{ width: cardWidth - 16, minHeight: 36, alignment: "topLeading" }}>{title}</Text>
        <HStack spacing={4} frame={{ width: cardWidth - 16, alignment: "leading" }}>
          <Text font="caption2" fontWeight="semibold" foregroundStyle={(categoryColors[item.category] || "#888") as Color} lineLimit={1}>{categoryTranslations[item.category] || item.category}</Text>
          <Spacer />
          <Text font="caption2" foregroundStyle={secondaryLabelColor()} lineLimit={1}>★{Number(item.rating || 0).toFixed(1)} · {Number(item.fileCount || 0)}P</Text>
        </HStack>
      </VStack>
    </Button>
  );
}
function renderPosterGrid(
  items: EHGalleryListItem[],
  opts: {
    keyPrefix: string;
    onLanguageDetected?: (gid: number, language: string) => void;
    onAppearItem?: (item: EHGalleryListItem, index: number) => void;
    onDisappearItem?: (item: EHGalleryListItem, index: number) => void;
  },
) {
  const cols = gridColumnCount(false);
  const cardWidth = gridCardWidth(cols, 12, 28);
  return chunkRows(items, cols).map((rowItems, rowIdx) => (
    <HStack key={`${opts.keyPrefix}-${rowItems[0]?.gid ?? rowIdx}`} spacing={12} alignment="top" frame={{ maxWidth: "infinity", alignment: "leading" }} listRowBackground={<></>} listRowSeparator="hidden">
      {rowItems.map((item, colIdx) => {
        const idx = rowIdx * cols + colIdx;
        return (
          <GalleryPosterCard
            key={`${item.gid}-${item.token}`}
            item={item}
            cardWidth={cardWidth}
            onLanguageDetected={opts.onLanguageDetected}
            onAppear={opts.onAppearItem ? () => opts.onAppearItem!(item, idx) : undefined}
            onDisappear={opts.onDisappearItem ? () => opts.onDisappearItem!(item, idx) : undefined}
          />
        );
      })}
      {rowItems.length < cols ? <Spacer /> : null}
    </HStack>
  ));
}

function GalleryRow({
  item,
  onLanguageDetected,
  onAppear,
  onDisappear,
  localSite,
  localLibraryCaption,
  localLibraryActionTitle,
  onLocalLibraryAction,
}: {
  item: EHGalleryListItem;
  onLanguageDetected?: (gid: number, language: string) => void;
  onAppear?: () => void;
  onDisappear?: () => void;
  localSite?: "eh" | "ex";
  localLibraryCaption?: string;
  localLibraryActionTitle?: string;
  onLocalLibraryAction?: () => void;
}) {
  const title = extractTitle(item);
  const sourceRatio = item.thumbnailWidth && item.thumbnailHeight
    ? item.thumbnailWidth / item.thumbnailHeight
    : 0.72;
  const thumbnailRatio = Math.max(0.55, Math.min(1.65, sourceRatio));
  const pad = isPadScreen();
  const thumbnailWidth = pad
    ? (thumbnailRatio >= 1.15 ? 220 : thumbnailRatio >= 0.88 ? 196 : 180)
    : (thumbnailRatio >= 1.15 ? 142 : thumbnailRatio >= 0.88 ? 128 : 118);
  const thumbnailHeight = Math.round(thumbnailWidth / thumbnailRatio);

  const mediaSlotHeight = Math.max(pad ? 190 : 132, thumbnailHeight);
  const rowMinHeight = mediaSlotHeight;
  
  const thumbPath = useObservable<string | null>(null);
  const thumbLoadStarted = useRef(false);
  useEffect(() => {
    const url = item.thumbnailUrl;
    thumbLoadStarted.current = false;
    thumbPath.setValue(url ? getCachedImagePath(url) : null);
    if (!url) return;
    const listener = (path: string | null) => {
      if (path) thumbPath.setValue(path);
    };
    let listeners = thumbnailCacheListeners.get(url);
    if (!listeners) {
      listeners = new Set();
      thumbnailCacheListeners.set(url, listeners);
    }
    listeners.add(listener);
    return () => {
      listeners?.delete(listener);
      if (listeners?.size === 0) thumbnailCacheListeners.delete(url);
    };
  }, [item.thumbnailUrl]);

  const rowDidAppear = () => {
    if (item.thumbnailUrl && !thumbLoadStarted.current) {
      thumbLoadStarted.current = true;
      requestThumbnailCache(item.thumbnailUrl, true);
    }
    onAppear?.();
  };

  const openDetail = async () => {
    const previousSite = api.exhentai;
    if (localSite) api.exhentai = localSite === "ex";
    try {
      await presentFull(
        <NavigationStack>
          <GalleryDetailView gid={item.gid} token={item.token} initialTitle={title} onLanguageDetected={onLanguageDetected} />
        </NavigationStack>
      );
    } finally {
      if (localSite) api.exhentai = previousSite;
    }
  };

  return (
    <GalleryListRow onAppear={rowDidAppear} onDisappear={onDisappear}>
      <VStack spacing={localLibraryActionTitle ? 8 : 0} frame={{ maxWidth: "infinity", alignment: "leading" }}>
        <Button
          buttonStyle="plain"
          action={openDetail}
          frame={{ maxWidth: "infinity", alignment: "leading" }}
          listRowBackground={<></>}
          listRowSeparator="hidden"
        >
          <HStack spacing={pad ? 16 : 12} alignment="top" frame={{ maxWidth: "infinity", minHeight: rowMinHeight, alignment: "leading" }}>
        <ZStack frame={{ width: thumbnailWidth, height: mediaSlotHeight }} alignment="center">
          {item.thumbnailUrl ? (
            thumbPath.value ? (
              <Image
                filePath={thumbPath.value}
                resizable={true}
                aspectRatio={{ value: null, contentMode: "fit" }}
                frame={{ width: thumbnailWidth, height: thumbnailHeight }}
                background={{ style: coverBackdropFill(), shape: { type: "rect", cornerRadius: 12, style: "continuous" } }}
                {...roundedImage(12)}
              />
            ) : (
              <ZStack
                frame={{ width: thumbnailWidth, height: thumbnailHeight }}
                background={{ style: coverBackdropFill(), shape: { type: "rect", cornerRadius: 12, style: "continuous" } }}
                clipShape={roundedClip(12)}
              >
                <ProgressView tint={spinnerTint()} />
              </ZStack>
            )
          ) : (
            <VStack
              frame={{ width: thumbnailWidth, height: thumbnailHeight }}
              background="thinMaterial"
              clipShape={roundedClip(12)}
              alignment="center"
            >
              <Text font="caption2" foregroundStyle={secondaryLabelColor()}>{categoryTranslations[item.category]}</Text>
            </VStack>
          )}
        </ZStack>
        <VStack alignment="leading" spacing={4} frame={{ maxWidth: "infinity", alignment: "leading" }}>
          <Text
            font="subheadline"
            fontWeight="semibold"
            foregroundStyle={labelColor()}
            lineLimit={2}
            multilineTextAlignment="leading"
          >
            {title}
          </Text>
          <HStack spacing={6}>
            <CategoryBadge category={item.category} />
            {item.language ? (
              <Text font="caption2" fontWeight="medium" foregroundStyle={secondaryLabelColor()}>{tagLabel("language",item.language)}</Text>
            ) : null}
            {item.isAI ? (
              <Text font="caption2" fontWeight="bold" foregroundStyle="purple">AI</Text>
            ) : null}
            {item.rating > 0 ? (
              <Text font="caption" foregroundStyle="orange">★ {item.rating.toFixed(1)}</Text>
            ) : null}
            {item.fileCount > 0 ? (
              <Text font="caption" foregroundStyle={secondaryLabelColor()}>{item.fileCount}P</Text>
            ) : null}
          </HStack>
          {item.uploader ? (
            <Text font="caption" foregroundStyle={secondaryLabelColor()} lineLimit={1} multilineTextAlignment="leading">
              {item.uploader}
            </Text>
          ) : null}
          </VStack>
          </HStack>
        </Button>
        {localLibraryActionTitle && onLocalLibraryAction ? (
          <HStack spacing={8} frame={{ maxWidth: "infinity", minHeight: 34 }}>
            <Text font="caption2" foregroundStyle={secondaryLabelColor()}>
              {localLibraryCaption || ""}
            </Text>
            <Spacer />
            <HStack
              spacing={5}
              padding={{ horizontal: 4, vertical: 5 }}
              contentShape={{ type: "rect", cornerRadius: 8, style: "continuous" }}
              onTapGesture={onLocalLibraryAction}
            >
              <Image systemName="trash" font="caption" foregroundStyle="#ff3b30" />
              <Text font="subheadline" fontWeight="semibold" foregroundStyle="#ff3b30">
                {localLibraryActionTitle}
              </Text>
            </HStack>
          </HStack>
        ) : null}
      </VStack>
    </GalleryListRow>
  );
}

function GalleryZipButton({
  downloading,
  progress,
  onStart,
  onCancel,
}: {
  downloading: Observable<boolean>;
  progress: Observable<string>;
  onStart: () => void;
  onCancel: () => void;
}) {
  const active = downloading.value;
  return (
    <Button
      buttonStyle="plain"
      disabled={false}
      frame={{ maxWidth: "infinity", minHeight: 42 }}
      layoutPriority={1}
      background={{ style: elevatedControlFill(), shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.control, style: "continuous" } }}
      shadow={elevatedControlShadow()}
      action={active ? onCancel : onStart}
    >
      <HStack spacing={3} padding={{ horizontal: 4 }} frame={{ maxWidth: "infinity", minHeight: 42, alignment: "center" }}>
        <Image systemName={active ? "xmark.circle.fill" : "archivebox.fill"} font="caption" foregroundStyle={active ? "#ff453a" : labelColor()} />
        <Text font="caption" fontWeight="semibold" foregroundStyle={active ? "#ff453a" : labelColor()} lineLimit={1} allowsTightening={true} layoutPriority={1}>
          {active ? "取消下载" : "打包下载"}
        </Text>
      </HStack>
    </Button>
  );
}

function DetailGalleryImageRow({
  onNearEnd,
  gid,
  img,
  downloadLock,
  onOpen,
  onNotice,
}: {
  gid: number;
  img: EHImageItem;
  onNearEnd?: () => void;
  downloadLock: { current: boolean };
  onOpen: () => void;
  onNotice: (message: string) => void;
}) {
  const saving = useObservable(false);

  const saveImage = async () => {
    if (downloadLock.current) return;
    downloadLock.current = true;
    saving.setValue(true);
    try {
      const ok = await saveSingleImageToPhotos(gid, img);
      if (ok) {
        onNotice(`第 ${img.page + 1} 页已保存到相册`);
      } else {
        onNotice("保存失败，请检查相册权限");
      }
    } catch (e: any) {
      onNotice(`保存失败：${e?.message || "未知错误"}`);
    } finally {
      saving.setValue(false);
      downloadLock.current = false;
    }
  };

  return (
    <DetailImageListRow>
      <Button
        onAppear={onNearEnd}
        buttonStyle="plain"
        frame={{ maxWidth: "infinity" as const }}
        action={onOpen}
        onLongPressGesture={{ minDuration: 500, perform: saveImage }}
      >
          <HStack spacing={isPadScreen() ? 16 : 12} alignment="center" frame={{ maxWidth: "infinity", alignment: "leading" }}> 
            {img.showkey && img.spriteX !== undefined && img.thumbnailUrl ? (
              <SpriteThumb spriteUrl={img.thumbnailUrl} spriteX={img.spriteX} displayWidth={isPadScreen() ? 180 : 130} displayHeight={isPadScreen() ? 270 : 195} />
            ) : img.thumbnailUrl ? (
              <CachedRemoteImage
                url={img.thumbnailUrl}
                width={isPadScreen() ? 180 : 130}
                height={isPadScreen() ? 270 : 195}
                radius={12}
                fill={detailThumbnailFill()}
              />
            ) : (
              <VStack frame={{ width: isPadScreen() ? 180 : 130, height: isPadScreen() ? 135 : 98 }} background="thinMaterial" clipShape={roundedClip(10)} alignment="center">
                <Text font="subheadline" fontWeight="semibold" foregroundStyle={secondaryLabelColor()}>#{img.page + 1}</Text>
              </VStack>
            )}
            <VStack alignment="leading" spacing={2} frame={{ maxWidth: "infinity", alignment: "leading" }}>
              <Text font="body" foregroundStyle={labelColor()} lineLimit={1} multilineTextAlignment="leading">
                {img.name ? img.name : `第 ${img.page + 1} 页`}
              </Text>
              <Text font="caption" foregroundStyle={tertiaryLabelColor()}>{saving.value ? "正在保存..." : "点击查看原图 · 长按保存"}</Text>
            </VStack>
            <Image
              systemName={saving.value ? "arrow.down.circle.fill" : "chevron.right"}
              font="caption"
              foregroundStyle={saving.value ? (GLASS_TOKENS.accent as Color) : tertiaryLabelColor()}
            />
          </HStack>
      </Button>
    </DetailImageListRow>
  );
}

function DetailLoadMoreRow({
  loaded,
  total,
  action,
}: {
  loaded: number;
  total: number;
  action: () => void;
}) {
  return (
    <ZStack
      frame={{ maxWidth: "infinity" as const, minHeight: 56, alignment: "center" }}
      background={{
        style: detailImageRowFill(),
        shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.content, style: "continuous" },
      }}
      clipShape={roundedClip(GLASS_TOKENS.radius.content)}
      listRowBackground={<></>}
      listRowSeparator="hidden"
    >
      <Button
        buttonStyle="plain"
        frame={{ maxWidth: "infinity" as const, minHeight: 56 }}
        action={action}
      >
        <HStack spacing={7} padding={{ horizontal: 14, vertical: 10 }} frame={{ maxWidth: "infinity", alignment: "center" }}>
          <Image systemName="arrow.down.circle" font="subheadline" foregroundStyle={secondaryLabelColor()} />
          <Text font="subheadline" fontWeight="semibold" foregroundStyle={labelColor()}>
            {`加载更多 (${loaded}/${total})`}
          </Text>
        </HStack>
      </Button>
    </ZStack>
  );
}

type JumpTask = {
  active: () => boolean;
  progress: (message: string) => void;
};

function parsePageNumber(raw: string, limit: number) {
  const value = raw.trim().replace(/[０-９]/g, c => String(c.charCodeAt(0) - 65296));
  const n = Number(value);
  if (!/^\d+$/.test(value) || !Number.isSafeInteger(n) || n < 1 || n > limit)
    throw new Error("请输入 1 到 " + limit + " 之间的整数");
  return n - 1;
}

type SeekProps={
 limit:number;disabled?:boolean;current:()=>number;images:EHImageItem[];gid:number;token:string;batch:number;
 onJump:(target:number,task:JumpTask)=>Promise<void>
};
function PageJump(props:SeekProps){
 const {limit,current,onJump}=props;
 const running=useRef(false),serial=useRef(0);
 const status=useObservable(""),locating=useObservable(false);
 useEffect(()=>()=>{serial.current++},[]);
 const open=async()=>{
   if(running.current||limit<2)return;
   running.current=true;status.setValue("");
   const id=++serial.current,active=()=>id===serial.current;
   let target=-1;
   try{
     await Navigation.present(<NavigationStack><SeekPanel {...props} initial={current()} select={v=>{target=v}}/></NavigationStack>);
     if(!active()||target<0)return;
     locating.setValue(true);status.setValue("正在前往第 "+(target+1)+" 页");
     await onJump(target,{active,progress:msg=>{if(active())status.setValue(msg)}});
     if(active())status.setValue("");
   }catch(e:any){if(active())status.setValue(e?.message||"无法跳转，请重试")}
   finally{if(active()){running.current=false;locating.setValue(false)}}
 };
 return <VStack spacing={2} frame={{maxWidth:"infinity"}}>
   {locating.value?<Button title="取消定位" buttonStyle="plain" action={()=>{serial.current++;running.current=false;locating.setValue(false);status.setValue("")}}/>:
   <Button buttonStyle="plain" disabled={props.disabled||limit<2} action={()=>void open()}>
     <HStack spacing={8} frame={{maxWidth:"infinity",minHeight:44}} background={{style:elevatedControlFill(),shape:{type:"rect",cornerRadius:12,style:"continuous"}}}>
       <Image systemName="slider.horizontal.3" foregroundStyle={labelColor()}/>
       <Text font="subheadline" fontWeight="semibold" foregroundStyle={labelColor()}>滑动跳页</Text>
       <Text font="subheadline" foregroundStyle={secondaryLabelColor()}>{current()+1} / {limit}</Text>
     </HStack>
   </Button>}
   {status.value?<Text font="caption">{status.value}</Text>:null}
 </VStack>
}
function SeekPanel({limit,images,gid,token,batch,initial,select}:SeekProps & {initial:number;select:(v:number)=>void}){
 const dismiss=Navigation.useDismiss();
 const input=useObservable(String(initial+1)),note=useObservable(""),manual=useObservable(false);
 const preview=useObservable<EHImageItem|null>(null),revision=useRef(0),timer=useRef<any>(null);
 const value=useObservable(initial+1),closed=useRef(false);
 const stop=()=>{revision.current++;clearTimeout(timer.current)};
 const close=(apply:boolean)=>{
   if(closed.current)return;
   if(apply){
     try{select(parsePageNumber(input.value,limit))}catch(e:any){note.setValue(e.message);return}
   }
   closed.current=true;stop();Keyboard.hide();dismiss()
 };
 const pick=(v:number)=>{
   const n=Math.min(limit,Math.max(1,Math.round(v)));if(closed.current)return;
   value.setValue(n);input.setValue(String(n));stop();preview.setValue(null);note.setValue("");
   const target=n-1,id=revision.current;
   const show=(img?:EHImageItem)=>{if(id!==revision.current)return;if(img?.thumbnailUrl)preview.setValue(img);else note.setValue("暂无预览，仍可跳转")};
   const local=images.find(x=>x.page===target);
   timer.current=setTimeout(async()=>{
     if(local)return show(local);
     try{
       const result=await api.getGalleryInfo(gid,token,Math.floor(target/Math.max(1,batch)));
       show(result.images.find(x=>x.page===target));
     }catch{show()}
   },local?80:260)
 };
 useEffect(()=>{pick(initial+1);return stop},[]);
 const n=value.value,img=preview.value;
 return <VStack navigationTitle="滑动跳页" navigationBarTitleDisplayMode="inline" spacing={12} padding={{horizontal:18,vertical:8}} frame={{maxWidth:"infinity"}}>
   <HStack><Button title="取消" buttonStyle="plain" action={()=>close(false)}/><Spacer/>
     <Text font="headline">第 {n} / {limit} 页</Text><Spacer/>
     <Button title="跳转" buttonStyle="plain" action={()=>close(true)}/>
   </HStack>
   <Slider min={1} max={limit} step={1} value={n} onChanged={pick} frame={{maxWidth:"infinity",minHeight:48}}/>
   <HStack spacing={14}>
     <Button title="−1" disabled={n<=1} action={()=>pick(n-1)}/>
     <Button title={manual.value?"收起输入":"输入页码"} action={()=>{Keyboard.hide();manual.setValue(!manual.value)}}/>
     <Button title="+1" disabled={n>=limit} action={()=>pick(n+1)}/>
   </HStack>
   {manual.value?<TextField title="页码" value={input.value} onChanged={s=>{const t=s.replace(/[０-９]/g,c=>String(c.charCodeAt(0)-65296));if(/^\d*$/.test(t)){if(+t>0&&+t<=limit)pick(+t);input.setValue(t)}}} onSubmit={()=>close(true)}/>:null}
   <Text font="caption">{note.value||"拖动预览，点跳转后换页"}</Text>
   {img?.thumbnailUrl?(img.spriteX!==undefined?
       <SpriteThumb key={String(img.page)} spriteUrl={img.thumbnailUrl} spriteX={img.spriteX} displayWidth={128} displayHeight={192}/>:
       <CachedRemoteImage key={String(img.page)} url={img.thumbnailUrl} width={128} height={192} radius={8} fill={detailThumbnailFill()}/>):
       <Text font="caption">{note.value?"":"预览中…"}</Text>}
   <Spacer/>
 </VStack>
}


// Load only the missing thumbnail indexes, never the intervening full images.
async function locatePicture(target: number, task: JumpTask, images: () => EHImageItem[],
  loadMore: () => Promise<void>, error: () => string) {
  while (task.active()) {
    const list = images();
    const idx = list.findIndex(item => item.page === target);
    if (idx >= 0) return idx;
    if (list.length && list[list.length - 1].page > target) break;
    const before = list.length;
    task.progress("已索引 " + before + " 张，目标第 " + (target + 1) + " 张");
    await loadMore();
    if (!task.active()) return -1;
    if (images().length <= before) throw new Error(error() || "暂时无法加载更多，请重试");
  }
  if (task.active()) throw new Error("未找到目标图片，请重新打开图库");
  return -1;
}

function cacheSearchBatch(cache: Map<number, EHGallerySearchPage>, first: number, batch: EHGallerySearchPage) {
  const rows = batch.items;
  for (let offset = 0; offset < rows.length || offset === 0; offset += 20) {
    const items = rows.slice(offset, offset + 20);
    const more = offset + 20 < rows.length;
    if (more && items.length === 20 && rows.length - offset < 40 && batch.nextCursor) {
      cache.set(first + offset / 20, { ...batch, items, nextCursor: items[19].gid });
      break;
    }
    cache.set(first + offset / 20, { ...batch, items, nextCursor: more ? items[19].gid : batch.nextCursor });
  }
  return cache.get(first)!;
}

let searchSessionCookies = api.cookies;
function checkSearchSession() {
  if (searchSessionCookies !== api.cookies) {
    recentSearchPages.clear();
    pendingSearchPages.clear();
    searchSessionCookies = api.cookies;
  }
}
const recentSearchPages = new Map<string, Map<number, EHGallerySearchPage>>();
const pendingSearchPages = new Map<string, Promise<EHGallerySearchPage>>();
function fetchResults(query: string, filters: Filters, cursor?: number) {
  checkSearchSession();
  const key = JSON.stringify([api.exhentai, api.isLoggedIn, query, filters, cursor]);
  const existing = pendingSearchPages.get(key);
  if (existing) return existing;
  const promise = api.searchPage(searchOptions(query, filters, cursor));
  pendingSearchPages.set(key, promise);
  const done = () => { if (pendingSearchPages.get(key) === promise) pendingSearchPages.delete(key); };
  promise.then(done, done);
  return promise;
}

function seedResults(cache: Map<number, EHGallerySearchPage>, query: string, batch: EHGallerySearchPage, filters: Filters) {
  checkSearchSession();
  const key = JSON.stringify([api.exhentai, api.isLoggedIn, query, filters]);
  const previous = recentSearchPages.get(key);
  const old = previous?.get(0);
  const first = cacheSearchBatch(cache, 0, batch);
  if (previous && previous !== cache && old && old.totalCount === first.totalCount &&
      first.nextCursor && first.nextCursor === old.nextCursor &&
      old.items.map(x => x.gid).join(",") === first.items.map(x => x.gid).join(",")) {
    for (const [page, value] of previous) {
      if (!cache.has(page) && cache.get(page - 1)?.nextCursor === previous.get(page - 1)?.nextCursor)
        cache.set(page, value);
    }
  }
  recentSearchPages.delete(key);
  if (first.items.length) recentSearchPages.set(key, cache);
  if (recentSearchPages.size > 3) recentSearchPages.delete(Array.from(recentSearchPages.keys())[0]);
  return first;
}

function estimateCursor(cache: Map<number, EHGallerySearchPage>, target: number) {
  const first = cache.get(0);
  if (!first?.items.length) throw new Error("请先重新搜索");
  let last = 0;
  while (last < target - 1 && cache.has(last + 1)) last++;
  const anchor = cache.get(last)!;
  if (!anchor.nextCursor) throw new Error("已到末页");
  const top = first.items[0].gid;
  const end = anchor.nextCursor;
  const seen = last * 20 + anchor.items.length;
  const distance = target * 20 - seen;
  if (distance <= 0) return end;
  if (top <= end || end <= 1) throw new Error("当前结果无法估算，请换个页码");
  const recentStep = (top - end) / Math.max(1, seen - 1);
  const remaining = first.totalCount - seen;
  const globalStep = remaining > distance ? (end - 1) / remaining : recentStep;
  const blend = remaining > 0 ? Math.min(1, distance / remaining) : 0;
  const step = recentStep * (1 - blend) + globalStep * blend;
  const maxOffset = remaining > distance ? end * (1 - (1 - blend) * .35) : end * .97;
  const offset = Math.max(1, Math.min(Math.round(distance * step), Math.floor(maxOffset)));
  return Math.max(1, end - offset);
}

async function quickResults(target: number, task: JumpTask, exact: Map<number, EHGallerySearchPage>,
  nearby: Map<number, EHGallerySearchPage>, query: string, filters: Filters) {
  if (exact.has(target)) return false;
  if (nearby.has(target)) return true;
  const prior = exact.get(target - 1);
  const prev = prior || nearby.get(target - 1);
  if (prev && !prev.nextCursor) throw new Error("已到末页");
  const cursor = prev?.nextCursor ?? estimateCursor(exact, target);
  const response = await fetchResults(query, filters, cursor);
  if (!task.active()) return false;
  if (!response.items.length || response.items[0].gid >= cursor ||
      response.items[0].gid === exact.get(0)?.items[0].gid)
    throw new Error("该位置没有可用结果，请尝试较小页码");
  const origin = exact.get(0)!;
  cacheSearchBatch(prior ? exact : nearby, target, {
    ...response, totalCount: origin.totalCount, totalIsApproximate: origin.totalIsApproximate
  });
  return !prior;
}



function GalleryImagesSection({
  gid,
  images,
  fileCount,
  pageCount,
  moreError,
  currentPage,
  downloadLock,
  onOpen,
  onLoadPage,
  onNotice,
}: {
  gid: number;
  images: Observable<EHImageItem[]>;
  fileCount: number;
  pageCount?: number;
  moreError: Observable<string>;
  currentPage: { current: number };
  downloadLock: { current: boolean };
  onOpen: (img: EHImageItem) => void;
  onLoadPage: (page: number) => void;
  onNotice: (message: string) => void;
}) {
  const loadedImages = images.value;
  const append = () => {
    if (!moreError.value && images.value.length === loadedImages.length && loadedImages.length < fileCount)
      onLoadPage(currentPage.current + 1);
  };
  useEffect(() => {
    if (!loadedImages.length || loadedImages.length >= Math.min(60, fileCount)) return;
    const timer = setTimeout(append, 50);
    return () => clearTimeout(timer);
  }, [loadedImages.length, fileCount]);
  const cols = gridColumnCount(true);
  const tileW = gridCardWidth(cols, 10, 28);
  const tileH = Math.round(tileW * 1.42);
  const rows = chunkRows(loadedImages, cols);
  return (
    <Section>
      <ShelfHeader title="图片预览" caption={`${loadedImages.length}/${fileCount}`} />
      {rows.map((rowItems, rowIdx) => (
        <HStack key={`img-row-${rowItems[0]?.page ?? rowIdx}`} spacing={10} alignment="top" frame={{ maxWidth: "infinity", alignment: "leading" }} listRowBackground={<></>} listRowSeparator="hidden">
          {rowItems.map((img, colIdx) => {
            const index = rowIdx * cols + colIdx;
            return (
              <Button key={img.page} buttonStyle="plain" frame={{ width: tileW }}
                onAppear={index === Math.max(0, loadedImages.length - 10) ? append : undefined}
                action={() => onOpen(img)}
                onLongPressGesture={{ minDuration: 500, perform: async () => {
                  if (downloadLock.current) return;
                  downloadLock.current = true;
                  try { const ok = await saveSingleImageToPhotos(gid, img); onNotice(ok ? `第 ${img.page + 1} 页已保存到相册` : "保存失败，请检查相册权限"); }
                  catch (e: any) { onNotice(`保存失败：${e?.message || "未知错误"}`); }
                  finally { downloadLock.current = false; }
                } }}>
                <VStack spacing={4} frame={{ width: tileW }}>
                  {img.showkey && img.spriteX !== undefined && img.thumbnailUrl ? (
                    <SpriteThumb spriteUrl={img.thumbnailUrl} spriteX={img.spriteX} displayWidth={tileW} displayHeight={tileH} />
                  ) : img.thumbnailUrl ? (
                    <CachedRemoteImage url={img.thumbnailUrl} width={tileW} height={tileH} radius={10} fill={detailThumbnailFill()} />
                  ) : (
                    <VStack frame={{ width: tileW, height: tileH }} background="thinMaterial" clipShape={roundedClip(10)} alignment="center">
                      <Text font="subheadline" fontWeight="semibold" foregroundStyle={secondaryLabelColor()}>#{img.page + 1}</Text>
                    </VStack>
                  )}
                  <Text font="caption" fontWeight="semibold" foregroundStyle={secondaryLabelColor()} lineLimit={1}>第 {img.page + 1} 页</Text>
                </VStack>
              </Button>
            );
          })}
          {rowItems.length < cols ? <Spacer /> : null}
        </HStack>
      ))}
      {moreError.value ? (
        <GlassSurface>
          <VStack alignment="leading" spacing={8} padding={14} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <Text font="caption" foregroundStyle="orange" multilineTextAlignment="leading">{moreError.value}</Text>
            <GlassActionButton title="重试加载" systemImage="arrow.clockwise" action={() => onLoadPage(currentPage.current + 1)} />
          </VStack>
        </GlassSurface>
      ) : null}
      {loadedImages.length < fileCount ? (
        <DetailLoadMoreRow
          loaded={loadedImages.length}
          total={fileCount}
          action={() => onLoadPage(currentPage.current + 1)}
        />
      ) : null}
    </Section>
  );
}

function readSavedPage(gid: number, token: string): number {
  const stableKey = "eh_book_progress_" + (api.exhentai ? "ex" : "eh") + "_" + gid;
  const legacyKey = searchScope() + "_book_" + gid + "_" + token;
  const a = Number(Storage.get(stableKey));
  if (Number.isFinite(a) && a > 0) return a;
  const b = Number(Storage.get(legacyKey));
  return Number.isFinite(b) && b > 0 ? b : 0;
}
function writeSavedPage(gid: number, token: string, page: number): void {
  if (!Number.isFinite(page) || page < 0) return;
  const val = String(Math.floor(page));
  try { Storage.set("eh_book_progress_" + (api.exhentai ? "ex" : "eh") + "_" + gid, val); } catch {}
  try { Storage.set(searchScope() + "_book_" + gid + "_" + token, val); } catch {}
}

function GalleryDetailView({
  gid,
  token,
  initialTitle,
  onLanguageDetected,
}: {
  gid: number;
  token: string;
  initialTitle: string;
  onLanguageDetected?: (gid: number, language: string) => void;
}) {
  
  const appearanceTick = useObservable(0);
  useEffect(() => {
    const listener = (v: number) => appearanceTick.setValue(v);
    appearanceSubscribers.add(listener);
    return () => {
      appearanceSubscribers.delete(listener);
    };
  }, []);
  void appearanceTick.value;

  const dismiss = Navigation.useDismiss();
  const isActive = useRef(true);
  const gallery = useObservable<EHGalleryDetail | null>(null);
  const loading = useObservable(true);
  const errorMsg = useObservable("");
  const moreError = useObservable("");
  const currentPage = useRef(0);
  const images = useObservable<EHImageItem[]>([]);
  const detailPagesInFlight = useRef(new Set<number>());
  const singleDownloadLock = useRef(false);
  const visitRecorded = useRef(false);
  const openingTag=useRef(false);
  const openTag = async (item:DetailTagItem)=>{
    if(openingTag.current || !isActive.current)return;
    openingTag.current=true;
    try{await presentFull(<NavigationStack><TagSearchPage query={item.query}/></NavigationStack>)}
    catch{if(isActive.current)showCopyNotice("无法打开标签，请重试")}
    finally{openingTag.current=false}
  };
  const localSite = useRef<"eh" | "ex">(api.exhentai ? "ex" : "eh");
  const locallyFavorited = useObservable(isLocalFavorite(gid, localSite.current));
  const tagFavoriteKeys = useObservable<Set<string>>(() => new Set(
    listLocalTagFavorites()
      .filter((item: LocalTagFavoriteRecord) => item.site === localSite.current)
      .map((item: LocalTagFavoriteRecord) => item.key),
  ));
  
  const zipDownloading = useObservable(false);
  const zipProgress = useObservable("");
  const zipCancelToken = useRef<ZipCancelToken | null>(null);
  const lastZipProgressAt = useRef(0);
  const copyNotice = useObservable("");
  const copyNoticeTimer = useRef<any>(null);

  useEffect(() => subscribeLocalLibrary(() => {
    locallyFavorited.setValue(isLocalFavorite(gid, localSite.current));
    tagFavoriteKeys.setValue(new Set(
      listLocalTagFavorites()
        .filter((item: LocalTagFavoriteRecord) => item.site === localSite.current)
        .map((item: LocalTagFavoriteRecord) => item.key),
    ));
  }), []);

  useEffect(() => {
    isActive.current = true;
    const timer = setTimeout(() => {
      if (isActive.current && !gallery.value) loadGallery(0);
    }, 0);
    return () => {
      clearTimeout(timer);
      isActive.current = false;
      if (copyNoticeTimer.current) clearTimeout(copyNoticeTimer.current);
      if (zipCancelToken.current) zipCancelToken.current.cancelled = true;
    };
  }, [gid, token]);

  const loadGallery = async (page: number) => {
    if (detailPagesInFlight.current.has(page)) return;
    detailPagesInFlight.current.add(page);
    if (page === 0) {
      loading.setValue(true);
      errorMsg.setValue("");
    } else if (moreError.value) {
      moreError.setValue("");
    }
    try {
      const detail = await api.getGalleryInfo(gid, token, page);
      if (!isActive.current) return;
      if (page === 0) {
        gallery.setValue(detail);
        images.setValue(detail.images);
        if (!visitRecorded.current) {
          visitRecorded.current = true;
          recordGalleryVisit(detail, localSite.current);
        }
        locallyFavorited.setValue(isLocalFavorite(gid, localSite.current));
        if (detail.language && onLanguageDetected) {
          onLanguageDetected(gid, detail.language);
        }
      } else {
        const seenPages = new Set(images.value.map((item) => item.page));
        const incoming = detail.images.filter((item: EHImageItem) => !seenPages.has(item.page));
        if (!incoming.length) throw new Error("未获取到新图片，请重试");
        images.setValue([...images.value, ...incoming]);
      }
      currentPage.current = Math.max(currentPage.current, page);
    } catch (e: any) {
      if (!isActive.current) return;
      if (page === 0) errorMsg.setValue(e.message || "加载失败");
      else moreError.setValue(e.message || "加载更多失败");
    } finally {
      detailPagesInFlight.current.delete(page);
      if (isActive.current && page === 0) loading.setValue(false);
    }
  };
  const savedImage=useObservable<number>(()=>readSavedPage(gid,token));
  const resuming=useObservable(false);
  const resumeReading = async (fromStart = false) => {
    const g = gallery.value;
    if (!g || resuming.value) return;
    if (fromStart || savedImage.value <= 0) {
      if (images.value[0]) void openReader(images.value[0]);
      return;
    }
    resuming.setValue(true);
    try {
      const target = Math.min(savedImage.value, Math.max(0, g.fileCount - 1));
      const idx = await locatePicture(target, { active: () => isActive.current, progress: (m) => showCopyNotice(m) }, () => images.value, async () => {
        const page = currentPage.current + 1;
        if (detailPagesInFlight.current.has(page)) {
          while (isActive.current && detailPagesInFlight.current.has(page)) await new Promise<void>(r => setTimeout(() => r(), 100));
        } else await loadGallery(page);
      }, () => moreError.value);
      if (idx >= 0 && isActive.current) void openReader(images.value[idx]);
    } catch (e: any) { showCopyNotice(e?.message || "恢复阅读失败"); }
    finally { if (isActive.current) resuming.setValue(false); }
  };
  const readerPresenting = useRef(false);
  const openReader = async (img: EHImageItem) => {
    if (readerPresenting.current) return;
    const readerImages = images.value;
    if (readerImages.length === 0) return;
    const startIndex = readerImages.findIndex((item) => item.page === img.page);
    if (startIndex < 0) return;
    readerPresenting.current = true;
    try {
      await presentFull(
        <ReaderView
          gid={gid}
          token={token}
          images={readerImages}
          startPage={startIndex}
          fileCount={gallery.value?.fileCount ?? readerImages.length}
          initialNextDetailPage={currentPage.current + 1}
        />
      );
    } finally {
      readerPresenting.current = false;
      if(isActive.current)savedImage.setValue(readSavedPage(gid,token));
    }
  };
  const startZipDownload = async () => {
    if (zipDownloading.value) return;
    const g = gallery.value;
    if (!g) return;
    const cancelToken: ZipCancelToken = { cancelled: false };
    zipCancelToken.current = cancelToken;
    zipDownloading.setValue(true);
    zipProgress.setValue("准备中...");
    showCopyNotice("已开始打包下载");
    try {
      const zipPath = await downloadGalleryZip(
        gid,
        token,
        g.fileCount ?? images.value.length,
        images.value,
        cancelToken,
        (done, total) => {
          if (!isActive.current || cancelToken.cancelled) return;
          const now = Date.now();
          if (done === total || now - lastZipProgressAt.current >= 250) {
            lastZipProgressAt.current = now;
            zipProgress.setValue(`${done}/${total}`);
          }
        },
      );
      if (!isActive.current) return;
      zipProgress.setValue("打包完成");
      showCopyNotice("打包完成，正在打开保存菜单");
      try {
        await DocumentInteraction.optionsMenu(zipPath);
        if (isActive.current) showCopyNotice("打包完成，ZIP 已生成");
      } catch {
        showCopyNotice("打包完成，可在 Scripting 文档目录找到 ZIP");
      }
    } catch (e: any) {
      if (!isActive.current) return;
      if (e instanceof ZipCancelledError) {
        showCopyNotice("打包下载已取消");
      } else {
        showCopyNotice(`下载失败：${e?.message || "未知错误"}`);
      }
    } finally {
      if (zipCancelToken.current === cancelToken) zipCancelToken.current = null;
      if (isActive.current) {
        zipDownloading.setValue(false);
        zipProgress.setValue("");
      }
    }
  };

  const requestZipCancellation = () => {
    const cancelToken = zipCancelToken.current;
    if (!cancelToken || cancelToken.cancelled) return;
    cancelToken.cancelled = true;
    zipProgress.setValue("正在取消...");
  };

  const g = gallery.value;

  const showCopyNotice = (message: string) => {
    if (copyNoticeTimer.current) clearTimeout(copyNoticeTimer.current);
    copyNotice.setValue(message);
    copyNoticeTimer.current = setTimeout(() => {
      if (isActive.current) copyNotice.setValue("");
    }, 2400);
  };

  const copyText = async (label: string, value: string) => {
    await Pasteboard.setString(value);
    showCopyNotice(`已复制${label}`);
  };

  const copyAllInfo = async () => {
    if (!g) return;
    const lines = [
      `标题: ${g.title || g.englishTitle || g.japaneseTitle || "未知"}`,
      `Posted: ${g.postedTime}`,
      `Parent: ${g.parentTitle ? g.parentTitle : g.parentGid ? `#${g.parentGid}` : "None"}`,
      `Visible: ${g.visibleText ?? (g.visible ? "Yes" : "No")}${g.invisibleCause ? ` (${g.invisibleCause})` : ""}`,
      `Language: ${g.language || "—"}`,
      `File Size: ${g.fileSize}`,
      `Favorited: ${(g.favoriteCount ?? 0) > 0 ? `${g.favoriteCount} times` : g.favorited ? "Yes" : "Never"}`,
    ];
    await Pasteboard.setString(lines.join("\n"));
    showCopyNotice("已复制全部作品信息");
  };

  const copyTag = async (namespace: string, name: string) => {
    const text = `${namespace}:${name}`;
    await Pasteboard.setString(text);
    showCopyNotice(`已复制标签：${name}`);
  };

  const syncing=useObservable(false),syncInfo=useObservable(""),synced=useObservable(false);
  const syncLock=useRef(false);
  const collect=async(g:EHGalleryDetail)=>{
    if(syncLock.current)return;
    syncLock.current=true;syncing.setValue(true);
    try{
      if(!isLocalFavorite(g.gid,localSite.current))setLocalFavorite(g,localSite.current,true);
      locallyFavorited.setValue(true);
      syncInfo.setValue("本地已收藏，正在同步账号…");
      if((api.exhentai?"ex":"eh")!==localSite.current)throw Error("站点已切换，请重新打开作品");
      const folder=await api.saveAccountFavorite(g.gid,g.token);
      if(!isActive.current)return;
      synced.setValue(true);
      syncInfo.setValue("已收藏到本地和账号 · 收藏夹 "+(folder+1));
    }catch(e:any){
      if(isActive.current){
        synced.setValue(false);
        syncInfo.setValue((isLocalFavorite(g.gid,localSite.current)?"已保留本地收藏，账号未确认 · ":"收藏失败 · ")+(e?.message||"请重试"))
      }
    }finally{syncLock.current=false;if(isActive.current)syncing.setValue(false)}
  };
  const saveTagBoth=async(item:DetailTagItem)=>{
    if(!listLocalTagFavorites().some(t=>t.key===item.favoriteKey))
      setLocalTagFavorite({site:localSite.current,namespace:item.namespace,name:item.name,query:item.query});
    showCopyNotice("本地已收藏，正在同步标签…");
    try{
      const result=await api.saveAccountTag(item.namespace,item.name);
      if(isActive.current)showCopyNotice(result==="watched"?"已本地收藏并加入账号关注":"已本地收藏，网站已保存该标签，原设置不变");
    }catch(e:any){if(isActive.current)showCopyNotice("已保留本地标签 · "+e.message)}
  };

  const toggleTagFavorite = (item: DetailTagItem, favorited: boolean) => {
    if (favorited) {
      removeLocalTagFavorite(item.favoriteKey);
      showCopyNotice(`已取消本地收藏标签：${tagLabel(item.namespace,item.name)}`);
    } else {
      setLocalTagFavorite({
        site: localSite.current,
        namespace: item.namespace,
        name: item.name,
        query: item.query,
      });
      showCopyNotice(`已本地收藏标签：${tagLabel(item.namespace,item.name)}`);
    }
  };

  return (
    <ZStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <PageBackground />
      <List
        listStyle="plain"
        listRowSpacing={10}
        listSectionSpacing={24}
        scrollContentBackground="hidden"
        listRowBackground={<></>}
        listRowSeparator="hidden"
        navigationTitle={g ? extractTitle(g as any) : initialTitle}
        navigationBarTitleDisplayMode="inline"
        navigationBarBackButtonHidden={true}
        toolbar={
          <Toolbar>
            <ToolbarItem placement="topBarLeading">
              <Button title="返回" systemImage="chevron.left" action={dismiss} />
            </ToolbarItem>
          </Toolbar>
        }
      >
        {loading.value && !g ? (
          <Section>
            <GlassListRow>
              <Text font="subheadline" foregroundStyle={secondaryLabelColor()}>加载中...</Text>
            </GlassListRow>
          </Section>
        ) : errorMsg.value ? (
          <Section>
            <GlassSurface>
              <VStack alignment="leading" spacing={12} padding={14} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                <Text font="subheadline" foregroundStyle="red" multilineTextAlignment="leading">{errorMsg.value}</Text>
                <GlassActionButton title="重试" systemImage="arrow.clockwise" action={() => loadGallery(0)} />
              </VStack>
            </GlassSurface>
          </Section>
        ) : g ? (
          <>
            <Section>
              <VStack alignment="leading" spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }} listRowBackground={<></>} listRowSeparator="hidden">
                <ShelfHeader title="基本信息" />
                <GlassSurface sculpted={true}>
                  <VStack alignment="leading" spacing={10} padding={14} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                    <Text
                      font="headline"
                      fontWeight="semibold"
                      foregroundStyle={labelColor()}
                      frame={{ maxWidth: "infinity", alignment: "leading" }}
                      multilineTextAlignment="leading"
                      onLongPressGesture={{ minDuration: 500, perform: () => copyText("标题", extractTitle(g as any)) }}
                    >
                      {extractTitle(g as any)}
                    </Text>
                    <HStack spacing={isPadScreen() ? 16 : 12} alignment="top" frame={{ maxWidth: "infinity", alignment: "leading" }}>
                      {g.coverUrl ? (
                        <ZStack frame={{ width: isPadScreen() ? 180 : 124, height: isPadScreen() ? 260 : 180 }} shadow={detailImageShadow()}>
                          <ZStack frame={{ width: isPadScreen() ? 180 : 124, height: isPadScreen() ? 260 : 180 }} background={{ style: detailSurfaceFill(), shape: { type: "rect", cornerRadius: 12, style: "continuous" } }} clipShape={roundedClip(12)}>
                            <CachedRemoteImage
                              url={g.coverUrl}
                              width={isPadScreen() ? 180 : 124}
                              height={isPadScreen() ? 260 : 180}
                              radius={12}
                              fill={detailSurfaceFill()}
                            />
                            <Rectangle
                              fill={detailImageLighting()}
                              frame={{ width: isPadScreen() ? 180 : 124, height: isPadScreen() ? 260 : 180 }}
                              allowsHitTesting={false}
                            />
                          </ZStack>
                        </ZStack>
                      ) : null}
                      <VStack alignment="leading" spacing={6} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                        <HStack alignment="center" spacing={8}>
                          <CategoryBadge category={g.category} />
                          {g.isAI ? (
                            <Text font="caption2" fontWeight="bold" foregroundStyle="purple">AI</Text>
                          ) : null}
                          <Text font="subheadline" fontWeight="semibold" foregroundStyle={labelColor()}>
                            ★ {g.rating.toFixed(1)} ({g.ratingCount})
                          </Text>
                          <Text font="subheadline" foregroundStyle={secondaryLabelColor()}>{g.fileCount}P</Text>
                        </HStack>
                        {g.japaneseTitle ? (
                          <Text font="subheadline" foregroundStyle={secondaryLabelColor()} lineLimit={2} multilineTextAlignment="leading">
                            {g.japaneseTitle}
                          </Text>
                        ) : null}
                        {g.language ? <Text font="caption" foregroundStyle={secondaryLabelColor()}>语言: {tagLabel("language",g.language)}</Text> : null}
                        <Text font="caption" foregroundStyle={secondaryLabelColor()} multilineTextAlignment="leading">
                          {g.uploader} · {g.postedTime}
                        </Text>
                      </VStack>
                    </HStack>
                    { }
                    <VStack alignment="leading" spacing={5} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                      <HStack spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }} onLongPressGesture={{ minDuration: 500, perform: () => copyText(" Posted", g.postedTime) }}>
                        <Text font="caption2" foregroundStyle={tertiaryLabelColor()} frame={{ width: 72, alignment: "leading" }}>Posted</Text>
                        <Text font="caption2" foregroundStyle={labelColor()} frame={{ maxWidth: "infinity", alignment: "leading" }} multilineTextAlignment="leading">{g.postedTime}</Text>
                      </HStack>
                      <HStack spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }} onLongPressGesture={{ minDuration: 500, perform: () => copyText(" Parent", g.parentTitle ? g.parentTitle : g.parentGid ? `#${g.parentGid}` : "None") }}>
                        <Text font="caption2" foregroundStyle={tertiaryLabelColor()} frame={{ width: 72, alignment: "leading" }}>Parent</Text>
                        <Text font="caption2" foregroundStyle={labelColor()} frame={{ maxWidth: "infinity", alignment: "leading" }} multilineTextAlignment="leading">
                          {g.parentTitle ? g.parentTitle : g.parentGid ? `#${g.parentGid}` : "None"}
                        </Text>
                      </HStack>
                      <HStack spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }} onLongPressGesture={{ minDuration: 500, perform: () => copyText(" Visible", `${g.visibleText ?? (g.visible ? "Yes" : "No")}${g.invisibleCause ? ` (${g.invisibleCause})` : ""}`) }}>
                        <Text font="caption2" foregroundStyle={tertiaryLabelColor()} frame={{ width: 72, alignment: "leading" }}>Visible</Text>
                        <Text font="caption2" foregroundStyle={g.visible ? labelColor() : "red"} frame={{ maxWidth: "infinity", alignment: "leading" }} multilineTextAlignment="leading">
                          {g.visibleText ?? (g.visible ? "Yes" : "No")}
                          {g.invisibleCause ? ` (${g.invisibleCause})` : ""}
                        </Text>
                      </HStack>
                      <HStack spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }} onLongPressGesture={{ minDuration: 500, perform: () => copyText(" Language", g.language || "—") }}>
                        <Text font="caption2" foregroundStyle={tertiaryLabelColor()} frame={{ width: 72, alignment: "leading" }}>Language</Text>
                        <Text font="caption2" foregroundStyle={labelColor()} frame={{ maxWidth: "infinity", alignment: "leading" }} multilineTextAlignment="leading">{g.language ? tagLabel("language",g.language) : "—"}</Text>
                      </HStack>
                      <HStack spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }} onLongPressGesture={{ minDuration: 500, perform: () => copyText(" File Size", g.fileSize) }}>
                        <Text font="caption2" foregroundStyle={tertiaryLabelColor()} frame={{ width: 72, alignment: "leading" }}>File Size</Text>
                        <Text font="caption2" foregroundStyle={labelColor()} frame={{ maxWidth: "infinity", alignment: "leading" }} multilineTextAlignment="leading">{g.fileSize}</Text>
                      </HStack>
                      <HStack spacing={8} frame={{ maxWidth: "infinity", alignment: "leading" }} onLongPressGesture={{ minDuration: 500, perform: () => copyText(" Favorited", `${g.favoriteCount ?? (g.favorited ? 1 : 0)}`) }}>
                        <Text font="caption2" foregroundStyle={tertiaryLabelColor()} frame={{ width: 72, alignment: "leading" }}>Favorited</Text>
                        <HStack spacing={4} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                          <Image systemName="heart.fill" font="caption2" foregroundStyle="#ff2d55" />
                          <Text font="caption2" foregroundStyle={labelColor()} multilineTextAlignment="leading">
                            {(g.favoriteCount ?? 0) > 0 ? `${g.favoriteCount}` : g.favorited ? "1" : "0"}
                          </Text>
                        </HStack>
                      </HStack>
                      { }
                      <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
                        <GlassActionButton
                          title={resuming.value ? "定位中…" : savedImage.value > 0 ? `继续阅读 · 第 ${savedImage.value + 1} / ${g.fileCount} 页` : `开始阅读 · 共 ${g.fileCount} 页`}
                          systemImage={savedImage.value > 0 ? "bookmark.fill" : "book.fill"}
                          tint={GLASS_TOKENS.accent}
                          disabled={resuming.value || images.value.length === 0}
                          action={() => void resumeReading(false)}
                        />
                        {savedImage.value > 0 ? (
                          <Button buttonStyle="bordered" disabled={resuming.value} action={() => void resumeReading(true)}>
                            <Text font="caption" fontWeight="semibold">从第1页</Text>
                          </Button>
                        ) : null}
                      </HStack>
                      <GlassActionButton title={syncing.value?"同步中…":synced.value?"已收藏 · 本地和账号":locallyFavorited.value?"同步到账号收藏":"收藏 · 本地和账号"} systemImage="heart.fill" disabled={syncing.value} action={()=>void collect(g)}/>
                      {syncInfo.value?<Text font="caption">{syncInfo.value}</Text>:null}
                      <GlassActionButton title="收藏作者和标签" systemImage="person.2.fill" action={()=>void launchShelf("tags",g)}/>
                      <HStack frame={{ maxWidth: "infinity", alignment: "trailing" }} spacing={8}>
                        <GalleryZipButton
                          downloading={zipDownloading}
                          progress={zipProgress}
                          onStart={startZipDownload}
                          onCancel={requestZipCancellation}
                        />
                        <Button
                          buttonStyle="plain"
                          frame={{ maxWidth: "infinity", minHeight: 42 }}
                          layoutPriority={1}
                          background={{ style: elevatedControlFill(), shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.control, style: "continuous" } }}
                          shadow={elevatedControlShadow()}
                          action={copyAllInfo}
                        >
                          <HStack spacing={3} padding={{ horizontal: 4 }} frame={{ maxWidth: "infinity", minHeight: 42, alignment: "center" }}>
                            <Image systemName="doc.on.doc" font="caption" foregroundStyle={labelColor()} />
                            <Text font="caption" fontWeight="semibold" foregroundStyle={labelColor()} lineLimit={1} allowsTightening={true} layoutPriority={1}>全部复制</Text>
                          </HStack>
                        </Button>
                        <Button
                          buttonStyle="plain"
                          frame={{ maxWidth: "infinity", minHeight: 42 }}
                          layoutPriority={1}
                          background={{ style: elevatedControlFill(), shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.control, style: "continuous" } }}
                          shadow={elevatedControlShadow()}
                          action={()=>void launchShelf("favorite",g)}
                        >
                          <HStack spacing={3} padding={{ horizontal: 4 }} frame={{ maxWidth: "infinity", minHeight: 42, alignment: "center" }}>
                            <Image systemName="folder" font="caption" foregroundStyle={locallyFavorited.value ? "#ff2d55" : labelColor()} />
                            <Text font="caption" fontWeight="semibold" foregroundStyle={locallyFavorited.value ? "#ff2d55" : labelColor()} lineLimit={1} allowsTightening={true} layoutPriority={1}>分组</Text>
                          </HStack>
                        </Button>
                        <Button
                          buttonStyle="plain"
                          frame={{ maxWidth: "infinity", minHeight: 42 }}
                          layoutPriority={1}
                          background={{ style: elevatedControlFill(), shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.control, style: "continuous" } }}
                          shadow={elevatedControlShadow()}
                          action={() => {
                            const first = images.value[0];
                            if (first) openReader(first);
                          }}
                        >
                          <HStack spacing={3} padding={{ horizontal: 4 }} frame={{ maxWidth: "infinity", minHeight: 42, alignment: "center" }}>
                            <Image systemName="book.fill" font="caption" foregroundStyle={labelColor()} />
                            <Text font="caption" fontWeight="semibold" foregroundStyle={labelColor()} lineLimit={1} allowsTightening={true} layoutPriority={1}>阅读</Text>
                          </HStack>
                        </Button>
                      </HStack>
                    </VStack>
                  </VStack>
                </GlassSurface>
              </VStack>
            </Section>

            {g.tags.length > 0 ? (
              <Section>
                <VStack alignment="leading" spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }} listRowBackground={<></>} listRowSeparator="hidden">
                  <ShelfHeader title="标签" caption={`${g.tags.length} 个 · 点击搜索，长按更多操作`} />
                  <GlassSurface sculpted={true}>
                    <VStack alignment="leading" spacing={8} padding={14} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                      {groupTagsByNamespace(g.tags).map(([ns, names]: [string, string[]]) => (
                        <VStack alignment="leading" spacing={4} frame={{ maxWidth: "infinity", alignment: "leading" }} key={ns}>
                          <Text font="caption2" fontWeight="semibold" foregroundStyle={tertiaryLabelColor()}>
                            {(namespaceTranslations as Record<string, string>)[ns] || ns}
                          </Text>
                          <DetailTagFlow
                            key={`${localSite.current}:${ns}`}
                            namespace={ns}
                            names={names}
                            site={localSite.current}
                            favoriteKeys={tagFavoriteKeys.value}
                            onSearch={openTag}
                            onSaveBoth={saveTagBoth} onToggleFavorite={toggleTagFavorite}
                            onCopy={(item) => copyTag(item.namespace, item.name)}
                          />
                        </VStack>
                      ))}
                    </VStack>
                  </GlassSurface>
                </VStack>
              </Section>
            ) : null}

            {g.comments.length > 0 ? (
              <Section>
                <VStack alignment="leading" spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }} listRowBackground={<></>} listRowSeparator="hidden">
                  <ShelfHeader title="评论" caption={`${g.commentCount} 条`} />
                  <GlassSurface sculpted={true}>
                    <VStack alignment="leading" spacing={12} padding={14} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                      {g.comments.map((c: EHComment) => (
                        <VStack alignment="leading" spacing={4} frame={{ maxWidth: "infinity", alignment: "leading" }} key={c.id}>
                          <HStack alignment="center" spacing={6} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                            <Text font="subheadline" fontWeight="semibold" foregroundStyle={labelColor()} lineLimit={1}>
                              {c.commenter}
                            </Text>
                            {c.isUploader ? (
                              <Text font="caption2" fontWeight="semibold" foregroundStyle="blue">上传者</Text>
                            ) : null}
                            <Spacer />
                            {c.score !== 0 || c.voteCount > 0 ? (
                              <Text font="caption" foregroundStyle={secondaryLabelColor()}>
                                {c.score > 0 ? `+${c.score}` : c.score} 分 · {c.voteCount} 票
                              </Text>
                            ) : null}
                          </HStack>
                          {c.postedTime ? (
                            <Text font="caption" foregroundStyle={tertiaryLabelColor()}>{c.postedTime}</Text>
                          ) : null}
                          {c.type && !c.isUploader ? (
                            <Text font="caption2" foregroundStyle={tertiaryLabelColor()}>{c.type}</Text>
                          ) : null}
                          <Text
                            font="subheadline"
                            foregroundStyle={labelColor()}
                            multilineTextAlignment="leading"
                            onLongPressGesture={{
                              minDuration: 500,
                              perform: () => copyText("评论内容", c.body),
                            }}
                          >
                            {c.body}
                          </Text>
                        </VStack>
                      ))}
                    </VStack>
                  </GlassSurface>
                </VStack>
              </Section>
            ) : null}

            <Section>
              {savedImage.value>0 && savedImage.value<g.fileCount ? <GlassActionButton title={"继续阅读 · 第 "+(savedImage.value+1)+" 张"} systemImage="bookmark.fill" action={async()=>{
                try{const idx=await locatePicture(savedImage.value,{active:()=>isActive.current,progress:()=>{}},()=>images.value,async()=>{
                  const page=currentPage.current+1;
                  if(detailPagesInFlight.current.has(page)){while(isActive.current && detailPagesInFlight.current.has(page))await new Promise<void>(resolve=>setTimeout(()=>resolve(),100));}
                  else await loadGallery(page);
                },()=>moreError.value);
                if(idx>=0 && isActive.current)void openReader(images.value[idx]);}catch(e:any){showCopyNotice(e.message||"恢复阅读失败")}
              }}/> : null}
              <PageJump gid={gid} token={token} current={()=>savedImage.value||0} images={images.value} batch={g.images.length||20} limit={g.fileCount} onJump={async (target, task) => {
                const idx = await locatePicture(target, task, () => images.value, async () => {
                  const page = currentPage.current + 1;
                  if (detailPagesInFlight.current.has(page)) {
                    while (task.active() && detailPagesInFlight.current.has(page))
                      await new Promise<void>(resolve => setTimeout(() => resolve(), 100));
                  } else await loadGallery(page);
                }, () => moreError.value);
                if (idx >= 0 && task.active() && isActive.current) void openReader(images.value[idx]);
              }} />
            </Section>
            <GalleryImagesSection
              gid={gid}
              images={images}
              fileCount={g.fileCount}
              pageCount={g.pageCount}
              moreError={moreError}
              currentPage={currentPage}
              downloadLock={singleDownloadLock}
              onOpen={openReader}
              onLoadPage={loadGallery}
              onNotice={showCopyNotice}
            />
          </>
        ) : null}
      </List>
      {copyNotice.value ? (
        <ZStack
          frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "bottom" }}
          padding={{ bottom: 24 }}
          allowsHitTesting={false}
        >
          <HStack
            spacing={7}
            padding={{ horizontal: 14, vertical: 9 }}
            background={{ style: controlFill("rgba(255,255,255,0.94)", "rgba(44,44,46,0.94)"), shape: "capsule" }}
            shadow={{ color: glassShadowColor("elevated"), radius: 10, y: 4 }}
          >
            <Image systemName="checkmark.circle.fill" font="subheadline" foregroundStyle="#7C6CF0" />
            <Text
              font="subheadline"
              fontWeight="semibold"
              foregroundStyle={controlFill("#211A2F", "#FFFFFF")}
            >
              {copyNotice.value}
            </Text>
          </HStack>
        </ZStack>
      ) : null}
    </ZStack>
  );
}

type DetailTagItem = {
  id: string;
  namespace: string;
  name: string;
  query: string;
  favoriteKey: string;
};

function DetailTagChipVisual({ item, favorited }: { item: DetailTagItem; favorited: boolean }) {
  return (
    <HStack
      spacing={5}
      padding={{ horizontal: 10, vertical: 6 }}
      fixedSize={{ horizontal: true, vertical: true }}
      background={{
        style: elevatedControlFill(),
        shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.control, style: "continuous" },
      }}
    >
      <Image systemName="magnifyingglass" font="caption2" foregroundStyle={secondaryLabelColor()} />
      <Text font="caption" fontWeight="medium" foregroundStyle={labelColor()} lineLimit={1}>
        {tagLabel(item.namespace, item.name)}
      </Text>
      {favorited ? <Image systemName="heart.fill" font="caption2" foregroundStyle="#ff2d55" /> : null}
    </HStack>
  );
}

function DetailTagChip({
  item,
  favorited,
  onSearch,
  onSaveBoth,
  onToggleFavorite,
  onCopy,
}: {
  item: DetailTagItem;
  favorited: boolean;
  onSearch: (item: DetailTagItem) => void;
  onSaveBoth: (item: DetailTagItem)=>void;
  onToggleFavorite: (item: DetailTagItem, favorited: boolean) => void;
  onCopy: (item: DetailTagItem) => void;
}) {
  const shape = { type: "rect" as const, cornerRadius: GLASS_TOKENS.radius.control, style: "continuous" as const };
  return (
    <Menu
      key={item.id}
      label={<DetailTagChipVisual item={item} favorited={favorited} />}
      primaryAction={() => onSearch(item)}
      buttonStyle="plain"
      menuStyle="button"
      menuIndicator="hidden"
      fixedSize={{ horizontal: true, vertical: true }}
      contentShape={{ kind: "interaction", shape }}
    >
      <Button key={`${item.id}:search`} title="搜索此标签" systemImage="magnifyingglass" action={() => onSearch(item)} />
      <Button title="收藏 · 本地和账号" systemImage="heart.fill" action={()=>onSaveBoth(item)}/>
      <Button title="账号关注 · 管理此标签" systemImage="heart.fill" action={()=>void launchShelf("tags",{tags:[{namespace:item.namespace,name:item.name}]})}/>
      <Button
        key={`${item.id}:favorite`}
        title={favorited ? "取消本地收藏" : "本地收藏标签"}
        systemImage={favorited ? "heart.slash" : "heart"}
        action={() => onToggleFavorite(item, favorited)}
      />
      <Button key={`${item.id}:copy`} title="复制标签" systemImage="doc.on.doc" action={() => onCopy(item)} />
    </Menu>
  );
}

function DetailTagFlow({
  namespace,
  names,
  site,
  favoriteKeys,
  onSearch,
  onSaveBoth,
  onToggleFavorite,
  onCopy,
}: {
  namespace: string;
  names: string[];
  site: "eh" | "ex";
  favoriteKeys: Set<string>;
  onSearch: (item: DetailTagItem) => void;
  onSaveBoth: (item: DetailTagItem)=>void;
  onToggleFavorite: (item: DetailTagItem, favorited: boolean) => void;
  onCopy: (item: DetailTagItem) => void;
}) {
  const items = useObservable<DetailTagItem[]>(() => {
    const seen = new Set<string>();
    const result: DetailTagItem[] = [];
    names.forEach((rawName, index) => {
      const name = rawName.trim().replace(/\s+/g, " ");
      if (!name) return;
      const favoriteKey = localTagFavoriteKey(site, namespace, name);
      if (seen.has(favoriteKey)) return;
      seen.add(favoriteKey);
      result.push({
        id: `${favoriteKey}:${index}`,
        namespace,
        name,
        query: formatTagSearchQuery(namespace, name),
        favoriteKey,
      });
    });
    return result;
  });

  return (
    <FlowLayout horizontalSpacing={7} verticalSpacing={7}>
      <ForEach
        data={items}
        builder={(item) => (
          <DetailTagChip
            key={item.id}
            item={item}
            favorited={favoriteKeys.has(item.favoriteKey)}
            onSearch={onSearch}
            onSaveBoth={onSaveBoth} onToggleFavorite={onToggleFavorite}
            onCopy={onCopy}
          />
        )}
      />
    </FlowLayout>
  );
}

function formatTagSearchQuery(namespace: string, name: string): string {
  const normalizedName = name.trim();
  if (!normalizedName) return `${namespace}:`;
  const escapedName = normalizedName.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  return /\s/.test(escapedName)
    ? `${namespace}:"${escapedName}"`
    : `${namespace}:${escapedName}`;
}

function groupTagsByNamespace(
  tags: { namespace: string; name: string }[],
): [string, string[]][] {
  const map = new Map<string, string[]>();
  for (const tag of tags) {
    const list = map.get(tag.namespace) || [];
    list.push(tag.name);
    map.set(tag.namespace, list);
  }
  return Array.from(map.entries());
}



const IMAGE_CACHE_DIR = FileManager.documentsDirectory + "/ehviewer_cache";

function ensureImageCacheDir(): void {
  try {
    if (!FileManager.existsSync(IMAGE_CACHE_DIR)) {
      FileManager.createDirectorySync(IMAGE_CACHE_DIR, true);
    }
  } catch {}
}

function imageCacheKey(url: string): string {
  let h = 5381;
  for (let i = 0; i < url.length; i++) {
    h = ((h << 5) + h + url.charCodeAt(i)) | 0;
  }
  return (h >>> 0).toString(36);
}

function imageCachePath(url: string): string {
  return IMAGE_CACHE_DIR + "/" + imageCacheKey(url) + ".img";
}

const cachedImagePathMemory = new Map<string, string | null>();
const thumbnailCacheQueue: string[] = [];
const thumbnailCacheQueued = new Set<string>();
const thumbnailCacheListeners = new Map<string, Set<(path: string | null) => void>>();
const thumbnailNotifyAttached = new Set<string>();
const THUMBNAIL_CACHE_CONCURRENCY = 5;
const THUMBNAIL_CACHE_QUEUE_LIMIT = 18;
const ORIGINAL_IMAGE_CACHE_CONCURRENCY = 8;
const IMAGE_CACHE_MAX_BYTES = 512 * 1024 * 1024;
const IMAGE_CACHE_TARGET_BYTES = 384 * 1024 * 1024;
const IMAGE_CACHE_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;
let activeThumbnailCaches = 0;
let activeOriginalImageCaches = 0;
let imageCacheMaintenanceScheduled = false;
let lastImageCacheMaintenance = 0;
let imageCacheGeneration = 0;

function notifyThumbnailCached(url: string, path: string | null): void {
  const listeners = thumbnailCacheListeners.get(url);
  if (!listeners) return;
  for (const listener of listeners) {
    try { listener(path); } catch {}
  }
}

function drainThumbnailCacheQueue(): void {
  while (activeThumbnailCaches < THUMBNAIL_CACHE_CONCURRENCY && thumbnailCacheQueue.length > 0) {
    const url = thumbnailCacheQueue.shift();
    if (!url) break;
    thumbnailCacheQueued.delete(url);
    activeThumbnailCaches++;
    cacheThumbnailImage(url).then((path) => notifyThumbnailCached(url, path)).finally(() => {
      activeThumbnailCaches--;
      drainThumbnailCacheQueue();
    });
  }
}

function requestThumbnailCache(url: string, priority: boolean = false): void {
  if (!url || getCachedImagePath(url)) return;
  const inFlight = cacheImageInFlight.get(url);
  if (inFlight) {
    if (!thumbnailNotifyAttached.has(url)) {
      thumbnailNotifyAttached.add(url);
      inFlight.then((path) => notifyThumbnailCached(url, path)).finally(() => thumbnailNotifyAttached.delete(url));
    }
    return;
  }
  if (thumbnailCacheQueued.has(url)) return;
  if (!priority && thumbnailCacheQueue.length >= THUMBNAIL_CACHE_QUEUE_LIMIT) return;
  thumbnailCacheQueued.add(url);
  if (priority) thumbnailCacheQueue.unshift(url);
  else thumbnailCacheQueue.push(url);
  drainThumbnailCacheQueue();
}

function getCachedImagePath(url: string): string | null {
  if (cachedImagePathMemory.has(url)) return cachedImagePathMemory.get(url) ?? null;
  try {
    const p = imageCachePath(url);
    const result = FileManager.existsSync(p) ? p : null;
    cachedImagePathMemory.set(url, result);
    return result;
  } catch {
    cachedImagePathMemory.set(url, null);
    return null;
  }
}

 
const cacheImageInFlight = new Map<string, Promise<string | null>>();
const originalImageCacheQueue: Array<{ url: string; priority: boolean; page: number; resolve: (path: string | null) => void }> = [];
const originalImageCacheQueued = new Set<string>();

function drainOriginalImageCacheQueue(): void {
  while (activeOriginalImageCaches < ORIGINAL_IMAGE_CACHE_CONCURRENCY && originalImageCacheQueue.length > 0) {
    // Keep two slots available for pages coming into view.
    originalImageCacheQueue.sort((a,b) => Number(b.priority) - Number(a.priority) || a.page - b.page);
    if (!originalImageCacheQueue[0].priority && activeOriginalImageCaches >= ORIGINAL_IMAGE_CACHE_CONCURRENCY - 2) break;
    const task = originalImageCacheQueue.shift();
    if (!task) break;
    originalImageCacheQueued.delete(task.url);
    activeOriginalImageCaches++;
    performCacheImage(task.url).then(task.resolve).finally(() => {
      activeOriginalImageCaches--;
      drainOriginalImageCacheQueue();
    });
  }
}

async function performCacheImage(url: string): Promise<string | null> {
  const generation = imageCacheGeneration;
  try {
    ensureImageCacheDir();
    const path = imageCachePath(url);
    if (FileManager.existsSync(path)) {
      if (generation !== imageCacheGeneration) return null;
      cachedImagePathMemory.set(url, path);
      return path;
    }
    const bytes = await api.downloadImage(url);
    if (!bytes || bytes.length === 0 || generation !== imageCacheGeneration) return null;
    const tempPath = `${FileManager.temporaryDirectory}/sehviewer_image_cache_write_${generation}_${Date.now()}_${Math.random().toString(36).slice(2)}.tmp`;
    try {
      await FileManager.writeAsBytes(tempPath, bytes);
      if (generation !== imageCacheGeneration) return null;
      if (FileManager.existsSync(path)) FileManager.removeSync(path);
      FileManager.renameSync(tempPath, path);
      cachedImagePathMemory.set(url, path);
      scheduleImageCacheMaintenance();
      return path;
    } finally {
      try { if (FileManager.existsSync(tempPath)) FileManager.removeSync(tempPath); } catch {}
    }
  } catch { return null; }
}

function cacheThumbnailImage(url: string): Promise<string | null> {
  const existing = cacheImageInFlight.get(url);
  if (existing) return existing;
  const promise = performCacheImage(url);
  cacheImageInFlight.set(url, promise);
  promise.finally(() => {
    if (cacheImageInFlight.get(url) === promise) cacheImageInFlight.delete(url);
  }).catch(() => {});
  return promise;
}

function cacheImage(url: string, priority = false, page = 0): Promise<string | null> {
  const existing = cacheImageInFlight.get(url);
  if (existing) {
    if (priority && originalImageCacheQueued.has(url)) {
      const pos = originalImageCacheQueue.findIndex(task => task.url === url);
      if (pos >= 0) {
        originalImageCacheQueue[pos].priority = true;
        originalImageCacheQueue[pos].page = page;
        drainOriginalImageCacheQueue();
      }
    }
    return existing;
  }
  if (!url) return Promise.resolve(null);
  const promise = new Promise<string | null>((resolve) => {
    const task = { url, resolve, priority, page };
    originalImageCacheQueue.push(task);
    originalImageCacheQueued.add(url);
    drainOriginalImageCacheQueue();
  });
  cacheImageInFlight.set(url, promise);
  promise.finally(() => {
    if (cacheImageInFlight.get(url) === promise) cacheImageInFlight.delete(url);
  }).catch(() => {});
  return promise;
}

const imageCacheSubscribers = new Set<() => void>();
function notifyImageCacheInvalidated(): void {
  for (const fn of imageCacheSubscribers) {
    try { fn(); } catch {}
  }
}

function scheduleImageCacheMaintenance(): void {
  const now = Date.now();
  if (imageCacheMaintenanceScheduled || now - lastImageCacheMaintenance < 10 * 60 * 1000) return;
  imageCacheMaintenanceScheduled = true;
  setTimeout(() => {
    imageCacheMaintenanceScheduled = false;
    lastImageCacheMaintenance = Date.now();
    pruneImageCache();
  }, 30000);
}

function pruneImageCache(): CacheClearResult {
  const entries: { path: string; size: number; modified: number }[] = [];
  let removed = 0;
  let freed = 0;
  try {
    if (!FileManager.existsSync(IMAGE_CACHE_DIR)) return { removed: 0, freed: 0 };
    for (const item of FileManager.readDirectorySync(IMAGE_CACHE_DIR, true)) {
      const path = resolvedDirectoryItem(IMAGE_CACHE_DIR, item);
      try {
        const stat = FileManager.statSync(path);
        if (stat.type === "file") entries.push({ path, size: stat.size, modified: stat.modificationDate });
      } catch {}
    }
    const cutoff = Date.now() - IMAGE_CACHE_MAX_AGE_MS;
    const keep: typeof entries = [];
    for (const entry of entries) {
      if (entry.modified > 0 && entry.modified < cutoff) {
        try { FileManager.removeSync(entry.path); removed++; freed += entry.size; } catch {}
      } else keep.push(entry);
    }
    let total = keep.reduce((sum, entry) => sum + entry.size, 0);
    if (total > IMAGE_CACHE_MAX_BYTES) {
      keep.sort((a, b) => a.modified - b.modified);
      for (const entry of keep) {
        if (total <= IMAGE_CACHE_TARGET_BYTES) break;
        try { FileManager.removeSync(entry.path); total -= entry.size; removed++; freed += entry.size; } catch {}
      }
    }
    if (removed > 0) { cachedImagePathMemory.clear(); notifyImageCacheInvalidated(); }
  } catch {}
  return { removed, freed };
}

function getImageCacheSize(): number {
  try {
    if (!FileManager.existsSync(IMAGE_CACHE_DIR)) return 0;
    const files = FileManager.readDirectorySync(IMAGE_CACHE_DIR, true);
    let total = 0;
    for (const f of files) {
      try {
        const full = f.startsWith(IMAGE_CACHE_DIR) ? f : IMAGE_CACHE_DIR + "/" + f;
        total += FileManager.statSync(full).size;
      } catch {}
    }
    return total;
  } catch {
    return 0;
  }
}

 
function clearImageCache(): { removed: number; freed: number; runtimeRemoved: number } {
  let removed = 0;
  let freed = 0;
  imageCacheGeneration++;
  const runtimeRemoved = clearImageMemoryCache(false, false);
  try {
    if (!FileManager.existsSync(IMAGE_CACHE_DIR)) {
      ensureImageCacheDir();
      notifyImageCacheInvalidated();
      return { removed, freed, runtimeRemoved };
    }
    const files = FileManager.readDirectorySync(IMAGE_CACHE_DIR, true);
    for (const f of files) {
      try {
        const full = f.startsWith(IMAGE_CACHE_DIR) ? f : IMAGE_CACHE_DIR + "/" + f;
        if (!FileManager.existsSync(full)) continue;
        try {
          freed += FileManager.statSync(full).size;
        } catch {}
        FileManager.removeSync(full);
        removed++;
      } catch {
        
      }
    }
    
    try {
      FileManager.removeSync(IMAGE_CACHE_DIR);
    } catch {}
    ensureImageCacheDir();
    notifyImageCacheInvalidated();
  } catch {}
  return { removed, freed, runtimeRemoved };
}

const SEARCH_HISTORY_FILE = FileManager.documentsDirectory + "/ehviewer_search_history.json";
const SEARCH_HISTORY_LIMIT = 20;

function loadSearchHistory(): string[] {
  try {
    if (!FileManager.existsSync(SEARCH_HISTORY_FILE)) return [];
    const raw = FileManager.readAsStringSync(SEARCH_HISTORY_FILE);
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr.filter((x: any) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

function saveSearchHistory(list: string[]): void {
  try {
    FileManager.writeAsStringSync(SEARCH_HISTORY_FILE, JSON.stringify(list.slice(0, SEARCH_HISTORY_LIMIT)));
  } catch {}
}

 
function addSearchHistory(q: string): string[] {
  const kw = q.trim();
  const list = loadSearchHistory().filter((x) => x !== kw);
  if (kw) list.unshift(kw);
  const trimmed = list.slice(0, SEARCH_HISTORY_LIMIT);
  saveSearchHistory(trimmed);
  return trimmed;
}

 
function removeSearchHistory(q: string): string[] {
  recentSearchPages.clear();
  const list = loadSearchHistory().filter((x) => x !== q);
  saveSearchHistory(list);
  return list;
}

 
function clearSearchHistory(): string[] {
  recentSearchPages.clear();
  saveSearchHistory([]);
  return [];
}



const DOWNLOAD_DIR = FileManager.documentsDirectory + "/ehviewer_downloads";

function ensureDownloadDir(): void {
  try {
    if (!FileManager.existsSync(DOWNLOAD_DIR)) {
      FileManager.createDirectorySync(DOWNLOAD_DIR, true);
    }
  } catch {}
}

type CacheClearResult = { removed: number; freed: number };

function resolvedDirectoryItem(root: string, item: string): string {
  return item.startsWith(root) ? item : `${root}/${item}`;
}

function getDirectoryStats(root: string): CacheClearResult {
  let removed = 0;
  let freed = 0;
  try {
    if (!FileManager.existsSync(root)) return { removed, freed };
    for (const item of FileManager.readDirectorySync(root, true)) {
      const path = resolvedDirectoryItem(root, item);
      try {
        if (!FileManager.isFileSync(path)) continue;
        removed++;
        freed += FileManager.statSync(path).size;
      } catch {}
    }
  } catch {}
  return { removed, freed };
}

function getDirectorySize(root: string): number {
  return getDirectoryStats(root).freed;
}

function clearDirectoryContents(root: string, recreate = true): CacheClearResult {
  const before = getDirectoryStats(root);
  try {
    if (FileManager.existsSync(root)) FileManager.removeSync(root);
  } catch {}
  try {
    if (recreate && !FileManager.existsSync(root)) FileManager.createDirectorySync(root, true);
  } catch {}
  const after = getDirectoryStats(root);
  return {
    removed: Math.max(0, before.removed - after.removed),
    freed: Math.max(0, before.freed - after.freed),
  };
}

function getDownloadCacheSize(): number {
  return getDirectorySize(DOWNLOAD_DIR);
}

function clearDownloadCache(): CacheClearResult {
  return clearDirectoryContents(DOWNLOAD_DIR, true);
}

function temporaryItemStats(path: string): CacheClearResult {
  try {
    if (FileManager.isFileSync(path)) {
      return { removed: 1, freed: FileManager.statSync(path).size };
    }
    if (FileManager.isDirectorySync(path)) return getDirectoryStats(path);
  } catch {}
  return { removed: 0, freed: 0 };
}

function getTemporaryCacheSize(): number {
  let total = 0;
  try {
    for (const item of FileManager.readDirectorySync(FileManager.temporaryDirectory)) {
      const path = resolvedDirectoryItem(FileManager.temporaryDirectory, item);
      const name = path.split("/").pop() || "";
      if (name.startsWith("sehviewer_") || name.startsWith("ehviewer_cache_write_")) total += temporaryItemStats(path).freed;
    }
  } catch {}
  return total;
}

function clearTemporaryCache(): CacheClearResult {
  let removed = 0;
  let freed = 0;
  try {
    const items = FileManager.readDirectorySync(FileManager.temporaryDirectory);
    for (const item of items) {
      const path = resolvedDirectoryItem(FileManager.temporaryDirectory, item);
      const name = path.split("/").pop() || "";
      if (!name.startsWith("sehviewer_") && !name.startsWith("ehviewer_cache_write_")) continue;
      const before = temporaryItemStats(path);
      try { FileManager.removeSync(path); } catch {}
      const after = FileManager.existsSync(path) ? temporaryItemStats(path) : { removed: 0, freed: 0 };
      removed += Math.max(0, before.removed - after.removed);
      freed += Math.max(0, before.freed - after.freed);
    }
  } catch {}
  return { removed, freed };
}

 
function imageExtFromUrl(url: string): string {
  const m = url.match(/\.(jpg|jpeg|png|gif|webp|avif)(\?|$)/i);
  return m ? m[1].toLowerCase() : "jpg";
}

 
type ZipCancelToken = { cancelled: boolean };

function throwIfZipCancelled(cancelToken: ZipCancelToken): void {
  if (cancelToken.cancelled) throw new ZipCancelledError();
}

class ZipCancelledError extends Error {
  constructor(message = "下载已取消") {
    super(message);
    this.name = "ZipCancelledError";
  }
}

 
async function downloadGalleryZip(
  gid: number,
  token: string,
  fileCount: number,
  knownImages: EHImageItem[],
  cancelToken: ZipCancelToken,
  onProgress?: (done: number, total: number) => void,
): Promise<string> {
  ensureDownloadDir();
  throwIfZipCancelled(cancelToken);

  
  const all: EHImageItem[] = [...knownImages];
  const existingPages = new Set(all.map((item) => item.page));
  let page = all.length > 0 ? Math.floor(Math.max(...all.map((item) => item.page)) / PER_PAGE) + 1 : 0;
  let guard = 0;
  while (all.length < fileCount && guard < 100) {
    throwIfZipCancelled(cancelToken);
    guard++;
    const detail = await api.getGalleryInfo(gid, token, page);
    throwIfZipCancelled(cancelToken);
    const added: EHImageItem[] = [];
    for (const item of detail.images) {
      if (existingPages.has(item.page)) continue;
      existingPages.add(item.page);
      added.push(item);
    }
    if (added.length === 0) break;
    all.push(...added);
    page++;
  }
  if (all.length === 0) throw new Error("没有可下载的图片");

  
  const tmpDir = `${DOWNLOAD_DIR}/${gid}`;
  let failed = 0;
  try {
    if (FileManager.existsSync(tmpDir)) FileManager.removeSync(tmpDir);
    FileManager.createDirectorySync(tmpDir, true);

    const ZIP_DOWNLOAD_CONCURRENCY = 2;
    let nextIndex = 0;
    let completed = 0;
    const worker = async () => {
      while (true) {
        throwIfZipCancelled(cancelToken);
        const i = nextIndex++;
        if (i >= all.length) return;
        const img = all[i];
        try {
          const url = await getPageImageUrl(gid, img.imgkey, img.page);
          if (!url) throw new Error("图片地址获取失败");
          throwIfZipCancelled(cancelToken);
          const ext = imageExtFromUrl(url);
          const name = `${String(img.page + 1).padStart(3, "0")}.${ext}`;
          const outputPath = `${tmpDir}/${name}`;
          const cached = getCachedImagePath(url);
          if (cached && FileManager.existsSync(cached)) {
            await FileManager.copyFile(cached, outputPath);
          } else {
            const bytes = await api.downloadImage(url);
            throwIfZipCancelled(cancelToken);
            if (!bytes || bytes.length === 0) throw new Error("下载内容为空");
            await FileManager.writeAsBytes(outputPath, bytes);
          }
          throwIfZipCancelled(cancelToken);
        } catch (e) {
          if (e instanceof ZipCancelledError) throw e;
          failed++;
        } finally {
          completed++;
          onProgress?.(completed, all.length);
        }
      }
    };
    const tasks = Array.from({ length: Math.min(ZIP_DOWNLOAD_CONCURRENCY, all.length) }, () => worker());
    await Promise.all(tasks.map((task) => task.catch((error) => {
      if (!(error instanceof ZipCancelledError)) throw error;
    })));
    throwIfZipCancelled(cancelToken);

    throwIfZipCancelled(cancelToken);
    const zipPath = `${DOWNLOAD_DIR}/${gid}.zip`;
    if (FileManager.existsSync(zipPath)) FileManager.removeSync(zipPath);
    await FileManager.zip(tmpDir, zipPath, false);
    if (cancelToken.cancelled) {
      try {
        if (FileManager.existsSync(zipPath)) FileManager.removeSync(zipPath);
      } catch {}
      throw new ZipCancelledError();
    }

    if (failed > 0) {
      
      console.log(`[download] ${failed} 页下载失败`);
    }
    return zipPath;
  } finally {
    
    try {
      if (FileManager.existsSync(tmpDir)) FileManager.removeSync(tmpDir);
    } catch {}
  }
}

 
async function saveSingleImageToPhotos(gid: number, img: EHImageItem, knownPath = ""): Promise<boolean> {
  if (knownPath.startsWith("/") && FileManager.existsSync(knownPath)) {
    const ext = imageExtFromUrl(knownPath);
    return !!(await Photos.savePhoto(knownPath, { fileName: `${gid}_p${img.page + 1}.${ext}` }));
  }
  const cacheKey = `${gid}-${img.page}`;
  let imageUrl = knownPath && !knownPath.startsWith("/") ? knownPath : pageImageUrlCache.get(cacheKey) || "";
  if (!imageUrl) {
    const url = await getPageImageUrl(gid, img.imgkey, img.page);
        if (!url) throw new Error("图片地址获取失败");
    imageUrl = url;
  }
  if (!imageUrl) throw new Error("无图片地址");
  const cached = getCachedImagePath(imageUrl);
  if (cached) {
    const ext = imageExtFromUrl(imageUrl);
    return !!(await Photos.savePhoto(cached, { fileName: `${gid}_p${img.page + 1}.${ext}` }));
  }
  const bytes = await api.downloadImage(imageUrl);
  if (!bytes || bytes.length === 0) throw new Error("下载内容为空");
  const ext = imageExtFromUrl(imageUrl);
  const tmpPath = `${FileManager.temporaryDirectory}/sehviewer_${gid}_${img.page + 1}_${Date.now()}.${ext}`;
  try {
    await FileManager.writeAsBytes(tmpPath, bytes);
    return !!(await Photos.savePhoto(tmpPath, { fileName: `${gid}_p${img.page + 1}.${ext}` }));
  } finally {
    try {
      if (FileManager.existsSync(tmpPath)) FileManager.removeSync(tmpPath);
    } catch {}
  }
}

const spriteImageCache = new Map<string, Promise<UIImage | null>>();
const spriteCropCache = new Map<string, Promise<UIImage | null>>();
const SPRITE_IMAGE_CACHE_LIMIT = 6;
const SPRITE_CROP_CACHE_LIMIT = 100;
const SPRITE_CROP_CONCURRENCY = 2;
let activeSpriteCrops = 0;
type SpriteCropQueuedTask = { start: () => void; cancel: () => void };
const spriteCropQueue: SpriteCropQueuedTask[] = [];
const spriteCropDemand = new Map<string, number>();

function clearImageMemoryCache(advanceGeneration = true, notify = true): number {
  const removed =
    cachedImagePathMemory.size +
    thumbnailCacheQueue.length +
    thumbnailCacheQueued.size +
    originalImageCacheQueue.length +
    cacheImageInFlight.size +
    spriteImageCache.size +
    spriteCropCache.size +
    spriteCropQueue.length +
    spriteCropDemand.size +
    pageImageUrlCache.size +
    pageImageInfoInFlight.size;
  if (advanceGeneration) imageCacheGeneration++;
  cachedImagePathMemory.clear();
  thumbnailCacheQueue.splice(0, thumbnailCacheQueue.length);
  thumbnailCacheQueued.clear();
  const queuedImages = originalImageCacheQueue.splice(0, originalImageCacheQueue.length);
  for (const task of queuedImages) task.resolve(null);
  originalImageCacheQueued.clear();
  cacheImageInFlight.clear();
  spriteImageCache.clear();
  spriteCropCache.clear();
  const queuedSpriteCrops = spriteCropQueue.splice(0, spriteCropQueue.length);
  for (const queued of queuedSpriteCrops) queued.cancel();
  spriteCropDemand.clear();
  pageImageUrlCache.clear();
  pageImageInfoInFlight.clear();
  if (notify) notifyImageCacheInvalidated();
  return removed;
}

function trimOldestCacheEntries<K, V>(cache: Map<K, V>, limit: number): void {
  while (cache.size > limit) {
    const oldest = cache.keys().next().value as K | undefined;
    if (oldest === undefined) break;
    cache.delete(oldest);
  }
}

function runSpriteCropTask(task: () => Promise<UIImage | null>): Promise<UIImage | null> {
  return new Promise<UIImage | null>((resolve, reject) => {
    let settled = false;
    const start = () => {
      if (settled) return;
      activeSpriteCrops++;
      task().then(resolve, reject).finally(() => {
        settled = true;
        activeSpriteCrops--;
        const next = spriteCropQueue.pop();
        if (next) next.start();
      });
    };
    const queued: SpriteCropQueuedTask = {
      start,
      cancel: () => {
        if (settled) return;
        settled = true;
        resolve(null);
      },
    };
    if (activeSpriteCrops < SPRITE_CROP_CONCURRENCY) start();
    else spriteCropQueue.push(queued);
  });
}

function getSpriteImage(url: string): Promise<UIImage | null> {
  const cached = spriteImageCache.get(url);
  if (cached) {
    spriteImageCache.delete(url);
    spriteImageCache.set(url, cached);
    return cached;
  }
  const task = UIImage.fromURL(url).then((img) => {
    if (!img) spriteImageCache.delete(url);
    return img;
  }).catch(() => {
    spriteImageCache.delete(url);
    return null;
  });
  spriteImageCache.set(url, task);
  trimOldestCacheEntries(spriteImageCache, SPRITE_IMAGE_CACHE_LIMIT);
  return task;
}


function spriteCropKey(
  spriteUrl: string,
  spriteX: number,
  cellWidth: number,
  cellHeight: number,
  displayWidth: number,
  displayHeight: number,
): string {
  return `${spriteUrl}|${spriteX}|${cellWidth}|${cellHeight}|${displayWidth}|${displayHeight}`;
}

function retainSpriteCrop(key: string): void {
  spriteCropDemand.set(key, (spriteCropDemand.get(key) || 0) + 1);
}

function releaseSpriteCrop(key: string): void {
  const count = spriteCropDemand.get(key) || 0;
  if (count <= 1) spriteCropDemand.delete(key);
  else spriteCropDemand.set(key, count - 1);
}

function getSpriteCrop(
  spriteUrl: string,
  spriteX: number,
  cellWidth: number,
  cellHeight: number,
  displayWidth: number,
  displayHeight: number,
): Promise<UIImage | null> {
  const key = spriteCropKey(spriteUrl, spriteX, cellWidth, cellHeight, displayWidth, displayHeight);
  const existing = spriteCropCache.get(key);
  if (existing) {
    spriteCropCache.delete(key);
    spriteCropCache.set(key, existing);
    return existing;
  }
  const task = runSpriteCropTask(async () => {
    if (!spriteCropDemand.has(key)) return null;
    const img = await getSpriteImage(spriteUrl);
    if (!img || !spriteCropDemand.has(key)) return null;
    return img.renderedIn(
      { width: displayWidth, height: displayHeight },
      { position: { x: Math.abs(spriteX), y: 0 }, size: { width: cellWidth, height: cellHeight } },
    );
  }).then((crop) => {
    if (!crop) spriteCropCache.delete(key);
    return crop;
  }).catch(() => {
    spriteCropCache.delete(key);
    return null;
  });
  spriteCropCache.set(key, task);
  trimOldestCacheEntries(spriteCropCache, SPRITE_CROP_CACHE_LIMIT);
  return task;
}

function SpriteThumb({
  spriteUrl,
  spriteX,
  cellWidth = 200,
  cellHeight = 300,
  displayWidth = 100,
  displayHeight = 150,
}: {
  spriteUrl: string;
  spriteX: number;
  cellWidth?: number;
  cellHeight?: number;
  displayWidth?: number;
  displayHeight?: number;
}) {
  const thumb = useObservable<UIImage | null>(null);
  const failed = useObservable(false);
  const alive = useRef(true);
  const loadStarted = useRef(false);
  const demandHeld = useRef(false);
  const demandKey = spriteCropKey(spriteUrl, spriteX, cellWidth, cellHeight, displayWidth, displayHeight);

  useEffect(() => {
    alive.current = true;
    loadStarted.current = false;
    thumb.setValue(null);
    failed.setValue(false);
    return () => {
      alive.current = false;
      if (demandHeld.current) {
        releaseSpriteCrop(demandKey);
        demandHeld.current = false;
      }
    };
  }, [spriteUrl, spriteX, cellWidth, cellHeight, displayWidth, displayHeight]);

  const loadWhenVisible = () => {
    if (loadStarted.current || !alive.current) return;
    loadStarted.current = true;
    retainSpriteCrop(demandKey);
    demandHeld.current = true;
    getSpriteCrop(spriteUrl, spriteX, cellWidth, cellHeight, displayWidth, displayHeight)
      .then((cropped) => {
        if (!alive.current) return;
        if (cropped) thumb.setValue(cropped);
        else failed.setValue(true);
      })
      .catch(() => {
        if (alive.current) failed.setValue(true);
      })
      .finally(() => {
        if (demandHeld.current) {
          releaseSpriteCrop(demandKey);
          demandHeld.current = false;
        }
      });
  };

  if (thumb.value) {
    return (
      <ZStack
        frame={{ width: displayWidth, height: displayHeight }}
        onAppear={loadWhenVisible}
        background={{ style: detailThumbnailFill(), shape: { type: "rect", cornerRadius: 10, style: "continuous" } }}
        clipShape={roundedClip(10)}
      >
        <Image
          image={thumb.value}
          resizable
          aspectRatio={{ value: null, contentMode: "fit" }}
          frame={{ width: displayWidth, height: displayHeight }}
        />
      </ZStack>
    );
  }

  
  return (
    <VStack
      frame={{ width: displayWidth, height: displayHeight }}
      background="thinMaterial"
      clipShape={roundedClip(8)}
      alignment="center"
      onAppear={loadWhenVisible}
    >
      <Text font="subheadline" fontWeight="semibold" foregroundStyle={secondaryLabelColor()}>
        {failed.value ? "!" : "…"}
      </Text>
    </VStack>
  );
}

function cookieTextIsValid(text: string): boolean {
  const source = (text || "").trim();
  const value = (name: string) => {
    const match = source.match(new RegExp("(?:^|;\\s*)" + name + "=([^;]*)"));
    return match ? decodeURIComponent(match[1]) : "";
  };
  return !!value("ipb_member_id") && !!value("ipb_pass_hash");
}

function cookieImportCandidates(): string[] {
  const candidates: string[] = [];
  const add = (path: string | undefined) => {
    if (path && candidates.indexOf(path) < 0) candidates.push(path);
  };
  try { add(FileManager.documentsDirectory + "/ehviewer_cookie.txt"); } catch {}
  try { add(FileManager.appGroupDocumentsDirectory + "/ehviewer_cookie.txt"); } catch {}
  try { add(FileManager.iCloudDocumentsDirectory + "/ehviewer_cookie.txt"); } catch {}
  try { add(FileManager.safariBrowserDirectory + "/ehviewer_cookie.txt"); } catch {}
  return candidates;
}

function cookieImportPath(): string { return cookieImportCandidates()[0] || ""; }

function readBrowserCookie(): { text: string; source: string } | null {
  for (const p of cookieImportCandidates()) {
    try {
      if (!FileManager.existsSync(p)) continue;
      const text = FileManager.readAsStringSync(p).trim();
      if (cookieTextIsValid(text)) return { text, source: p };
    } catch (e) {}
  }
  try {
    const storageDir = FileManager.safariBrowserStorageDirectory;
    for (const f of FileManager.readDirectorySync(storageDir, false)) {
      if (!f.endsWith(".json")) continue;
      try {
        const obj = JSON.parse(FileManager.readAsStringSync(storageDir + "/" + f));
        const text = obj && typeof obj.ehviewer_cookie === "string" ? obj.ehviewer_cookie.trim() : "";
        if (cookieTextIsValid(text)) return { text, source: "Safari GM 存储" };
      } catch (e) {}
    }
  } catch (e) {}
  return null;
}

const pageImageUrlCache = new Map<string, string>();

function cachePageUrl(key: string, url: string) {
  if (pageImageUrlCache.size > 800) {
    let i = 0;
    for (const k of pageImageUrlCache.keys()) {
      if (i++ >= 400) break;
      pageImageUrlCache.delete(k);
    }
  }
  pageImageUrlCache.set(key, url);
}

const PER_PAGE = 20;
const pageImageInfoInFlight = new Map<string, Promise<string | null>>();

async function getPageImageUrl(gid: number, imgkey: string, page: number): Promise<string | null> {
  const key = `${gid}-${page}`;
  const cached = pageImageUrlCache.get(key);
  if (cached) return cached;
  const existing = pageImageInfoInFlight.get(key);
  if (existing) return existing;
  const request = api.getPageInfo(gid, imgkey, page).then((info: any) => {
    const url = info.imageUrl ?? null;
    if (url) cachePageUrl(key, url);
    return url;
  }).finally(() => pageImageInfoInFlight.delete(key));
  pageImageInfoInFlight.set(key, request);
  return request;
}

const imageAreaHeight = Math.max(320, Device.screen.height - 250);

function ReaderView({
  gid,
  token,
  images: initialImages,
  startPage,
  fileCount,
  initialNextDetailPage,
}: {
  gid: number;
  token: string;
  images: EHImageItem[];
  startPage: number;
  fileCount: number;
  initialNextDetailPage: number;
}) {
  
  const appearanceTick = useObservable(0);
  useEffect(() => {
    const listener = (v: number) => appearanceTick.setValue(v);
    appearanceSubscribers.add(listener);
    return () => {
      appearanceSubscribers.delete(listener);
    };
  }, []);
  void appearanceTick.value;

  const dismiss = Navigation.useDismiss();
  const safeStartPage = Math.max(0, Math.min(startPage, Math.max(0, initialImages.length - 1)));
  const currentIdx = useObservable(safeStartPage);
  const allImages = useObservable<EHImageItem[]>(initialImages);
  const moreLoading = useObservable(false);
  const moreError = useObservable("");
  const moreInFlight = useRef(false);
  const nextDetailPage = useRef(Math.max(0, initialNextDetailPage));
  const displayPath = useObservable("");
  const pageInfo = useObservable("");
  const loading = useObservable(false);
  const requestSeq = useRef(0);
  const isActive = useRef(true);
  
  const savingCurrent = useObservable(false);
  const saveNotice = useObservable("");
  const saveNoticeTimer = useRef<any>(null);
  const stitchedVisibleIdx = useRef(safeStartPage);
  const visibleJumpPage=useObservable(safeStartPage);
  const scrollLockUntil=useRef(safeStartPage>0?Date.now()+900:0);
  const savePosition=(i:number)=>{const page=allImages.value[i]?.page;if(page!==undefined)writeSavedPage(gid,token,page)};
  const scrollTarget = useObservable({ page: initialImages[safeStartPage]?.page ?? 0, revision: 0 });
  const scrubBarOpen = useObservable(false);
  const scrubActive = useObservable(false);
  const scrubPage = useObservable((initialImages[safeStartPage]?.page ?? 0) + 1);
  const scrubPreview = useObservable<EHImageItem | null>(null);
  const scrubNote = useObservable("");
  const scrubHideTimer = useRef<any>(null);
  const scrubJumpTimer = useRef<any>(null);
  const scrubSeq = useRef(0);
  const scrubBatch = Math.ceil(initialImages.length / Math.max(1, initialNextDetailPage)) || 20;
  

  
  const readerConfig = loadConfig();
  
  const pageDirection = readerConfig.pageDirection === "left_to_right" ? "right_to_left" : readerConfig.pageDirection;
  const readerMode = readerConfig.readerMode;
  const autoCacheWhenReading = readerConfig.autoCacheWhenReading;
  const isAnimated = useObservable(false);
  const checkAnimated = (url: string) => {
    if (pageDirection !== "vertical" && /\.gif(\?|$)/i.test(url)) isAnimated.setValue(true);
  };
  const focus = useRef(safeStartPage);
  const wholeBook = pageDirection === "vertical" && readerMode === "swipe";
  const completed = useRef(new Set<number>());
  const failed = useRef(new Set<number>());
  const nextBatchTimer = useRef<any>(null);
  const progressTimer = useRef<any>(null);
  const progress = useObservable("准备整本图片…");
  const report = () => {
    if (!wholeBook || !isActive.current || progressTimer.current) return;
    progressTimer.current = setTimeout(() => {
      progressTimer.current = null;
      if (!isActive.current) return;
      progress.setValue("已预读 " + completed.current.size + " / " + fileCount +
        (failed.current.size ? " · 重试 " + failed.current.size + " 张" : ""));
    }, 400);
  };
  const waiting = useRef<EHImageItem[]>([]);
  const running = useRef(new Set<number>());
  const warmTimer = useRef<any>(null);
  const pump = () => {
    while (isActive.current && running.current.size < 6 && waiting.current.length) {
      const item = waiting.current.shift()!;
      if (running.current.has(item.page) || (wholeBook && (completed.current.has(item.page) || failed.current.has(item.page)))) continue;
      running.current.add(item.page);
      void (async () => {
        try {
          const url = await getPageImageUrl(gid, item.imgkey, item.page);
          if (!isActive.current) return;
          if (!url) throw new Error("图片地址获取失败");
          if (!wholeBook && !allImages.value.slice(focus.current, focus.current + 11).some(i => i.page === item.page)) return;
          const path = getCachedImagePath(url) || await cacheImage(url, false, item.page);
          if (wholeBook && isActive.current) {
            if (path) completed.current.add(item.page);
            else failed.current.add(item.page);
          }
        } catch {
          if (wholeBook && isActive.current) failed.current.add(item.page);
        } finally {
          report();
          running.current.delete(item.page);
          pump();
        }
      })();
    }
  };
  const warm = (idx: number) => {
    focus.current = idx;
    waiting.current = [];
    if (warmTimer.current) clearTimeout(warmTimer.current);
    warmTimer.current = setTimeout(() => {
      if (!isActive.current) return;
      const pages = allImages.value;
      if (wholeBook) {
        waiting.current = pages.slice(idx).concat(pages.slice(0, idx)).filter(item =>
          !completed.current.has(item.page) && !failed.current.has(item.page) && !running.current.has(item.page));
      } else waiting.current = pages.slice(idx + 1, idx + 11).filter(item => {
        const known = pageImageUrlCache.get(gid + "-" + item.page);
        return !known || !getCachedImagePath(known);
      });
      pump();
    }, 25);
  };
  const ensureMore = async () => {
    if (!isActive.current || moreInFlight.current) return;
    if (allImages.value.length >= fileCount) return;
    moreInFlight.current = true;
    moreLoading.setValue(true);
    moreError.setValue("");
    const requestedPage = nextDetailPage.current;
    try {
      const detail = await api.getGalleryInfo(gid, token, requestedPage);
      if (!isActive.current) return;
      if (detail.images.length === 0) {
        throw new Error("后续图片为空，请点击“加载更多”重试");
      }
      const existing = new Set(allImages.value.map((i) => i.page));
      const added = detail.images.filter((i: EHImageItem) => !existing.has(i.page));
      if (added.length === 0) {
        throw new Error("后续图片未能追加，请点击“加载更多”重试");
      }
      allImages.setValue([...allImages.value, ...added]);
      nextDetailPage.current = requestedPage + 1;
      if (wholeBook || focus.current + 11 >= existing.size) warm(focus.current);
      if (wholeBook && existing.size + added.length < fileCount) {
        if (nextBatchTimer.current) clearTimeout(nextBatchTimer.current);
        nextBatchTimer.current = setTimeout(() => {
          if (isActive.current && !moreError.value) void ensureMore();
        }, 150);
      }
    } catch (e: any) {
      if (isActive.current) moreError.setValue(e?.message || "自动加载后续图片失败，请重试");
    } finally {
      moreInFlight.current = false;
      if (isActive.current) moreLoading.setValue(false);
    }
  };
  const maybeLoadMore = (idx: number) => {
    warm(idx);
    if ((wholeBook || idx + 40 >= allImages.value.length) && !moreError.value && (!wholeBook || nextDetailPage.current === initialNextDetailPage)) void ensureMore();
  };
  useEffect(() => {
    const timer = setTimeout(() => {
      if (!wholeBook && focus.current + 40 >= allImages.value.length && !moreError.value) void ensureMore();
    }, 150);
    return () => clearTimeout(timer);
  }, [allImages.value.length]);

  const visiblePages = useRef(new Set<number>());
  const syncVisible = () => {
    if (!isActive.current || !visiblePages.current.size) return;
    if (Date.now() < scrollLockUntil.current) return;
    const top = Math.min(...visiblePages.current);
    if(top!==stitchedVisibleIdx.current)savePosition(top);
    stitchedVisibleIdx.current = top;
    if(visibleJumpPage.value!==top)visibleJumpPage.setValue(top);
    const pg = (allImages.value[top]?.page ?? top) + 1;
    if (!scrubActive.value && scrubPage.value !== pg) scrubPage.setValue(pg);
    if (focus.current !== top) maybeLoadMore(top);
  };
  const handleStitchedVisible = (idx: number) => {
    visiblePages.current.add(idx);
    syncVisible();
  };
  const handleHidden = (idx: number) => {
    visiblePages.current.delete(idx);
    const url = pageImageUrlCache.get(gid + "-" + allImages.value[idx]?.page);
    const job = originalImageCacheQueue.find(task => task.url === url);
    if (job) job.priority = false;
    syncVisible();
  };
  useEffect(() => {
    isActive.current = true;
    currentIdx.setValue(safeStartPage);
    const timer = setTimeout(() => {
      if (!isActive.current || initialImages.length === 0) return;
      if (!stitched) loadPage(safeStartPage);
      maybeLoadMore(safeStartPage);
    }, 0);
    return () => {
      clearTimeout(timer);
      savePosition(stitched?stitchedVisibleIdx.current:currentIdx.value);
      isActive.current = false;
      moreInFlight.current = false;
      if (warmTimer.current) clearTimeout(warmTimer.current);
      if (nextBatchTimer.current) clearTimeout(nextBatchTimer.current);
      if (progressTimer.current) clearTimeout(progressTimer.current);
      waiting.current = [];
      requestSeq.current += 1;
      if (saveNoticeTimer.current) clearTimeout(saveNoticeTimer.current);
      if (scrubHideTimer.current) clearTimeout(scrubHideTimer.current);
      if (scrubJumpTimer.current) clearTimeout(scrubJumpTimer.current);
    };
  }, []);
  const loadPage = async (idx: number) => {
    if (idx < 0 || idx >= allImages.value.length) return;
    const seq = requestSeq.current + 1;
    requestSeq.current = seq;
    loading.setValue(true);
    const img = allImages.value[idx];
    if (!img) {
      loading.setValue(false);
      return;
    }
    pageInfo.setValue(`第 ${idx + 1} / ${fileCount} 页 · 加载中...`);
    try {
      const url = await getPageImageUrl(gid, img.imgkey, img.page);
      if (!url) throw new Error("图片地址获取失败");
      if (!isActive.current || requestSeq.current !== seq) return; 
      if (!url) {
        pageInfo.setValue(`第 ${idx + 1} 页加载失败`);
        return;
      }
      cachePageUrl(`${gid}-${img.page}`, url);

      const cached = getCachedImagePath(url);
      if (cached) {
        displayPath.setValue(cached);
        pageInfo.setValue(`第 ${idx + 1} / ${fileCount} 页`);
      } else {
        const local = await cacheImage(url, true, idx);
        if (!isActive.current || requestSeq.current !== seq) return;
        displayPath.setValue(local || url);
        pageInfo.setValue(`第 ${idx + 1} / ${fileCount} 页`);
      }

    } catch (e: any) {
      if (!isActive.current || requestSeq.current !== seq) return;
      pageInfo.setValue(`第 ${idx + 1} 页加载失败: ${e.message}`);
    } finally {
      if (isActive.current && requestSeq.current === seq) loading.setValue(false);
    }
  };

  const goTo = (idx: number) => {
    if (idx < 0 || idx >= allImages.value.length) return;
    currentIdx.setValue(idx);
    scrubPage.setValue((allImages.value[idx]?.page ?? idx) + 1);
    savePosition(idx);
    displayPath.setValue("");
    loadPage(idx);
    maybeLoadMore(idx);
  };

  const isLocal = displayPath.value.startsWith("/");

   
  const stitched = readerMode === "swipe" && !isAnimated.value;
  const stitchedAxis = pageDirection === "vertical" ? "vertical" : "horizontal";
  const stitchedMirror = pageDirection === "right_to_left";

  const jumpPicture = async (target: number, task: JumpTask) => {
    const idx = await locatePicture(target, task, () => allImages.value, async () => {
      if (moreInFlight.current) {
        while (task.active() && isActive.current && moreInFlight.current)
          await new Promise<void>(resolve => setTimeout(() => resolve(), 100));
      } else await ensureMore();
    }, () => moreError.value);
    if (idx < 0 || !task.active() || !isActive.current) return;
    if (!stitched || isAnimated.value) { goTo(idx); return; }
    scrollLockUntil.current = Date.now() + 900;
    stitchedVisibleIdx.current = idx;visibleJumpPage.setValue(idx);
    scrubPage.setValue(target + 1);
    savePosition(idx);
    maybeLoadMore(idx);
    currentIdx.setValue(idx);
    scrollTarget.setValue({ page: target, revision: scrollTarget.value.revision + 1 });
  };
  const handleLiveScrub = (raw: number) => {
    const n = Math.max(1, Math.min(fileCount, Math.round(raw)));
    const target = n - 1;
    const id = ++scrubSeq.current;
    scrubActive.setValue(true);
    scrubPage.setValue(n);
    scrubNote.setValue("");
    if (scrubHideTimer.current) clearTimeout(scrubHideTimer.current);
    scrubHideTimer.current = setTimeout(() => { if (isActive.current) scrubActive.setValue(false); }, 1400);
    const localIdx = allImages.value.findIndex((x) => x.page === target);
    if (localIdx >= 0) {
      scrubPreview.setValue(allImages.value[localIdx]);
      if (scrubJumpTimer.current) clearTimeout(scrubJumpTimer.current);
      scrubJumpTimer.current = setTimeout(() => {
        if (!isActive.current || id !== scrubSeq.current) return;
        if (!stitched || isAnimated.value) { goTo(localIdx); return; }
        scrollLockUntil.current = Date.now() + 700;
        stitchedVisibleIdx.current = localIdx; visibleJumpPage.setValue(localIdx); currentIdx.setValue(localIdx);
        savePosition(localIdx); maybeLoadMore(localIdx);
        scrollTarget.setValue({ page: target, revision: scrollTarget.value.revision + 1 });
      }, 90);
    } else {
      scrubPreview.setValue(null);
      scrubNote.setValue("松手后自动定位到第 " + n + " 页…");
      if (scrubHideTimer.current) clearTimeout(scrubHideTimer.current);
      if (scrubJumpTimer.current) clearTimeout(scrubJumpTimer.current);
      scrubJumpTimer.current = setTimeout(async () => {
        if (!isActive.current || id !== scrubSeq.current) return;
        try {
          const previewRes = await api.getGalleryInfo(gid, token, Math.floor(target / scrubBatch));
          if (isActive.current && id === scrubSeq.current) scrubPreview.setValue(previewRes.images.find((x) => x.page === target) || null);
        } catch {}
        if (!isActive.current || id !== scrubSeq.current) return;
        try {
          await jumpPicture(target, { active: () => isActive.current && id === scrubSeq.current, progress: (m) => { if (isActive.current) scrubNote.setValue(m); } });
          if (isActive.current && id === scrubSeq.current) scrubNote.setValue("");
        } catch (e: any) { if (isActive.current) scrubNote.setValue(e?.message || "定位失败"); }
        finally {
          if (isActive.current && id === scrubSeq.current) {
            if (scrubHideTimer.current) clearTimeout(scrubHideTimer.current);
            scrubHideTimer.current = setTimeout(() => { if (isActive.current) scrubActive.setValue(false); }, 1200);
          }
        }
      }, 240);
    }
  };
  const nextPage = () => goTo(currentIdx.value + 1);
  const prevPage = () => goTo(currentIdx.value - 1);

   
  const showSaveNotice = (message: string) => {
    if (saveNoticeTimer.current) clearTimeout(saveNoticeTimer.current);
    saveNotice.setValue(message);
    saveNoticeTimer.current = setTimeout(() => {
      if (isActive.current) saveNotice.setValue("");
    }, 1800);
  };

  const saveCurrentPage = async () => {
    if (savingCurrent.value) return;
    const idx = stitched ? stitchedVisibleIdx.current : currentIdx.value;
    const img = allImages.value[idx];
    if (!img) return;
    savingCurrent.setValue(true);
    try {
      const knownPath = stitched ? pageImageUrlCache.get(`${gid}-${img.page}`) || "" : displayPath.value;
      const ok = await saveSingleImageToPhotos(gid, img, knownPath);
      if (ok) {
        showSaveNotice(`第 ${idx + 1} 页已保存到相册`);
      } else {
        showSaveNotice("保存失败，请检查相册权限");
      }
    } catch (e: any) {
      showSaveNotice(`保存失败：${e?.message || "未知错误"}`);
    } finally {
      savingCurrent.setValue(false);
    }
  };

  
  const handleDragEnded = (d: any) => {
    const dx = d.translation.width;
    const dy = d.translation.height;
    const threshold = 40;
    if (pageDirection === "vertical") {
      if (Math.abs(dy) > Math.abs(dx) && Math.abs(dy) > threshold) {
        if (dy < 0) nextPage();
        else prevPage();
      }
    } else {
      
      if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > threshold) {
        if (dx > 0) nextPage();
        else prevPage();
      }
    }
  };

  return (
    <ZStack
      alignment="bottom"
      frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
     
      navigationTitle={stitched ? `目录 ${allImages.value.length} / ${fileCount} 张` : `${currentIdx.value + 1} / ${fileCount}`}
      navigationBarTitleDisplayMode="inline"
    >
      <PageBackground />
      <VStack spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
        { }
        {stitched ? (
          <ScrollViewReader>
            {(proxy) => (
                <StitchInitialScroll
                  proxy={proxy}
                  shouldScroll={stitchedAxis === "horizontal" || safeStartPage > 0 || scrollTarget.value.revision > 0}
                  targetPage={scrollTarget.value.page}
                  revision={scrollTarget.value.revision}
                  onFailure={() => showSaveNotice("定位失败，请重新跳页")}
                >
                <ScrollView
                  axes={stitchedAxis}
                  frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
                >
            {stitchedAxis === "vertical" ? (
              <LazyVStack spacing={2}>
                {allImages.value.map((img, idx) => (
                  <StitchedPage key={img.page} tag={`stitch-${img.page}`} gid={gid} img={img} idx={idx} onUrl={checkAnimated} onVisible={handleStitchedVisible} onHidden={handleHidden} onNotice={showSaveNotice} />
                ))}
                {allImages.value.length < fileCount ? (
                  <Button
                    buttonStyle="plain"
                    frame={{ minHeight: 44 }}
                    background={{ style: elevatedControlFill(), shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.control, style: "continuous" } }}
      shadow={elevatedControlShadow()}
                    
                    action={ensureMore}
                  >
                    <Text font="subheadline" fontWeight="semibold" foregroundStyle={GLASS_TOKENS.accent} padding={{ horizontal: 14, vertical: 8 }}>
                      {moreLoading.value ? "加载中..." : "加载更多"}
                    </Text>
                  </Button>
                ) : (
                  <Text font="caption" foregroundStyle={tertiaryLabelColor()} frame={{ maxWidth: "infinity" as const }}>
                    目录已完整 · 共 {allImages.value.length} 张
                  </Text>
                )}
              </LazyVStack>
            ) : (
              <LazyHStack
                spacing={10}
                scaleEffect={stitchedMirror ? { x: -1, y: 1 } : undefined}
              >
                { }
                {stitchedMirror ? (
                  <>
                    {allImages.value.length < fileCount ? (
                      <Button
                        buttonStyle="plain"
                        frame={{ width: Device.screen.width - 24, minHeight: imageAreaHeight }}
                        background={{ style: elevatedControlFill(), shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.control, style: "continuous" } }}
      shadow={elevatedControlShadow()}
                        
                        scaleEffect={{ x: -1, y: 1 }}
                        action={ensureMore}
                      >
                        <Text font="subheadline" fontWeight="semibold" foregroundStyle={GLASS_TOKENS.accent} padding={{ horizontal: 14, vertical: 8 }}>
                          {moreLoading.value ? "加载中..." : "加载更多"}
                        </Text>
                      </Button>
                    ) : (
                      <Text font="caption" foregroundStyle={tertiaryLabelColor()} frame={{ width: Device.screen.width - 24, minHeight: imageAreaHeight }} scaleEffect={{ x: -1, y: 1 }}>
                        目录已完整 · 共 {allImages.value.length} 张
                      </Text>
                    )}
                    {allImages.value.slice().reverse().map((img, reverseIdx) => {
                      const idx = allImages.value.length - 1 - reverseIdx;
                      return <StitchedPage key={img.page} tag={`stitch-${img.page}`} gid={gid} img={img} idx={idx} onUrl={checkAnimated} onVisible={handleStitchedVisible} onHidden={handleHidden} onNotice={showSaveNotice} orientation="horizontal" mirrored={stitchedMirror} />;
                    })}
                  </>
                ) : (
                  <>
                    {allImages.value.map((img, idx) => (
                      <StitchedPage key={img.page} tag={`stitch-${img.page}`} gid={gid} img={img} idx={idx} onUrl={checkAnimated} onVisible={handleStitchedVisible} onHidden={handleHidden} onNotice={showSaveNotice} orientation="horizontal" mirrored={false} />
                    ))}
                    {allImages.value.length < fileCount ? (
                      <Button
                        buttonStyle="plain"
                        frame={{ width: Device.screen.width - 24, minHeight: imageAreaHeight }}
                        background={{ style: elevatedControlFill(), shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.control, style: "continuous" } }}
      shadow={elevatedControlShadow()}
                        
                        action={ensureMore}
                      >
                        <Text font="subheadline" fontWeight="semibold" foregroundStyle={GLASS_TOKENS.accent} padding={{ horizontal: 14, vertical: 8 }}>
                          {moreLoading.value ? "加载中..." : "加载更多"}
                        </Text>
                      </Button>
                    ) : (
                      <Text font="caption" foregroundStyle={tertiaryLabelColor()} frame={{ width: Device.screen.width - 24, minHeight: imageAreaHeight }}>
                        目录已完整 · 共 {allImages.value.length} 张
                      </Text>
                    )}
                  </>
                )}
              </LazyHStack>
            )}
                </ScrollView>
              </StitchInitialScroll>
            )}
          </ScrollViewReader>
        ) : (
          <ZStack
            frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
            onDragGesture={{minDistance:15,onEnded:handleDragEnded}}
            onLongPressGesture={{
              minDuration: 500,
              perform: () => {
                saveCurrentPage();
              },
            }}
          >
            { }
            <ZStack frame={{ width: Device.screen.width, height: imageAreaHeight }} clipShape={roundedClip(16)}>
              {displayPath.value ? (
                isLocal ? (
                  <Image
                    filePath={displayPath.value}
                    resizable
                    aspectRatio={{ value: null, contentMode: "fit" }}
                    frame={{ width: Device.screen.width, height: imageAreaHeight }}
                  />
                ) : (
                  <Image
                    imageUrl={displayPath.value}
                    placeholder={
                      <Text font="subheadline" foregroundStyle={secondaryLabelColor()}>加载中...</Text>
                    }
                    resizable
                    aspectRatio={{ value: null, contentMode: "fit" }}
                    frame={{ width: Device.screen.width, height: imageAreaHeight }}
                  />
                )
              ) : (
                <VStack
                  frame={{ width: Device.screen.width, height: imageAreaHeight }}
                  padding={16}
                  alignment="center"
                >
                  <Text font="subheadline" foregroundStyle={secondaryLabelColor()}>加载中...</Text>
                </VStack>
              )}
            </ZStack>
          </ZStack>
        )}

        { }
        <HStack
          spacing={8}
          padding={{ horizontal: 12, vertical: 8 }}
          frame={{ maxWidth: "infinity" as const }}
          background={{ style: controlFill("rgba(255,255,255,0.72)", "rgba(120,120,128,0.30)"), shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.content, style: "continuous" } }}
          shadow={{ color: glassShadowColor("navigation"), radius: 12, y: 5 }}
        >
          <Button
            buttonStyle="plain"
            background={{ style: elevatedControlFill(), shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.control, style: "continuous" } }}
            shadow={elevatedControlShadow()}
            action={dismiss}
          >
            <HStack spacing={4} padding={{ horizontal: 10, vertical: 5 }} frame={{ minWidth: 92, height: 34 }}>
              <Image systemName="chevron.left" font="subheadline" foregroundStyle={labelColor()} />
              <Text font="subheadline" fontWeight="semibold" foregroundStyle={labelColor()}>返回</Text>
            </HStack>
          </Button>
          <Spacer />
          {stitched ? (
            <Button
              buttonStyle="plain"
              background={{ style: elevatedControlFill(), shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.control, style: "continuous" } }}
              shadow={elevatedControlShadow()}
              action={() => {
                if (moreError.value) void ensureMore();
                if (failed.current.size) {
                  for (const page of failed.current) pageImageUrlCache.delete(gid + "-" + page);
                  failed.current.clear();
                  warm(focus.current);
                  report();
                }
                if (fileCount > 1) scrubBarOpen.setValue(!scrubBarOpen.value);
              }}
            >
              <HStack spacing={5} padding={{ horizontal: 12, vertical: 5 }} frame={{ height: 34 }}>
                <Image systemName="slider.horizontal.3" font="caption" foregroundStyle={scrubBarOpen.value ? GLASS_TOKENS.accent : labelColor()} />
                <Text font="subheadline" fontWeight="semibold" foregroundStyle={labelColor()} lineLimit={1}>
                  {`${scrubPage.value} / ${fileCount}`}{failed.current.size ? ` · 重试${failed.current.size}` : ""}
                </Text>
              </HStack>
            </Button>
          ) : (
            <>
              <Button
                buttonStyle="plain"
                disabled={currentIdx.value === 0}
                background={{ style: elevatedControlFill(), shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.control, style: "continuous" } }}
                shadow={elevatedControlShadow()}
                action={prevPage}
              >
                <Text font="subheadline" fontWeight="semibold" foregroundStyle={labelColor()} lineLimit={1} padding={{ horizontal: 10, vertical: 5 }} frame={{ minWidth: 92, height: 34 }}>上一张</Text>
              </Button>
              <Text font="body" foregroundStyle={labelColor()}>
                {currentIdx.value + 1} / {fileCount}
              </Text>
              <Button
                buttonStyle="plain"
                disabled={currentIdx.value >= allImages.value.length - 1}
                background={{ style: elevatedControlFill(), shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.control, style: "continuous" } }}
                shadow={elevatedControlShadow()}
                action={nextPage}
              >
                <Text font="subheadline" fontWeight="semibold" foregroundStyle={labelColor()} lineLimit={1} padding={{ horizontal: 10, vertical: 5 }} frame={{ minWidth: 92, height: 34 }}>下一张</Text>
              </Button>
            </>
          )}
          <Spacer />
          <Button
            buttonStyle="plain"
            disabled={savingCurrent.value}
            background={{ style: elevatedControlFill(), shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.control, style: "continuous" } }}
            shadow={elevatedControlShadow()}
            action={saveCurrentPage}
          >
            <HStack spacing={3} padding={{ horizontal: 9, vertical: 5 }} frame={{ minWidth: 78, height: 34 }}>
              <Image systemName={savingCurrent.value ? "arrow.down.circle" : "square.and.arrow.down"} font="subheadline" foregroundStyle={labelColor()} frame={{ width: 18 }} />
              <Text font="subheadline" fontWeight="semibold" foregroundStyle={labelColor()} lineLimit={1}>
                {savingCurrent.value ? "保存中" : "保存"}
              </Text>
            </HStack>
          </Button>
        </HStack>
      </VStack>
      {isAnimated.value || moreError.value ? (
        <VStack spacing={4} padding={{ horizontal: 12, vertical: 6 }}
          background={{ style: controlFill("rgba(255,255,255,0.92)", "rgba(34,34,38,0.92)"), shape: "capsule" }}>
          {isAnimated.value ? <Text font="caption" foregroundStyle="#ff9500">⚠ 动态图已切换为单张模式</Text> : null}
          {moreError.value ? <Button buttonStyle="plain" action={ensureMore}><Text font="caption" foregroundStyle="#ff3b30">目录加载失败，点此重试</Text></Button> : null}
        </VStack>
      ) : null}
      {fileCount > 1 && scrubBarOpen.value ? (
        <VStack padding={{ bottom: 58, horizontal: 12 }} frame={{ maxWidth: "infinity" as const }}>
          <HStack spacing={10} padding={{ horizontal: 14, vertical: 6 }} frame={{ maxWidth: "infinity" as const }} alignment="center"
            background={{ style: controlFill("rgba(255,255,255,0.94)", "rgba(32,32,36,0.94)"), shape: { type: "rect", cornerRadius: 14, style: "continuous" } }}
            shadow={{ color: glassShadowColor("elevated"), radius: 12, y: 4 }}>
            <Slider min={1} max={Math.max(2, fileCount)} step={1} value={Math.max(1, Math.min(fileCount, scrubPage.value))} onChanged={handleLiveScrub} frame={{ maxWidth: "infinity", minHeight: 34 }} />
            <Button buttonStyle="plain" action={() => { scrubBarOpen.setValue(false); scrubActive.setValue(false); }}>
              <Text font="caption" fontWeight="semibold" foregroundStyle={GLASS_TOKENS.accent} padding={{ horizontal: 4, vertical: 4 }}>收起</Text>
            </Button>
          </HStack>
        </VStack>
      ) : null}
      {scrubActive.value ? (
        <ZStack frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "bottom" }} padding={{ bottom: 112 }} allowsHitTesting={false}>
          <VStack spacing={8} padding={12} alignment="center"
            background={{ style: controlFill("rgba(255,255,255,0.96)", "rgba(34,34,38,0.96)"), shape: { type: "rect", cornerRadius: 16, style: "continuous" } }}
            shadow={{ color: glassShadowColor("elevated"), radius: 14, y: 6 }}>
            <Text font="headline" foregroundStyle={labelColor()}>第 {scrubPage.value} / {fileCount} 页</Text>
            {scrubPreview.value?.thumbnailUrl ? (
              scrubPreview.value.spriteX !== undefined ? (
                <SpriteThumb key={`scrub-${scrubPreview.value.page}`} spriteUrl={scrubPreview.value.thumbnailUrl} spriteX={scrubPreview.value.spriteX} displayWidth={150} displayHeight={225} />
              ) : (
                <CachedRemoteImage key={`scrub-${scrubPreview.value.page}`} url={scrubPreview.value.thumbnailUrl} width={150} height={225} radius={10} fill={detailThumbnailFill()} />
              )
            ) : (
              <VStack frame={{ width: 150, height: 90 }} alignment="center">
                <Text font="caption" foregroundStyle={secondaryLabelColor()} multilineTextAlignment="center">{scrubNote.value || "加载预览中…"}</Text>
              </VStack>
            )}
          </VStack>
        </ZStack>
      ) : null}
      {saveNotice.value ? (
        <ZStack
          frame={{ maxWidth: "infinity", maxHeight: "infinity", alignment: "bottom" }}
          padding={{ bottom: 62 }}
          allowsHitTesting={false}
        >
          <HStack
            spacing={7}
            padding={{ horizontal: 14, vertical: 9 }}
            background={{ style: controlFill("rgba(255,255,255,0.94)", "rgba(44,44,46,0.94)"), shape: "capsule" }}
            shadow={{ color: glassShadowColor("elevated"), radius: 10, y: 4 }}
          >
            <Image systemName={saveNotice.value.startsWith("保存失败") ? "exclamationmark.circle.fill" : "checkmark.circle.fill"} font="subheadline" foregroundStyle={saveNotice.value.startsWith("保存失败") ? "#ff453a" : "#7C6CF0"} />
            <Text font="subheadline" fontWeight="semibold" foregroundStyle={controlFill("#211A2F", "#FFFFFF")}>
              {saveNotice.value}
            </Text>
          </HStack>
        </ZStack>
      ) : null}
    </ZStack>
  );
}

 
function StitchInitialScroll({
  proxy,
  shouldScroll,
  targetPage,
  revision,
  onFailure,
  children,
}: {
  proxy: ScrollViewProxy;
  shouldScroll: boolean;
  targetPage: number;
  revision: number;
  onFailure: () => void;
  children: VirtualNode;
}) {

  const proxyRef = useRef(proxy);
  const lastHandled = useRef("");
  proxyRef.current = proxy;
  useEffect(() => {
    if (!shouldScroll) return;
    const key = targetPage + ":" + revision;
    if (lastHandled.current === key) return;
    lastHandled.current = key;
    const timer = setTimeout(() => {
      try {
        proxyRef.current.scrollTo(targetPage, "top");
      } catch { onFailure(); }
    }, revision > 0 ? 80 : 320);
    return () => clearTimeout(timer);
  }, [shouldScroll, targetPage, revision]);
  return children;
}

 
function StitchedPage({
  gid,
  img,
  idx,
  onUrl,
  onVisible,
  onHidden,
  onNotice,
  orientation = "vertical",
  mirrored = false,
  tag,
  autoCacheWhenReading = false,
}: {
  gid: number;
  img: EHImageItem;
  idx: number;
  onUrl: (url: string) => void;
  onVisible: (idx: number) => void;
  onHidden: (idx: number) => void;
  onNotice: (message: string) => void;
  orientation?: "vertical" | "horizontal";
  mirrored?: boolean;
  tag?: string;
  autoCacheWhenReading?: boolean;
}) {
  const path = useObservable("");
  const state = useObservable<"loading" | "ready" | "error">("loading");
  
  const saving = useRef(false);
  const handleSave = async () => {
    if (saving.current) return;
    saving.current = true;
    try {
      const ok = await saveSingleImageToPhotos(gid, img, path.value);
      onNotice(ok ? `第 ${idx + 1} 页已保存到相册` : "保存失败，请检查相册权限");
    } catch (e: any) {
      onNotice(`保存失败：${e?.message || "未知错误"}`);
    } finally {
      saving.current = false;
    }
  };
  const horizontal = orientation === "horizontal";
  const shouldAutoCache = autoCacheWhenReading === true;

  const alive = useRef(true);
  const loadStarted = useRef(false);
  const visibleInReader = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      if (visibleInReader.current) onHidden(idx);
    };
  }, []);

  const loadWhenVisible = () => {
    visibleInReader.current = true;
    onVisible(idx);
    const known = pageImageUrlCache.get(gid + "-" + img.page);
    if (known && originalImageCacheQueued.has(known)) void cacheImage(known, true, idx);
    if (loadStarted.current || !alive.current) return;
    loadStarted.current = true;
    (async () => {
      const cacheKey = `${gid}-${img.page}`;
      const cachedUrl = pageImageUrlCache.get(cacheKey);
      try {
        let url: string | null = cachedUrl ?? null;
        if (!url) {
          url = await getPageImageUrl(gid, img.imgkey, img.page);
          if (!url) throw new Error("图片地址获取失败");
          if (!alive.current) return;
        }
        if (!alive.current) return;
        if (!url) {
          state.setValue("error");
          return;
        }
        onUrl(url);
        const cached = getCachedImagePath(url);
        if (cached) {
          path.setValue(cached);
          state.setValue("ready");
          return;
        }
        const local = await cacheImage(url, visibleInReader.current, idx);
        if (!alive.current) return;
        path.setValue(local || url);
        state.setValue("ready");
      } catch {
        if (alive.current) state.setValue("error");
      }
    })();
  };

  if (state.value === "loading") {
    return (
      <VStack
        frame={horizontal ? { width: Device.screen.width - 24, height: imageAreaHeight } : { height: Math.round(Device.screen.width * 1.35), maxWidth: "infinity" as const }}
        alignment="center"
        scaleEffect={mirrored ? { x: -1, y: 1 } : undefined}
        tag={tag}
        onDisappear={() => { visibleInReader.current = false; onHidden(idx); }}
        onAppear={loadWhenVisible}
      >
        <Text font="caption" foregroundStyle={secondaryLabelColor()}>第 {idx + 1} 张加载中...</Text>
      </VStack>
    );
  }
  if (state.value === "error") {
    return (
      <VStack frame={horizontal ? { width: Device.screen.width - 24, height: imageAreaHeight } : { height: 120, maxWidth: "infinity" as const }} alignment="center" scaleEffect={mirrored ? { x: -1, y: 1 } : undefined} tag={tag} onDisappear={() => { visibleInReader.current = false; onHidden(idx); }} onAppear={loadWhenVisible}>
        <Button buttonStyle="plain" action={() => {
          pageImageUrlCache.delete(`${gid}-${img.page}`);
          loadStarted.current = false;
          state.setValue("loading");
          loadWhenVisible();
        }}><Text font="caption" foregroundStyle={GLASS_TOKENS.accent}>第 {idx + 1} 张加载失败，点击重试</Text></Button>
      </VStack>
    );
  }
  return (
    <VStack
      spacing={4}
      frame={horizontal ? { width: Device.screen.width - 24, height: imageAreaHeight } : { maxWidth: "infinity" as const }}
      scaleEffect={mirrored ? { x: -1, y: 1 } : undefined}
      tag={tag}
      onDisappear={() => { visibleInReader.current = false; onHidden(idx); }}
      onAppear={loadWhenVisible}
      onLongPressGesture={{ minDuration: 500, perform: handleSave }}
    >
      {path.value.startsWith("/") ? (
        <Image
          filePath={path.value}
          resizable
          aspectRatio={{ value: null, contentMode: "fit" }}
          frame={horizontal ? { width: Device.screen.width - 24, height: imageAreaHeight } : { maxWidth: "infinity" as const }}
          clipShape={roundedClip(12)}
        />
      ) : (
        <Image
          imageUrl={path.value}
          resizable
          aspectRatio={{ value: null, contentMode: "fit" }}
          frame={horizontal ? { width: Device.screen.width - 24, height: imageAreaHeight } : { maxWidth: "infinity" as const }}
          clipShape={roundedClip(12)}
        />
      )}
      <Text font="caption2" foregroundStyle={tertiaryLabelColor()} frame={{ maxWidth: "infinity" as const }}>
        第 {idx + 1} 张
      </Text>
    </VStack>
  );
}



const galleryPageCache = new Map<string, EHGalleryListItem[]>();
const galleryNextCursorCache = new Map<string, number | undefined>();
const GALLERY_PAGE_CACHE_LIMIT = 48;

function clearGallerySessionCache(): number {
  const removed = galleryPageCache.size + galleryNextCursorCache.size;
  recentSearchPages.clear();
  pendingSearchPages.clear();
  galleryPageCache.clear();
  galleryNextCursorCache.clear();
  return removed;
}

function clearAllRuntimeCaches(): number {
  return clearImageMemoryCache() + clearGallerySessionCache();
}

function touchGalleryPageCache(key: string): EHGalleryListItem[] | undefined {
  const value = galleryPageCache.get(key);
  if (!value) return undefined;
  galleryPageCache.delete(key);
  galleryPageCache.set(key, value);
  const cursor = galleryNextCursorCache.get(key);
  galleryNextCursorCache.delete(key);
  galleryNextCursorCache.set(key, cursor);
  return value;
}

function storeGalleryPageCache(key: string, items: EHGalleryListItem[], nextCursor?: number): void {
  galleryPageCache.delete(key);
  galleryNextCursorCache.delete(key);
  galleryPageCache.set(key, items);
  galleryNextCursorCache.set(key, nextCursor);
  while (galleryPageCache.size > GALLERY_PAGE_CACHE_LIMIT) {
    const oldest = galleryPageCache.keys().next().value as string | undefined;
    if (!oldest) break;
    galleryPageCache.delete(oldest);
    galleryNextCursorCache.delete(oldest);
  }
}

function sameGallerySnapshot(current: EHGalleryListItem[], incoming: EHGalleryListItem[]): boolean {
  return current.length === incoming.length && current.every((item, index) => {
    const next = incoming[index];
    return !!next && item.gid === next.gid && item.token === next.token;
  });
}

function mergeUniqueGalleries(current: EHGalleryListItem[], incoming: EHGalleryListItem[]): EHGalleryListItem[] {
  const seen = new Set(current.map((item) => `${item.gid}:${item.token}`));
  const uniqueIncoming = incoming.filter((item) => {
    const key = `${item.gid}:${item.token}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return uniqueIncoming.length > 0 ? [...current, ...uniqueIncoming] : current;
}

const GALLERY_CATEGORIES: { value: string; label: string }[] = [
  { value: "Doujinshi", label: "同人志" },
  { value: "Manga", label: "漫画" },
  { value: "Artist CG", label: "画师CG" },
  { value: "Game CG", label: "游戏CG" },
  { value: "Image Set", label: "图集" },
  { value: "Cosplay", label: "Cosplay" },
  { value: "Asian Porn", label: "亚洲色情" },
  { value: "Western", label: "欧美" },
  { value: "Non-H", label: "非H" },
  { value: "Misc", label: "杂项" },
];

import { shelfHTML } from "./shelf";

let shelfActive=false;
async function launchShelf(entry="",g?:any){
  if(shelfActive)return;
  shelfActive=true;
  const root=FileManager.documentsDirectory+"/sehShelf2";
  const file=root+"/library.json";
  const scope=searchScope();
  const startSite=api.exhentai, session=api.cookies;
  const member=session.find(c=>c.name==="ipb_member_id")?.value||"guest";
  const controller=new WebViewController();
  let active=true;
  function ensure(path:string){if(!FileManager.existsSync(path))FileManager.createDirectorySync(path,true)}
  async function handle(q:any){
    if(!active||!q||!Number.isSafeInteger(q.id))return;
    let result:any=null,error="";
    try{
      if(api.cookies!==session || startSite!==api.exhentai)throw Error("账号已切换，请重新打开书架");
      if(q.op==="boot"){
        let library=FileManager.existsSync(file)?FileManager.readAsStringSync(file):"";
        if(!library){
          const convert=(x:any)=>({...x,site:x.site==="ex",thumbnailUrl:x.thumbnailUrl||x.coverUrl||""});
          const favs=listLocalFavorites().map(convert);
          const history=listLocalHistory().map(convert);
          const progress:Record<string,number>={};
          for(const g of [...history,...favs]){
            const v=Storage.get(scope+"_book_"+g.gid+"_"+g.token);
            if(v!=null&&Number.isFinite(Number(v)))progress[(g.site?"ex":"eh")+g.gid+"_"+g.token]=Number(v);
          }
          const spots:any={};
          for(const spot of readSpots(scope)){
            const s=(startSite?"ex":"eh")+"_"+member;
            if(!spots[s])spots[s]=[];
            const snapshot:any[]=[[0,spot.first]];
            if(spot.previous&&spot.page>1)snapshot.push([spot.page-1,spot.previous]);
            if(spot.page>0)snapshot.push([spot.page,{...spot.hit,approx:spot.approx}]);
            spots[s].push({query:spot.q,filters:spot.filters,pos:spot.page,snapshot});
          }
          library=JSON.stringify({history,favs,progress,spots});
        }
        const parsed=JSON.parse(library);const conv=(x:any)=>({...x,site:x.site==="ex",thumbnailUrl:x.thumbnailUrl||x.coverUrl||""});
        const favs=listLocalFavorites().map(conv),hist=listLocalHistory().map(conv);
        const localIds=favs.map((v:any)=>String(v.site)+":"+v.gid);
        const oldIds=new Set(parsed.localIds||[]),nowIds=new Set(localIds);
        parsed.favs=[...favs,...(parsed.favs||[]).filter((x:any)=>{const id=String(x.site)+":"+x.gid;return !nowIds.has(id)&&!oldIds.has(id)})];parsed.localIds=localIds;
        const hSeen=new Set<string>();parsed.history=[...hist,...(parsed.history||[])].filter((x:any)=>{const id=String(!!x.site)+":"+x.gid;if(hSeen.has(id))return false;hSeen.add(id);return true}).slice(0,300);
        const sKey=(startSite?"ex":"eh")+"_"+member;const spotList=readSpots(scope).map((spot:any)=>{const snapshot:any[]=[[0,spot.first]];if(spot.previous&&spot.page>1)snapshot.push([spot.page-1,spot.previous]);if(spot.page>0)snapshot.push([spot.page,{...spot.hit,approx:spot.approx}]);return {query:spot.q,filters:spot.filters,pos:spot.page,snapshot}});
        if(spotList.length){if(!parsed.spots)parsed.spots={};const seenSpot=new Set<string>();parsed.spots[sKey]=[...spotList,...(parsed.spots[sKey]||[])].filter((r:any)=>{const k=JSON.stringify([r.query,r.filters]);if(seenSpot.has(k))return false;seenSpot.add(k);return true}).slice(0,12)}
        library=JSON.stringify(parsed);
        result={entry,work:g?{gid:g.gid,token:g.token,title:g.title,titleJpn:g.titleJpn,tags:g.tags||[]}:null,privateMode:isPrivateBrowsingEnabled(),logged:api.isLoggedIn,member,ex:startSite,hide:loadConfig().hideAIContent,library};
      }else if(q.op==="localFavorite"){
        if(!Number.isSafeInteger(q.item?.gid)||!Array.isArray(q.item.tags))throw Error("作品信息不完整");
        result=setLocalFavorite(q.item,startSite?"ex":"eh",true);
      }else if(q.op==="store"){
        ensure(root);
        const raw=String(q.data);JSON.parse(raw);
        FileManager.writeAsStringSync(file+".tmp",raw);
        JSON.parse(FileManager.readAsStringSync(file+".tmp"));
        FileManager.writeAsStringSync(file,raw);
        try{if(FileManager.existsSync(file+".tmp"))FileManager.removeSync(file+".tmp")}catch{}
        result=true;
      }else if(q.op==="page"){
        const url=new URL(q.url);
        if(!["https://e-hentai.org","https://exhentai.org"].includes(url.origin)||url.username||url.password||!/^\/(?:$|g\/|s\/|mytags$|favorites\.php$|home\.php$|popular$|gallerypopups\.php$)/.test(url.pathname))throw Error("不支持该地址");
        const headers:Record<string,string>={"User-Agent":"Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148","Cache-Control":"no-cache"};
        if(api.isLoggedIn)headers.Cookie=session.filter(c=>["ipb_member_id","ipb_pass_hash","igneous"].includes(c.name)).map(c=>c.name+"="+c.value).join("; ");
        if(q.post){
          if(url.origin!==api.baseUrl)throw Error("站点不匹配");
          if(url.pathname==="/mytags"){
            const values=new URLSearchParams(q.post),action=values.get("usertag_action");
            if(action==="mass"){if(values.get("usertag_target")!=="0"||values.getAll("modify_usertags[]").length!==1||!/^\d+$/.test(values.get("modify_usertags[]")||""))throw Error("无效标签")}
            else if(action!=="add"||!values.get("tagname_new")||values.get("tagwatch_new")!=="on")throw Error("无效关注");
          }else if(url.pathname!=="/gallerypopups.php"||url.searchParams.get("act")!=="addfav")throw Error("不支持的提交");
          headers["Content-Type"]="application/x-www-form-urlencoded";
        }
        const resp=await fetch(q.url,{headers,method:q.post?"POST":"GET",body:q.post||undefined});
        result={status:resp.status,url:resp.url||q.url,body:await resp.text()};
      }else{
        if(!/^(eh|ex)\d+_[a-z0-9]+$/i.test(q.book))throw Error("无效作品");
        const folder=root+"/"+q.book;
        const path=folder+"/"+q.page+".jpg";
        if(q.op==="drop"){
          if(FileManager.existsSync(folder))FileManager.removeSync(folder);
          result=true;
        }else if(!Number.isInteger(q.page)||q.page<0)throw Error("无效页码");
        else if(q.op==="photo")result=await Photos.savePhoto(path,{fileName:q.book+"_"+q.page+".jpg"});
        else if(q.op==="cached")result=FileManager.existsSync(path)?"bytes":"";
        else if(q.op==="bytes")result="data:image/jpeg;base64,"+FileManager.readAsDataSync(path).toBase64String();
        else if(q.op==="image"){
          if(!/^https:\/\/(?:[a-z0-9-]+\.)*(?:e-hentai\.org|exhentai\.org|ehgt\.org|hath\.network)(?::\d+)?\//i.test(q.url))throw Error("不支持此图源");
          const resp=await fetch(q.url,{headers:{Referer:api.baseUrl+"/"}});
          if(!resp.ok||!/^image\//i.test(resp.headers.get("content-type")||""))throw Error("图片请求失败 "+resp.status);
          const bytes=new Uint8Array(await resp.arrayBuffer());
          if(!active||!bytes.length)throw Error("图片已取消");
          ensure(root);ensure(folder);
          await FileManager.writeAsBytes(path,bytes);result={path:"bytes",size:bytes.length};
        }else throw Error("请在经典版设置账号");
      }
    }catch(e:any){error=e.message||"书架操作失败"}
    if(active)try{
      const payload=JSON.stringify([q.id,result,error]).replace(/\u2028/g,"\\u2028").replace(/\u2029/g,"\\u2029");
      await controller.evaluateJavaScript("window.receive.apply(null,"+payload+");return true");
    }catch{}
  }
  const tick=async()=>{
    if(!active)return;
    let wait=120;
    try{
      const data=await controller.evaluateJavaScript<string>("return JSON.stringify((window.mail||[]).splice(0,20))");
      const work=JSON.parse(data||"[]");
      if(work.length)wait=24;
      for(const q of work)void handle(q);
    }catch{}
    if(active)setTimeout(()=>void tick(),wait);
  };
  try{
    await controller.loadHTML(shelfHTML);
    void tick();
    await controller.present({fullscreen:true,navigationTitle:"观看历史与搜索记录"});
  }catch(e:any){await alert({message:e.message||"请更新 Scripting 后重试"})}
  finally{active=false;shelfActive=false;controller.dispose()}
}



function AccountFavorites({hideAI,embedded=false,active=true}:{hideAI:boolean,embedded?:boolean,active?:boolean}){
  const dismiss=Navigation.useDismiss();
  const input=useObservable("");
  const folder=useObservable("all");
  const mode=useObservable<"all"|"cloud"|"local">("all");
  const localTick=useObservable(0);
  const rows=useObservable<EHGalleryListItem[]>([]);
  const loading=useObservable(false);
  const error=useObservable("");
  const more=useObservable(false);
  const cursor=useRef("");
  const used=useRef(new Set<string>());
  const activeQuery=useRef("");
  const category=useRef("all");
  const seq=useRef(0);
  const busy=useRef(false);
  const identity=useObservable(0);
  useEffect(()=>subscribeLocalLibrary(()=>localTick.setValue(Date.now())),[]);
  void localTick.value;
  const load=async(reset=false,cat=category.current)=>{
    if(!reset&&(busy.current||!cursor.current))return;
    const id=++seq.current;
    if(reset){
      category.current=cat;folder.setValue(cat);
      activeQuery.current=input.value.trim();cursor.current="";used.current.clear();
      rows.setValue([]);more.setValue(false);identity.setValue(identity.value+1);
    }
    const path=cursor.current;
    busy.current=true;loading.setValue(true);error.setValue("");
    try{
      const data=await api.favoritePage(activeQuery.current,category.current,path);
      if(id!==seq.current)return;
      used.current.add(path);
      const old=reset?[]:rows.value;
      const combined=mergeUniqueGalleries(old,data.items);
      cursor.current=combined.length>old.length&&!used.current.has(data.nextPath)?data.nextPath:"";
      more.setValue(!!cursor.current);
      rows.setValue(combined);
    }catch(e:any){if(id===seq.current)error.setValue(e.message||"无法读取账号收藏")}
    finally{if(id===seq.current){busy.current=false;loading.setValue(false)}}
  };
  useEffect(()=>{if(!embedded||active)void load(true);return ()=>{seq.current++}},[active]);
  const showAll=useObservable(false);
  const qLower=input.value.trim().toLowerCase();
  const siteNow=api.exhentai?"ex":"eh";
  const localItems:EHGalleryListItem[]=listLocalFavorites()
    .filter((r:any)=>r.site===siteNow&&(!qLower||String(r.title||"").toLowerCase().includes(qLower)||String(r.japaneseTitle||"").toLowerCase().includes(qLower)||String(r.uploader||"").toLowerCase().includes(qLower)))
    .map((r:any)=>({gid:r.gid,token:r.token,title:r.title,englishTitle:r.englishTitle,japaneseTitle:r.japaneseTitle,thumbnailUrl:r.thumbnailUrl||"",category:r.category,postedTime:r.postedTime||"",fileCount:r.fileCount||0,rating:r.rating||0,visible:true,tags:r.tags||[],uploader:r.uploader,language:r.language,isAI:r.isAI}));
  const merged=mode.value==="local"?localItems:mode.value==="cloud"?rows.value:mergeUniqueGalleries(rows.value,localItems);
  const visible=hideAI&&!showAll.value?merged.filter(g=>!g.isAI):merged;
  const submit=()=>{Keyboard.hide();if(mode.value!=="local")void load(true)};
  return <VStack spacing={8} navigationTitle="收藏" navigationBarTitleDisplayMode="inline">
    <HStack padding={{horizontal:14,vertical:6}}>
      {embedded?<Button title="全部" action={()=>{input.setValue("");mode.setValue("all");void load(true,"all")}} buttonStyle="plain"/>:<Button title="返回" action={dismiss} buttonStyle="plain"/>}
      <Spacer/><Text font="headline">{api.exhentai?"里站":"表站"} · 收藏</Text><Spacer/>
      <Button title="刷新" action={submit} buttonStyle="plain"/>
    </HStack>
    <HStack padding={{horizontal:14}} spacing={8}>
      <Button title={"全部 ("+mergeUniqueGalleries(rows.value,localItems).length+")"} action={()=>mode.setValue("all")} buttonStyle={mode.value==="all"?"borderedProminent":"bordered"} frame={{maxWidth:"infinity"}}/>
      <Button title={"账号 ("+rows.value.length+")"} action={()=>mode.setValue("cloud")} buttonStyle={mode.value==="cloud"?"borderedProminent":"bordered"} frame={{maxWidth:"infinity"}}/>
      <Button title={"本地 ("+localItems.length+")"} action={()=>mode.setValue("local")} buttonStyle={mode.value==="local"?"borderedProminent":"bordered"} frame={{maxWidth:"infinity"}}/>
    </HStack>
    <HStack padding={{horizontal:14}} spacing={8}>
      {mode.value!=="local"?<Menu label={<Text font="subheadline">{folder.value==="all"?"全部夹 ▾":"目录 "+(Number(folder.value)+1)+" ▾"}</Text>}>
        <Button title="全部收藏夹" action={()=>void load(true,"all")}/>
        {Array.from({length:10},(_,i)=><Button key={String(i)} title={"收藏夹 "+(i+1)} action={()=>void load(true,String(i))}/>)}
      </Menu>:null}
      <TextField title="搜索收藏" prompt="搜索账号与本地收藏" value={input.value} onChanged={v=>input.setValue(v)} onSubmit={submit} frame={{maxWidth:"infinity"}}/>
      <Button title="搜索" action={submit}/>
    </HStack>
    <HStack padding={{horizontal:14}}>
      <GlassActionButton title="账号关注 · 作者、社团、角色和标签" systemImage="person.2.fill" action={()=>void launchShelf("tags")}/>
    </HStack>
    <List key={"fav-"+mode.value+"-"+identity.value} listStyle="plain" listRowSpacing={8} frame={{maxWidth:"infinity",maxHeight:"infinity"}}>
      <Section>
        <Text font="caption" foregroundStyle={secondaryLabelColor()}>当前显示 {visible.length} 部（账号 {rows.value.length} · 本地 {localItems.length}，自动去重）{hideAI&&!showAll.value?" · 已开启 AI 屏蔽":""}</Text>
        {hideAI?<Button title={showAll.value?"恢复 AI 屏蔽":"显示全部收藏"} action={()=>showAll.setValue(!showAll.value)}/>:null}
        {renderPosterGrid(visible, {
          keyPrefix: "fav",
          onAppearItem: (_, i) => { if (mode.value !== "local" && i >= visible.length - 6 && !error.value && more.value) void load(); },
        })}
        {mode.value!=="local"&&loading.value?<Text>正在同步账号收藏…</Text>:mode.value!=="local"&&error.value?<VStack>
          <Text foregroundStyle="red">{error.value}（本地收藏已显示在上方）</Text><Button title="重试读取账号收藏" action={()=>void load(!cursor.current)}/>
        </VStack>:mode.value!=="local"&&more.value?<Button title="继续加载更多账号收藏" action={()=>void load()}/>:<Text font="caption">{visible.length?"已到末尾":merged.length?"作品已被当前筛选隐藏":"该范围暂无收藏"}</Text>}
      </Section>
    </List>
  </VStack>
}
function openAccountFavorites(hideAI:boolean){
  return presentFull(<NavigationStack><AccountFavorites hideAI={hideAI}/></NavigationStack>);
}


const GLOBAL_FILTERS_KEY = "sehviewer_global_filters_v1";
const globalFilterSubscribers = new Set<(f: Filters) => void>();
function loadGlobalFilters(): Filters {
  try {
    const raw = Storage.get(GLOBAL_FILTERS_KEY) as string;
    if (!raw) return emptyFilters();
    const parsed = JSON.parse(raw);
    if (parsed && Array.isArray(parsed.categories) && Array.isArray(parsed.rules)) {
      return { categories: parsed.categories, rules: parsed.rules };
    }
  } catch {}
  return emptyFilters();
}
function saveGlobalFilters(next: Filters): void {
  const clean: Filters = { categories: [...(next.categories || [])], rules: [...(next.rules || [])] };
  try { Storage.set(GLOBAL_FILTERS_KEY, JSON.stringify(clean)); } catch {}
  globalFilterSubscribers.forEach((fn) => { try { fn(clean); } catch {} });
}
function subscribeGlobalFilters(fn: (f: Filters) => void): () => void {
  globalFilterSubscribers.add(fn);
  return () => { globalFilterSubscribers.delete(fn); };
}
function effectiveFiltersForQuery(base: Filters, query: string): Filters {
  const m = /^([a-z]+):"?([^"$]+)\$?"?$/i.exec((query || "").trim());
  if (!m) return base;
  const qNs = m[1].toLowerCase(), qName = m[2].trim().toLowerCase().replace(/_/g, " ");
  return {
    categories: base.categories,
    rules: base.rules.filter((r) => !(r.exclude && r.ns.toLowerCase() === qNs && r.name.trim().toLowerCase().replace(/_/g, " ") === qName)),
  };
}
function matchesGlobalFiltersClient(item: EHGalleryListItem, f: Filters): boolean {
  if (f.categories.length && !f.categories.includes(item.category)) return false;
  if (!f.rules.length) return true;
  const tagSet = new Set((item.tags || []).map((t) => `${String(t.namespace || "").toLowerCase()}:${String(t.name || "").trim().toLowerCase().replace(/_/g, " ")}`));
  for (const r of f.rules) {
    const k = `${r.ns.toLowerCase()}:${r.name.trim().toLowerCase().replace(/_/g, " ")}`;
    if (r.exclude ? tagSet.has(k) : !tagSet.has(k)) return false;
  }
  return true;
}

type BrowseSpot = { page: number; cursor?: number; updatedAt: number };
function browseSpotStoreKey(): string { return "sehviewer_browse_spots_v1_" + (api.exhentai ? "ex" : "eh"); }
function readBrowseSpots(): Record<string, BrowseSpot> {
  try { return JSON.parse((Storage.get(browseSpotStoreKey()) as string) || "{}") || {}; } catch { return {}; }
}
function saveBrowseSpot(key: string, page: number, cursor?: number): void {
  if (!Number.isInteger(page) || page < 0) return;
  try {
    const map = readBrowseSpots();
    map[key] = { page, cursor, updatedAt: Date.now() };
    const entries = Object.entries(map).sort((a, b) => (b[1].updatedAt || 0) - (a[1].updatedAt || 0)).slice(0, 24);
    Storage.set(browseSpotStoreKey(), JSON.stringify(Object.fromEntries(entries)));
  } catch {}
}

function BrowseView({ refreshSignal = 0, hideAIContent = false, onExit }: { refreshSignal?: boolean | number; hideAIContent?: boolean; onExit?: () => void }) {
  
  const appearanceTick = useObservable(0);
  useEffect(() => {
    const listener = (v: number) => appearanceTick.setValue(v);
    appearanceSubscribers.add(listener);
    return () => {
      appearanceSubscribers.delete(listener);
    };
  }, []);
  void appearanceTick.value;
  const galleries = useObservable<EHGalleryListItem[]>([]);
  const loading = useObservable(false);
  const errorMsg = useObservable("");
  const currentPage = useObservable(0);
  const listType = useObservable("home");
  const selectedCategory = useObservable<string | null>(null);
  const categoryPickerShown = useObservable(false);
  const hasMore = useObservable(true);
  const browseRequestSeq = useRef(0);
  const browseInFlight = useRef(new Set<string>());
  const lastPopularBottomRefresh = useRef(0);
  const browseFilters = useObservable<Filters>(emptyFilters());
  const browseFilterRef = useRef<Filters>(emptyFilters());
  const savedBrowseSpot = useObservable<BrowseSpot | null>(null);
  const browseSpotKey = (type: string, cat: string | null, f: Filters) => `${type}|${cat || "all"}|${hasFilters(f) ? JSON.stringify(f) : ""}`;
  const refreshSavedBrowse = (type: string, cat: string | null, f: Filters) => {
    const hit = readBrowseSpots()[browseSpotKey(type, cat, f)] || null;
    savedBrowseSpot.setValue(hit && hit.page > 0 ? hit : null);
  };
  const applyBrowseFilters = (next: Filters) => {
    browseFilterRef.current = next;
    browseFilters.setValue(next);
    const cat = listType.value === "category" ? selectedCategory.value : null;
    refreshSavedBrowse(listType.value, cat, next);
    void loadGalleries(0, listType.value, cat, { forceRefresh: true });
  };
  const resumeBrowsePage = () => {
    const spot = savedBrowseSpot.value;
    if (!spot || spot.page <= 0 || !spot.cursor) return;
    const cat = listType.value === "category" ? selectedCategory.value : null;
    const gf = browseFilterRef.current;
    const gfSig = hasFilters(gf) ? JSON.stringify(gf) : "";
    const prefix = `${api.exhentai ? "ex" : "eh"}|${listType.value}|${cat || "all"}|${gfSig}|`;
    galleryPageCache.delete(`${prefix}${spot.page}`);
    galleryNextCursorCache.set(`${prefix}${spot.page - 1}`, spot.cursor);
    galleries.setValue([]);
    void loadGalleries(spot.page, listType.value, cat);
  };
  const visibleGalleries = hideAIContent ? galleries.value.filter((item) => !item.isAI) : galleries.value;

  useEffect(() => {
    loadGalleries(0, listType.value);
  }, [refreshSignal]);

  
  const handleLanguageDetected = (gid: number, language: string) => {
    galleries.setValue(
      galleries.value.map((it) =>
        it.gid === gid && !it.language ? { ...it, language } : it
      )
    );
  };

  const loadGalleries = async (
    page: number,
    type: string,
    category = selectedCategory.value,
    options: { forceRefresh?: boolean } = {},
  ) => {
    const effectiveCategory = type === "category" ? category : null;
    const gf = browseFilterRef.current;
    const gfSig = hasFilters(gf) ? JSON.stringify(gf) : "";
    const sourcePrefix = `${api.exhentai ? "ex" : "eh"}|${type}|${effectiveCategory || "all"}|${gfSig}|`;
    const cacheKey = `${sourcePrefix}${page}`;
    if (browseInFlight.current.has(cacheKey)) return;
    browseInFlight.current.add(cacheKey);
    const requestSeq = ++browseRequestSeq.current;
    if (options.forceRefresh) {
      for (const key of galleryPageCache.keys()) {
        if (key.startsWith(sourcePrefix)) galleryPageCache.delete(key);
      }
      for (const key of galleryNextCursorCache.keys()) {
        if (key.startsWith(sourcePrefix)) galleryNextCursorCache.delete(key);
      }
    }
    if (!api.isLoggedIn && ((type === "home" && api.exhentai) || type === "favorites")) {
      errorMsg.setValue(type === "home" ? "需要登录才能访问里站「推荐」" : "需要登录才能访问「收藏」");
      hasMore.setValue(false);
      loading.setValue(false);
      galleries.setValue([]);
      browseInFlight.current.delete(cacheKey);
      return;
    }
    loading.setValue(true);
    errorMsg.setValue("");
    const cachedItems = options.forceRefresh ? undefined : touchGalleryPageCache(cacheKey);
    if (cachedItems) {
      if (requestSeq !== browseRequestSeq.current) {
        browseInFlight.current.delete(cacheKey);
        return;
      }
      galleries.setValue(page === 0 ? cachedItems : mergeUniqueGalleries(galleries.value, cachedItems));
      hasMore.setValue(
        type === "popular"
          ? false
          : type === "home" || type === "category"
            ? galleryNextCursorCache.get(cacheKey) !== undefined
            : cachedItems.length > 0,
      );
      currentPage.setValue(page);
      loading.setValue(false);
      browseInFlight.current.delete(cacheKey);
      return;
    }
    if (page === 0 && !options.forceRefresh) galleries.setValue([]);
    try {
      let items: EHGalleryListItem[];
      let nextCursor: number | undefined;
      switch (type) {
        case "home": {
          const cursor = page > 0 ? galleryNextCursorCache.get(`${sourcePrefix}${page - 1}`) : undefined;
          if (page > 0 && cursor === undefined) {
            items = [];
            break;
          }
          const result = hasFilters(gf)
            ? await api.searchPage(searchOptions("", gf, cursor))
            : await api.getBrowsePage({ type: "home", cursor }, !!options.forceRefresh);
          items = result.items;
          nextCursor = result.nextCursor;
          break;
        }
        case "popular": {
          const rawPop = await api.getPopular(page, !!options.forceRefresh);
          items = hasFilters(gf) ? rawPop.filter((it) => matchesGlobalFiltersClient(it, gf)) : rawPop;
          break;
        }
        case "favorites":
          items = await api.getFavorites(page);
          break;
        case "category": {
          const cursor = page > 0 ? galleryNextCursorCache.get(`${sourcePrefix}${page - 1}`) : undefined;
          if (page > 0 && cursor === undefined) {
            items = [];
            break;
          }
          const result = hasFilters(gf)
            ? await api.searchPage(searchOptions("", { categories: effectiveCategory ? [effectiveCategory as EHCategory] : gf.categories, rules: gf.rules }, cursor))
            : await api.getBrowsePage({
                type: "category",
                category: effectiveCategory ? effectiveCategory as any : undefined,
                cursor,
              }, !!options.forceRefresh);
          items = result.items;
          nextCursor = result.nextCursor;
          break;
        }
        default:
          items = await api.getFrontPage(page);
      }
      if (requestSeq !== browseRequestSeq.current) return;
      storeGalleryPageCache(cacheKey, items, nextCursor);
      if (type === "home" || type === "category") {
        const prevCur = page > 0 ? galleryNextCursorCache.get(`${sourcePrefix}${page - 1}`) : undefined;
        if (page > 0 && prevCur) saveBrowseSpot(browseSpotKey(type, effectiveCategory, gf), page, prevCur);
        refreshSavedBrowse(type, effectiveCategory, gf);
      }
      if (page === 0) {
        if (type !== "popular" || !sameGallerySnapshot(galleries.value, items)) {
          galleries.setValue(items);
        }
      } else {
        galleries.setValue(mergeUniqueGalleries(galleries.value, items));
      }
      hasMore.setValue(type === "popular" ? false : (type === "home" || type === "category")
        ? nextCursor !== undefined
        : items.length > 0);
      currentPage.setValue(page);
    } catch (e: any) {
      if (requestSeq === browseRequestSeq.current) errorMsg.setValue(e.message || "加载失败");
    } finally {
      browseInFlight.current.delete(cacheKey);
      if (requestSeq === browseRequestSeq.current) loading.setValue(false);
    }
  };

  const refreshPopularAtBottom = () => {
    if (listType.value !== "popular" || loading.value) return;
    const now = Date.now();
    if (now - lastPopularBottomRefresh.current < 8000) return;
    lastPopularBottomRefresh.current = now;
    loadGalleries(0, "popular", null, { forceRefresh: true });
  };

  return (
    <ZStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <PageBackground />
      <VStack spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>

        { }
        <HStack
          spacing={8}
          padding={{ horizontal: 12, vertical: 8 }}
          frame={{ maxWidth: "infinity", alignment: "leading" }}
          background={{ style: controlFill("rgba(255,255,255,0.72)", "rgba(120,120,128,0.30)"), shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.content, style: "continuous" } }}
          shadow={{ color: glassShadowColor("navigation"), radius: 12, y: 5 }}
          confirmationDialog={{
            title: "选择分类",
            titleVisibility: "visible",
            isPresented: categoryPickerShown,
            actions: (
              <>
                <Button
                  title={selectedCategory.value ? "全部" : "✓ 全部"}
                  action={() => {
                    selectedCategory.setValue(null);
                    if (listType.value !== "home" || galleries.value.length === 0) {
                      listType.setValue("home");
                      loadGalleries(0, "home", null);
                    }
                  }}
                />
                {GALLERY_CATEGORIES.map((cat) => (
                  <Button
                    key={cat.value}
                    title={selectedCategory.value === cat.value ? `✓ ${cat.label}` : cat.label}
                    action={() => {
                      if (listType.value !== "category" || selectedCategory.value !== cat.value || galleries.value.length === 0) {
                        selectedCategory.setValue(cat.value);
                        listType.setValue("category");
                        loadGalleries(0, "category", cat.value);
                      }
                    }}
                  />
                ))}
              </>
            ),
          }}
        >
          {[
            ["home", "推荐"],
            ["popular", "热门"],
          ].map(([type, label]) => {
            const active = listType.value === type;
            return (
              <Button
                key={type}
                buttonStyle="plain"
                frame={{ minHeight: 40 }}
                background={active ? {
                  style: GLASS_TOKENS.accent,
                  shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.control, style: "continuous" },
                } : undefined}
                shadow={active ? { color: "rgba(124,108,240,0.34)" as Color, radius: 7, y: 2 } : undefined}
                glassEffectTransition="materialize"
                action={() => {
                  if (listType.value === type && galleries.value.length > 0) return;
                  selectedCategory.setValue(null);
                  listType.setValue(type);
                  loadGalleries(0, type, null);
                }}
              >
                <Text
                  font="subheadline"
                  fontWeight={active ? "semibold" : "regular"}
                  foregroundStyle={active ? "white" : "label"}
                  padding={{ horizontal: 14, vertical: 8 }}
                >
                  {label}
                </Text>
              </Button>
            );
          })}
          <Button
            title={selectedCategory.value ? categoryTranslations[selectedCategory.value as any] || selectedCategory.value : "分类"}
            systemImage="square.grid.2x2"
            buttonStyle="plain"
            frame={{ minHeight: 40 }}
            padding={{ horizontal: 14, vertical: 8 }}
            action={() => categoryPickerShown.setValue(true)}
          />
          <Spacer />
          <GlassIconButton title="账号收藏" systemName="heart.circle" action={()=>void openAccountFavorites(hideAIContent)}/>
          <GlassIconButton
            title="刷新"
            systemName={loading.value ? "arrow.clockwise.circle.fill" : "arrow.clockwise"}
            action={() => loadGalleries(
               0,
               listType.value,
               listType.value === "category" ? selectedCategory.value : null,
               { forceRefresh: true },
             )}
          />
          {onExit ? <GlassIconButton title="退出" systemName="xmark.circle" action={onExit} /> : null}
        </HStack>

        <List
          listStyle="plain"
          listRowSpacing={10}
          listSectionSpacing={24}
          scrollContentBackground="hidden"
          listRowBackground={<></>}
          listRowSeparator="hidden"
          navigationTitle=""
          navigationBarTitleDisplayMode="inline"
          frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        >
          <Section>
            <Text
              font="caption"
              foregroundStyle={secondaryLabelColor()}
              frame={{ maxWidth: "infinity", alignment: "center" }}
              padding={{ vertical: 4 }}
              listRowBackground={<></>}
              listRowSeparator="hidden"
            >
              {api.exhentai ? "🧿 ExHentai 里站" : "🌐 E-Hentai 表站"}
            </Text>
            <GlassActionButton title="观看历史与搜索记录" systemImage="clock.arrow.circlepath" action={()=>void launchShelf()} />
            <HStack spacing={8} padding={{ vertical: 4 }} frame={{ maxWidth: "infinity", alignment: "leading" }} listRowBackground={<></>} listRowSeparator="hidden">
              <Button buttonStyle="plain" action={() => {
                Keyboard.hide();
                Navigation.present(<NavigationStack><FilterSheet initial={browseFilters.value} apply={applyBrowseFilters} /></NavigationStack>);
              }}>
                <HStack spacing={6} padding={{ horizontal: 10, vertical: 7 }} background={{ style: elevatedControlFill(), shape: "capsule" }}>
                  <Image systemName="line.3.horizontal.decrease.circle" foregroundStyle={GLASS_TOKENS.accent} />
                  <Text font="subheadline" fontWeight="semibold" foregroundStyle={GLASS_TOKENS.accent}>筛选</Text>
                </HStack>
              </Button>
              {hasFilters(browseFilters.value) ? (
                <Button buttonStyle="plain" action={() => applyBrowseFilters(emptyFilters())}>
                  <Text font="caption" foregroundStyle={GLASS_TOKENS.accent}>清除</Text>
                </Button>
              ) : null}
              <Text font="caption" foregroundStyle={secondaryLabelColor()} lineLimit={1}>
                第 {currentPage.value + 1} 页{hasFilters(browseFilters.value) ? " · " + summary(browseFilters.value) : ""}
              </Text>
              <Spacer />
              {savedBrowseSpot.value && savedBrowseSpot.value.page > currentPage.value && savedBrowseSpot.value.cursor ? (
                <Button buttonStyle="bordered" action={resumeBrowsePage}>
                  <Text font="caption" fontWeight="semibold">回到上次第 {savedBrowseSpot.value.page + 1} 页</Text>
                </Button>
              ) : currentPage.value > 0 ? (
                <Button buttonStyle="plain" action={() => loadGalleries(0, listType.value, listType.value === "category" ? selectedCategory.value : null, { forceRefresh: true })}>
                  <Text font="caption" foregroundStyle={GLASS_TOKENS.accent}>回第1页</Text>
                </Button>
              ) : null}
            </HStack>
            {renderPosterGrid(visibleGalleries, {
              keyPrefix: "browse",
              onLanguageDetected: handleLanguageDetected,
              onAppearItem: (_, index) => {
                for (let offset = 1; offset <= 4; offset++) {
                  const nextUrl = visibleGalleries[index + offset]?.thumbnailUrl;
                  if (nextUrl) requestThumbnailCache(nextUrl);
                }
                const remaining = visibleGalleries.length - index - 1;
                if (loading.value || visibleGalleries.length === 0) return;
                if (listType.value === "popular") {
                  if (remaining === 0) refreshPopularAtBottom();
                } else if (hasMore.value && remaining <= 6) {
                  loadGalleries(
                    currentPage.value + 1,
                    listType.value,
                    listType.value === "category" ? selectedCategory.value : null,
                  );
                }
              },
            })}
          </Section>
          { }
          {errorMsg.value ? (
            <Section>
              <GlassSurface>
                <VStack alignment="leading" spacing={8} padding={14} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                  <Text font="caption" foregroundStyle="red" multilineTextAlignment="leading">{errorMsg.value}</Text>
                  <GlassActionButton title="重试" systemImage="arrow.clockwise" action={() => loadGalleries(
               0,
               listType.value,
               listType.value === "category" ? selectedCategory.value : null,
               { forceRefresh: true },
             )} />
                </VStack>
              </GlassSurface>
            </Section>
          ) : null}

          {!loading.value && galleries.value.length === 0 && !errorMsg.value ? (
            <Section>
              <GlassListRow>
                <Text font="subheadline" foregroundStyle={secondaryLabelColor()} multilineTextAlignment="leading">暂无内容</Text>
              </GlassListRow>
            </Section>
          ) : null}
        </List>
      </VStack>
      {loading.value && galleries.value.length === 0 ? <LoadingRow /> : null}
    </ZStack>
  );
}


function SearchJumpBar({ page, pages, approximate, ready, onJump, estimated }: {
  estimated: boolean;
  page: number; pages: number; approximate: boolean; ready: boolean;
  onJump: (target: number, task: JumpTask) => Promise<void>;
}) {
  const input = useObservable("");
  const message = useObservable("");
  const busy = useObservable(false);
  const serial = useRef(0);
  useEffect(() => () => { serial.current++; }, []);
  const cancel = () => {
    serial.current++;
    busy.setValue(false);
    message.setValue("");
    Keyboard.hide();
  };
  const submit = async () => {
    if (!ready || busy.value) return;
    Keyboard.hide();
    const id = ++serial.current;
    const active = () => id === serial.current;
    try {
      const target = parsePageNumber(input.value, approximate ? Number.MAX_SAFE_INTEGER : pages);
      if (target !== page) {
        busy.setValue(true);
        message.setValue("正在直接请求第 " + (target + 1) + " 页…");
        await onJump(target, { active, progress: text => { if (active()) message.setValue(text); } });
      }
      if (active()) { message.setValue(""); input.setValue(""); }
    } catch (e: any) {
      if (active()) message.setValue(approximate && !busy.value ? "请输入正整数页码" : (e?.message || "跳页失败，请重试"));
    } finally {
      if (active()) busy.setValue(false);
    }
  };
  return (
    <VStack spacing={4} padding={{ horizontal: 12, vertical: 6 }} frame={{ maxWidth: "infinity" }}>
      <HStack spacing={8} frame={{ maxWidth: "infinity", minHeight: 42 }}>
        <Text font="subheadline" fontWeight="semibold" foregroundStyle={labelColor()} lineLimit={1}>
          {ready ? (estimated ? "约第 " : "第 ") + (page + 1) + " / " + (approximate ? "约" : "") + pages + " 页" : "搜索跳页"}
        </Text>
        <Spacer />
        {busy.value ? <Text font="caption">请求中…</Text> : (
          <HStack spacing={4} padding={{ horizontal: 9, vertical: 8 }}
            background={{ style: elevatedControlFill(), shape: { type: "rect", cornerRadius: 10, style: "continuous" } }}>
            <TextField title="页码" prompt="输入页码" value={input.value}
              onChanged={v => { input.setValue(v); message.setValue(""); }}
              onSubmit={() => { void submit(); }} textFieldStyle="plain" frame={{ width: 76 }} />
          </HStack>
        )}
        <Button buttonStyle="plain" disabled={!ready && !busy.value}
          action={() => { if (busy.value) cancel(); else void submit(); }}>
          <Text font="subheadline" fontWeight="semibold" foregroundStyle="#ffffff"
            padding={{ horizontal: 13, vertical: 10 }} lineLimit={1}
            background={{ style: busy.value ? "#b45309" : ready ? "#0064d8" : "#777780", shape: { type: "rect", cornerRadius: 10, style: "continuous" } }}>
            {busy.value ? "取消" : "直跳"}
          </Text>
        </Button>
      </HStack>
      <Text font="caption" foregroundStyle={secondaryLabelColor()}>{estimated ? "当前位置为估算值" : "远跳按图库编号估算"}</Text>
      {message.value ? <Text font="caption" foregroundStyle={secondaryLabelColor()}>{message.value}</Text> : null}
    </VStack>
  );
}



type FlowState = {
  start:number; end:number; approx:boolean; pages:Map<number,number>;
  visible:Set<number>; busy:boolean; ended:boolean; error:string; timer:any;
};
function freshFlow(page:number,approx:boolean,items:EHGalleryListItem[]):FlowState {
  return {start:page,end:page,approx,pages:new Map(items.map(g=>[g.gid,page] as [number,number])),
    visible:new Set(),busy:false,ended:false,error:"",timer:null};
}
function useSearchFlow(ctx:{
  exact:{current:Map<number,EHGallerySearchPage>}; nearby:{current:Map<number,EHGallerySearchPage>};
  query:{current:string}; filters:{current:Filters}; seq:{current:number};
  list:{value:EHGalleryListItem[];setValue:(v:EHGalleryListItem[])=>void};
  page:{value:number;setValue:(v:number)=>void};
  hide:boolean;remember:(page:number,approx:boolean)=>void;
}) {
  const state=useRef(freshFlow(0,false,[]));
  const alive=useRef(true);
  const tick=useObservable(0);
  void tick.value;
  const redraw=()=>tick.setValue(tick.value+1);
  useEffect(()=>{alive.current=true;return ()=>{alive.current=false;clearTimeout(state.current.timer)}},[]);
  const begin=(page:number,approx:boolean,items:EHGalleryListItem[])=>{
    clearTimeout(state.current.timer);
    state.current=freshFlow(page,approx,items);
    ctx.list.setValue(items);
    redraw();
  };
  const s=state.current;
  const current=()=>alive.current && s===state.current;
  const map=s.approx?ctx.nearby.current:ctx.exact.current;
  const track=()=>{
    clearTimeout(s.timer);
    s.timer=setTimeout(()=>{
      if(!current()||!s.visible.size)return;
      let first=Infinity;
      for(const gid of s.visible) first=Math.min(first,s.pages.get(gid)??Infinity);
      if(Number.isFinite(first)&&first!==ctx.page.value){
        ctx.page.setValue(first);
        ctx.remember(first,s.approx);
      }
    },60);
  };
  const more=async()=>{
    if(!current()||s.busy||s.ended)return;
    const seq=ctx.seq.current;
    const valid=()=>current()&&seq===ctx.seq.current;
    s.busy=true;s.error="";redraw();
    try{
      for(let pass=0;pass<4;pass++){
        const tail=map.get(s.end);
        const cursor=tail?.nextCursor;
        if(!cursor){s.ended=true;break}
        const target=s.end+1;
        let page=map.get(target);
        if(!page || (s.approx && page.items[0]?.gid>=cursor)){
          const data=await fetchResults(ctx.query.current,ctx.filters.current,cursor);
          if(!valid())return;
          if(!data.items.length){s.ended=true;break}
          if(!data.items.some(i=>i.gid<cursor&&!s.pages.has(i.gid)))throw new Error("未得到新作品");
          page=cacheSearchBatch(map,target,{...data,totalCount:tail!.totalCount,totalIsApproximate:tail!.totalIsApproximate});
        }
        const added=page.items.filter(item=>{
          if(s.pages.has(item.gid))return false;
          s.pages.set(item.gid,target);return true;
        });
        s.end=target;
        if(!page.nextCursor||page.nextCursor>=cursor)s.ended=true;
        if(added.length)ctx.list.setValue([...ctx.list.value,...added]);
        if(s.ended||added.some(g=>!ctx.hide||!g.isAI))break;
        if(pass===3)s.error="连续多页没有可见作品";
      }
    }catch(e:any){if(valid())s.error=e?.message||"网络请求失败"}
    finally{s.busy=false;if(current())redraw()}
  };
  const appear=(gid:number,nearEnd:boolean)=>{
    if(!current())return;
    s.visible.add(gid);track();
    if(nearEnd&&s.pages.get(gid)===s.end&&!s.error)void more();
  };
  const disappear=(gid:number)=>{if(current()){s.visible.delete(gid);track()}};
  return {begin,appear,disappear,more,start:s.start,end:s.end,busy:s.busy,error:s.error,
    done:s.ended||!map.get(s.end)?.nextCursor};
}


type SearchSpot = {
  q:string; filters:Filters; page:number; approx:boolean;
  first:EHGallerySearchPage; hit:EHGallerySearchPage;
  previous?:EHGallerySearchPage; prevApprox:boolean;
};
function searchScope() {
  const c = loadConfig();
  const cookie = loadAccountCookie() || c.cookie || "";
  const user = cookie.match(/(?:^|;\s*)ipb_member_id=(\d+)/)?.[1] || "guest";
  return "seh151_" + (user !== "guest" && (!c.siteChosen140 || c.exhentai) ? "ex_" : "eh_") + user;
}
function readSpots(scope:string):SearchSpot[] {
  try {
    const data = JSON.parse((Storage.get(scope) as string) || "[]");
    return data.filter((v:SearchSpot)=>v?.first?.items?.length && v?.hit?.items?.length &&
      Array.isArray(v.filters?.categories) && Array.isArray(v.filters?.rules) && Number.isInteger(v.page) && v.page>=0);
  } catch {return []}
}
function recordSpot(scope:string,spot:SearchSpot) {
  const key=(x:SearchSpot)=>JSON.stringify([x.q,x.filters]);
  const list=[spot,...readSpots(scope).filter(v=>key(v)!==key(spot))].slice(0,25);
  Storage.set(scope,JSON.stringify(list));
  return list;
}
function spotTitle(s:SearchSpot){
  return (s.approx?"约":"")+"第 "+(s.page+1)+" 页 · "+[displayQuery(s.q),summary(s.filters)].filter(Boolean).join(" · ");
}
function restoreMaps(s:SearchSpot){
  const exact=new Map<number,EHGallerySearchPage>([[0,s.first]]);
  const near=new Map<number,EHGallerySearchPage>();
  if(s.page>0 && s.previous)(s.prevApprox?near:exact).set(s.page-1,s.previous);
  (s.approx?near:exact).set(s.page,s.hit);
  return {exact,near};
}


function FilterBar({value,apply,spots,restore,clear}: {value: Filters; apply:(f:Filters)=>void; spots:SearchSpot[]; restore:(s:SearchSpot)=>void; clear:()=>void}) {
  const active=hasFilters(value);
  return <HStack padding={{horizontal:14, vertical:3}} spacing={8} frame={{maxWidth:"infinity"}}>
    <Button buttonStyle="plain" action={() => {
      Keyboard.hide();
      Navigation.present(<NavigationStack><FilterSheet initial={value} apply={apply}/></NavigationStack>);
    }}>
      <HStack spacing={6} padding={{horizontal:10,vertical:8}}
        background={{style:elevatedControlFill(),shape:"capsule"}}>
        <Image systemName="line.3.horizontal.decrease.circle" foregroundStyle={GLASS_TOKENS.accent}/>
        <Text font="subheadline" fontWeight="semibold" foregroundStyle={GLASS_TOKENS.accent}>筛选</Text>
      </HStack>
    </Button>
    <Text font="caption" foregroundStyle={secondaryLabelColor()} lineLimit={1}
      frame={{maxWidth:"infinity",alignment:"leading"}}>{active ? summary(value) : "分类、语言和内容标签"}</Text>
    {spots.length ? <Menu buttonStyle="plain" label={<Text font="subheadline" foregroundStyle={GLASS_TOKENS.accent} padding={{vertical:8}}>已保存({spots.length})</Text>}>
      {spots.map((s,i)=><Button key={String(i)} title={spotTitle(s)} action={()=>restore(s)} />)}
      <Button title="清空已保存的页码记录" action={clear} />
    </Menu> : null}
    {active ? <Button buttonStyle="plain" action={()=>apply(emptyFilters())}>
      <Text font="subheadline" foregroundStyle={GLASS_TOKENS.accent} padding={{vertical:8}}>清除</Text>
    </Button> : null}
  </HStack>;
}

function FilterSheet({initial,apply}: {initial:Filters;apply:(f:Filters)=>void}) {
  const dismiss=Navigation.useDismiss();
  const draft=useObservable<Filters>(initial);
  const ns=useObservable("");
  const term=useObservable("");
  const page=useObservable(0);
  const rows=findTags(ns.value,term.value);
  const size=16;
  const offset=page.value*size;
  const choose=(group:string)=>{ns.setValue(group);page.setValue(0);};
  const reset=()=>{draft.setValue(emptyFilters());term.setValue("");choose("");};
  const toggleCat=(k: EHCategory)=>{
    const f=draft.value;
    const categories=f.categories.includes(k) ? f.categories.filter(x=>x!==k) : [...f.categories,k];
    draft.setValue({...f,categories});
  };
  const ruleButton=(group:string,name:string,exclude:boolean)=>{
    const selected=draft.value.rules.some(r=>r.ns===group && r.name===name && r.exclude===exclude);
    const color:Color=exclude ? "#c34839" : "#1265bb";
    return <Button buttonStyle="plain" action={()=>draft.setValue(toggleRule(draft.value,{ns:group,name,exclude}))}>
      <Text font="caption" fontWeight="semibold" foregroundStyle={selected ? "#ffffff" : labelColor()}
        padding={{horizontal:10,vertical:10}}
        background={{style:selected ? color : elevatedControlFill(),shape:"capsule"}}>{exclude ? "排除" : "包含"}</Text>
    </Button>;
  };
  return <VStack spacing={6} navigationTitle="筛选作品" navigationBarTitleDisplayMode="inline" frame={{maxWidth:"infinity",maxHeight:"infinity"}}>
    <HStack spacing={12} padding={{horizontal:16,vertical:4}}>
      <Button buttonStyle="plain" action={dismiss}><Text foregroundStyle={secondaryLabelColor()}>取消</Text></Button>
      <Spacer/>
      <Button buttonStyle="plain" action={reset}><Text foregroundStyle={GLASS_TOKENS.accent}>重置</Text></Button>
      <Button buttonStyle="plain" action={()=>{Keyboard.hide();dismiss();apply(draft.value);}}>
        <Text fontWeight="semibold" foregroundStyle="#ffffff" padding={{horizontal:18,vertical:9}}
          background={{style:"#1265bb",shape:"capsule"}}>应用</Text>
      </Button>
    </HStack>
    <List listStyle="plain" listRowSpacing={5}>
      <Section>
        <ShelfHeader title="作品分类" caption="可多选，匹配任一类。留空则不限分类。"/>
        {[0,2,4,6,8].map(i=><HStack spacing={8} key={"cats"+i}>
          {categoryKeys.slice(i,i+2).map(k=>{
            const selected=draft.value.categories.includes(k);
            return <Button key={k} buttonStyle="plain" action={()=>toggleCat(k)} frame={{maxWidth:"infinity"}}>
              <Text font="subheadline" fontWeight="medium" foregroundStyle={selected ? "#ffffff" : labelColor()}
                padding={{vertical:9}} frame={{maxWidth:"infinity"}}
                background={{style:selected ? "#1265bb" : elevatedControlFill(),shape:{type:"rect",cornerRadius:10,style:"continuous"}}}>
                {(selected ? "✓ " : "")+categoryName(k)}
              </Text>
            </Button>;
          })}
        </HStack>)}
      </Section>
      {draft.value.rules.length ? <Section>
        <ShelfHeader title="已选标签" caption="点按移除。多个包含条件须同时满足。"/>
        {draft.value.rules.map(r=><Button key={r.ns+":"+r.name} buttonStyle="plain" action={()=>draft.setValue(toggleRule(draft.value,r))}>
          <HStack spacing={8}>
            <Text font="caption" foregroundStyle={r.exclude ? "#d95345" : GLASS_TOKENS.accent}>{r.exclude?"排除":"包含"}</Text>
            <Text font="subheadline">{groupName(r.ns)+" · "+tagLabel(r.ns,r.name)}</Text><Spacer/>
            <Image systemName="xmark.circle" foregroundStyle={secondaryLabelColor()}/>
          </HStack>
        </Button>)}
      </Section> : null}
      <Section>
        <ShelfHeader title="内容标签" caption="可按中文或原名查找。再次点按同一条件即可取消。"/>
        <HStack spacing={6}>
          <Text font="subheadline">标签分组</Text><Spacer/>
          <SettingsMenu title={ns.value ? groupName(ns.value) : "全部分组"} systemImage="chevron.down">
            <Button title="全部分组" action={()=>choose("")}/>
            {groups.map(g=><Button key={g} title={(ns.value===g?"✓ ":"")+groupName(g)} action={()=>choose(g)}/>)}
          </SettingsMenu>
        </HStack>
        <HStack spacing={6}>
          <Image systemName="magnifyingglass" foregroundStyle={secondaryLabelColor()}/>
          <TextField title="查找标签" prompt="如 中文、全彩、条漫" value={term.value} textFieldStyle="plain"
            onChanged={v=>{term.setValue(v);page.setValue(0);}} onSubmit={()=>Keyboard.hide()} frame={{maxWidth:"infinity"}}/>
          {term.value ? <Button buttonStyle="plain" action={()=>{term.setValue("");page.setValue(0);}}>
            <Image systemName="xmark.circle.fill" foregroundStyle={secondaryLabelColor()}/>
          </Button> : null}
        </HStack>
        <HStack>
          <Text font="caption" foregroundStyle={secondaryLabelColor()}>{!ns.value && !term.value.trim() ? "常用标签" : rows.length ? (offset+1)+"–"+Math.min(offset+size,rows.length)+" / "+rows.length : "未找到标签，试试原名或切换分组"}</Text>
          <Spacer/>
          {offset>0 ? <Button title="上一组" buttonStyle="plain" action={()=>page.setValue(page.value-1)}/> : null}
          {offset+size<rows.length ? <Button title="下一组" buttonStyle="plain" action={()=>page.setValue(page.value+1)}/> : null}
        </HStack>
        {rows.slice(offset,offset+size).map(t=><HStack key={t.ns+":"+t.name} spacing={6}>
          <VStack alignment="leading" spacing={3} frame={{maxWidth:"infinity",alignment:"leading"}}>
            <Text font="subheadline" fontWeight="medium" lineLimit={2}>{tagLabel(t.ns,t.name)}</Text>
            <Text font="caption2" foregroundStyle={secondaryLabelColor()} lineLimit={2}>{groupName(t.ns)+" · "+t.name}</Text>
          </VStack>
          {ruleButton(t.ns,t.name,false)}{ruleButton(t.ns,t.name,true)}
        </HStack>)}
        <Text font="caption2" foregroundStyle={secondaryLabelColor()}>离线词库 · {tagCount} 条 · EhTagTranslation/Database v7.30755.1 · CC BY-NC-SA 3.0 CN</Text>
      </Section>
    </List>
  </VStack>;
}


function SearchView({
  hideAIContent = false,
}: {
  hideAIContent?: boolean;
}) {
  
  const appearanceTick = useObservable(0);
  useEffect(() => {
    const listener = (v: number) => appearanceTick.setValue(v);
    appearanceSubscribers.add(listener);
    return () => {
      appearanceSubscribers.delete(listener);
    };
  }, []);
  void appearanceTick.value;
  const keyword = useObservable("");
  const results = useObservable<EHGalleryListItem[]>([]);
  const loading = useObservable(false);
  const errorMsg = useObservable("");
  const currentPage = useObservable(0);
  const totalCount = useObservable(0);
  const totalIsApproximate = useObservable(false);
  const pageCache = useRef(new Map<number, EHGallerySearchPage>());
  const searchRequestSeq = useRef(0);
  const activeQuery = useRef("");
  const filterRef = useRef<Filters>(emptyFilters());
  const filters = useObservable<Filters>(emptyFilters());
  const nearby = useRef(new Map<number, EHGallerySearchPage>());
  const estimated = useObservable(false);
  const shownCache = estimated.value ? nearby.current : pageCache.current;
  const scope=searchScope();
  const spots=useObservable<SearchSpot[]>(()=>readSpots(scope));
  const remember=(page:number,approx:boolean)=>{
    const first=pageCache.current.get(0),hit=(approx?nearby.current:pageCache.current).get(page);
    if(!first?.items.length||!hit?.items.length||scope!==searchScope())return;
    const previous=pageCache.current.get(page-1)||nearby.current.get(page-1);
    try{spots.setValue(recordSpot(scope,{q:activeQuery.current,filters:filterRef.current,page,approx,first,hit,previous,prevApprox:!pageCache.current.has(page-1)}))}
    catch{errorMsg.setValue("保存进度失败，请检查可用空间")}
  };
  const feed=useSearchFlow({exact:pageCache,nearby,query:activeQuery,filters:filterRef,seq:searchRequestSeq,list:results,page:currentPage,hide:hideAIContent,remember});
  const restore=(s:SearchSpot,promote=true)=>{
    searchRequestSeq.current++;
    const maps=restoreMaps(s);
    pageCache.current=maps.exact;nearby.current=maps.near;
    activeQuery.current=s.q;keyword.setValue(s.q);
    filterRef.current=s.filters;filters.setValue(s.filters);
    loading.setValue(false);errorMsg.setValue("");
    estimated.setValue(s.approx);
    currentPage.setValue(s.page);
    totalCount.setValue(s.first.totalCount);
    totalIsApproximate.setValue(s.first.totalIsApproximate);
    feed.begin(s.page,s.approx,s.hit.items);
    resultsListIdentity.setValue(resultsListIdentity.value+1);
    if(promote)remember(s.page,s.approx);
  };
  const clearSpots=()=>{Storage.set(scope,"[]");spots.setValue([])};


  const jumpSearch = async (target: number, task: JumpTask) => {
    const seq = searchRequestSeq.current;
    const active = () => task.active() && seq === searchRequestSeq.current;
    const q = activeQuery.current;
    if ((!q && !hasFilters(filterRef.current)) || loading.value) return;
    const useNearby = await quickResults(target, {active, progress: task.progress}, pageCache.current, nearby.current, q, filterRef.current);
    if (!active()) return;
    const hit = (useNearby ? nearby.current : pageCache.current).get(target);
    if (!hit) throw new Error("目标结果不可用，请重新搜索");
    ++searchRequestSeq.current;
    estimated.setValue(useNearby);
    feed.begin(target,useNearby,hit.items);
    currentPage.setValue(target);
    remember(target,useNearby);
    errorMsg.setValue("");
    resultsListIdentity.setValue(resultsListIdentity.value + 1);
  };
  const movePage = (target: number) => {
    if (!estimated.value && (pageCache.current.has(target) || pageCache.current.has(target-1))) { void doSearch(target, undefined, true); return; }
    const seq = ++searchRequestSeq.current;
    const active = () => seq === searchRequestSeq.current;
    void jumpSearch(target, {active, progress: () => {}}).catch(e => {
      if (active()) errorMsg.setValue(e?.message || "翻页失败");
    });
  };
  const resultsListIdentity = useObservable(0);
  
  const history = useObservable<string[]>(() => loadSearchHistory());
  const visibleResults = hideAIContent ? results.value.filter((item) => !item.isAI) : results.value;

  
  const restoredScope=useRef("");
  useEffect(()=>{
    if(restoredScope.current!==scope){
      restoredScope.current=scope;
      const saved=readSpots(scope);spots.setValue(saved);
      if(saved.length)restore(saved[0],false);
    }
    return ()=>{searchRequestSeq.current++};
  },[scope]);
  const resetSearch = () => {
    Keyboard.hide();
    keyword.setValue("");
    filterRef.current = emptyFilters();
    filters.setValue(filterRef.current);
    loading.setValue(false);
    feed.begin(0,false,[]);
    errorMsg.setValue("");
    currentPage.setValue(0);
    totalCount.setValue(0);
    totalIsApproximate.setValue(false);
    nearby.current = new Map<number, EHGallerySearchPage>();
    estimated.setValue(false);
    pageCache.current = new Map<number, EHGallerySearchPage>();
    resultsListIdentity.setValue(resultsListIdentity.value + 1);
    searchRequestSeq.current += 1;
  };

  const doSearch = async (page: number = 0, kw?: string, shouldScrollToTop: boolean = false) => {
    const q = (kw ?? (pageCache.current.size ? activeQuery.current : keyword.value)).trim();
    if (page === 0) activeQuery.current = q;
    const criteria = filterRef.current;
    if (!q && !hasFilters(criteria)) return;
    Keyboard.hide();
    const requestSeq = ++searchRequestSeq.current;
    const cached = pageCache.current.get(page);
    if (cached) {
      estimated.setValue(false);
      feed.begin(page,false,cached.items);
      if (totalCount.value !== cached.totalCount) totalCount.setValue(cached.totalCount);
      if (totalIsApproximate.value !== cached.totalIsApproximate) totalIsApproximate.setValue(cached.totalIsApproximate);
      currentPage.setValue(page);
      remember(page,false);
      errorMsg.setValue("");
      if (shouldScrollToTop) resultsListIdentity.setValue(resultsListIdentity.value + 1);
      return;
    }
    const previousPage = page > 0 ? pageCache.current.get(page - 1) : undefined;
    if (page > 0 && !previousPage?.nextCursor) return;
    loading.setValue(true);
    errorMsg.setValue("");
    try {
      const batch = await fetchResults(q, criteria, previousPage?.nextCursor);
      if (requestSeq !== searchRequestSeq.current) return;
      const response = page === 0 ? seedResults(pageCache.current, q, batch, criteria) : cacheSearchBatch(pageCache.current, page, batch);
      feed.begin(page,false,response.items);
      if (totalCount.value !== response.totalCount) totalCount.setValue(response.totalCount);
      if (totalIsApproximate.value !== response.totalIsApproximate) totalIsApproximate.setValue(response.totalIsApproximate);
      currentPage.setValue(page);
      remember(page,false);
      if (page === 0 && q) history.setValue(addSearchHistory(q));
      if (shouldScrollToTop) resultsListIdentity.setValue(resultsListIdentity.value + 1);
    } catch (e: any) {
      if (requestSeq === searchRequestSeq.current) errorMsg.setValue(e.message || "搜索失败");
    } finally {
      if (requestSeq === searchRequestSeq.current) loading.setValue(false);
    }
  };

  const applyFilters = (value: Filters) => {
    const q = keyword.value.trim();
    const hit = readSpots(scope).find((s) => s.q === q && JSON.stringify(s.filters) === JSON.stringify(value));
    if (hit && hit.page > 0) {
      restore(hit, true);
      return;
    }
    filterRef.current = value;
    filters.setValue(value);
    ++searchRequestSeq.current;
    currentPage.setValue(0);
    feed.begin(0,false,[]);
    errorMsg.setValue("");
    totalCount.setValue(0);
    totalIsApproximate.setValue(false);
    nearby.current = new Map<number, EHGallerySearchPage>();
    pageCache.current = new Map<number, EHGallerySearchPage>();
    estimated.setValue(false);
    loading.setValue(false);
    doSearch(0, q, true);
  };

  const startSearch = (kw?: string) => {
    const next = (kw ?? keyword.value).trim();
    if (!next && !hasFilters(filterRef.current)) return;
    const hit = readSpots(scope).find((s) => s.q === next && JSON.stringify(s.filters) === JSON.stringify(filterRef.current));
    if (hit && hit.page > 0) {
      restore(hit, true);
      return;
    }
    nearby.current = new Map<number, EHGallerySearchPage>();
    estimated.setValue(false);
    pageCache.current = new Map<number, EHGallerySearchPage>();
    currentPage.setValue(0);
    feed.begin(0,false,[]);
    doSearch(0, next, true);
  };

  
  const handleLanguageDetected = (gid: number, language: string) => {
    results.setValue(
      results.value.map((it) =>
        it.gid === gid && !it.language ? { ...it, language } : it
      )
    );
  };

  return (
    <ZStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <PageBackground />
      <VStack spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>

        { }
        <HStack
          spacing={8}
          padding={{ horizontal: 12, vertical: 8 }}
          frame={{ maxWidth: "infinity", alignment: "leading" }}
          background={{ style: controlFill("rgba(255,255,255,0.72)", "rgba(120,120,128,0.30)"), shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.content, style: "continuous" } }}
          shadow={{ color: glassShadowColor("navigation"), radius: 12, y: 5 }}
        >
          <Button
            buttonStyle="plain"
            frame={{ minHeight: 46 }}
            background={{ style: elevatedControlFill(), shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.control, style: "continuous" } }}
      shadow={elevatedControlShadow()}
            
            action={resetSearch}
          >
            <HStack spacing={6} padding={{ horizontal: 14, vertical: 10 }} frame={{ minHeight: 46 }}>
              <Image systemName="chevron.left" font="caption" foregroundStyle={labelColor()} />
              <Text font="subheadline" fontWeight="semibold" foregroundStyle={labelColor()}>返回</Text>
            </HStack>
          </Button>
          <HStack
            spacing={8}
            padding={{ horizontal: 12, vertical: 2 }}
            frame={{ maxWidth: "infinity", minHeight: 46 }}
            background={{ style: controlFill("rgba(255,255,255,0.72)", "rgba(120,120,128,0.18)"), shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.control, style: "continuous" } }}
      shadow={{ color: glassShadowColor("content"), radius: 8, y: 3 }}
          >
            <Image systemName="magnifyingglass" font="caption" foregroundStyle={secondaryLabelColor()} />
            <TextField
              title="关键词"
              value={keyword.value}
              onChanged={(v) => keyword.setValue(v)}
              prompt="输入标题、作者或标签"
              onSubmit={() => startSearch()}
              textFieldStyle="plain"
              frame={{ maxWidth: "infinity" }}
            />
          </HStack>
          <Button
            action={() => startSearch()}
            disabled={loading.value || (!keyword.value.trim() && !hasFilters(filters.value))}
            buttonStyle="plain"
            frame={{ minHeight: 46 }}
            background={{ style: elevatedControlFill(), shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.control, style: "continuous" } }}
      shadow={elevatedControlShadow()}
            
          >
            <HStack spacing={6} padding={{ horizontal: 14, vertical: 10 }} frame={{ minHeight: 46 }}>
              <Image systemName="arrow.right" font="caption" foregroundStyle={labelColor()} />
              <Text font="subheadline" fontWeight="semibold" foregroundStyle={labelColor()}>搜索</Text>
            </HStack>
          </Button>
        </HStack>

        <FilterBar value={filters.value} apply={applyFilters} spots={spots.value} restore={restore} clear={clearSpots}/>
        <SearchJumpBar key={`jump-${searchRequestSeq.current}`}
          page={currentPage.value}
          pages={Math.max(currentPage.value + (shownCache.get(currentPage.value)?.nextCursor ? 2 : 1), Math.ceil(totalCount.value / 20))}
          approximate={totalIsApproximate.value || (!!shownCache.get(currentPage.value)?.nextCursor && totalCount.value <= (currentPage.value + 1) * 20)}
          ready={!loading.value && results.value.length > 0 && shownCache.has(currentPage.value)}
          estimated={estimated.value} onJump={jumpSearch} />

        {!loading.value && results.value.length === 0 ? (
          <HStack spacing={0} padding={{ horizontal: 16, vertical: 6 }} frame={{ maxWidth: "infinity" }} alignment="center">
            <ZStack frame={{ maxWidth: "infinity", alignment: "leading" }}>
              <Text font="caption" foregroundStyle={tertiaryLabelColor()}>
                {hasFilters(filters.value) ? "无匹配结果" : "输入关键词搜索"}
              </Text>
            </ZStack>
            <ZStack frame={{ maxWidth: "infinity", alignment: "center" }}>
              <Text font="caption" foregroundStyle={secondaryLabelColor()}>
                {api.exhentai ? "🧿 ExHentai 里站" : "🌐 E-Hentai 表站"}
              </Text>
            </ZStack>
            <ZStack frame={{ maxWidth: "infinity", alignment: "trailing" }}>
              {history.value.length > 0 ? (
                <Button
                  buttonStyle="plain"
                  background={{ style: elevatedControlFill(), shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.control, style: "continuous" } }}
                  shadow={elevatedControlShadow()}
                  action={() => history.setValue(clearSearchHistory())}
                >
                  <HStack spacing={4} padding={{ horizontal: 12, vertical: 8 }}>
                    <Image systemName="trash" font="caption" foregroundStyle={labelColor()} />
                    <Text font="subheadline" fontWeight="semibold" foregroundStyle={labelColor()}>全部删除</Text>
                  </HStack>
                </Button>
              ) : null}
            </ZStack>
          </HStack>
        ) : null}

        <List
          key={`search-results-list-${resultsListIdentity.value}`}
          listStyle="plain"
          listRowSpacing={10}
          listSectionSpacing={24}
          scrollContentBackground="hidden"
          listRowBackground={<></>}
          listRowSeparator="hidden"
          navigationTitle="搜索作品"
          navigationBarTitleDisplayMode="inline"
          frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        >
          {!loading.value && results.value.length === 0 && history.value.length > 0 ? (
            <Section>
              <ZStack
                frame={{ maxWidth: "infinity", alignment: "leading" }}
                listRowBackground={<></>}
                listRowSeparator="hidden"
              >
                <VStack spacing={4} frame={{ maxWidth: "infinity" }}>
                  {history.value.map((h) => (
                    <HStack key={h} spacing={8} frame={{ maxWidth: "infinity" }} alignment="center">
                      <Button
                        buttonStyle="plain"
                        frame={{ maxWidth: "infinity" }}
                        action={() => {
                          keyword.setValue(h);
                          startSearch(h);
                        }}
                      >
                        <HStack spacing={8} padding={{ horizontal: 4, vertical: 2 }} frame={{ maxWidth: "infinity" }} alignment="center">
                          <Image systemName="clock.arrow.circlepath" font="caption" foregroundStyle={secondaryLabelColor()} />
                          <Text font="subheadline" foregroundStyle={labelColor()} lineLimit={1} multilineTextAlignment="leading" frame={{ maxWidth: "infinity", alignment: "leading" }}>
                            {h}
                          </Text>
                        </HStack>
                      </Button>
                      <Button
                        buttonStyle="plain"
                        frame={{ width: 36, height: 36 }}
                        action={() => history.setValue(removeSearchHistory(h))}
                      >
                        <Image systemName="xmark.circle.fill" font="subheadline" foregroundStyle={tertiaryLabelColor()} />
                      </Button>
                    </HStack>
                  ))}
                </VStack>
              </ZStack>
            </Section>
          ) : null}

          { }
          {errorMsg.value ? (
            <Section>
              <GlassSurface>
                <VStack alignment="leading" spacing={8} padding={14} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                  <Text font="caption" foregroundStyle="red" multilineTextAlignment="leading">{errorMsg.value}</Text>
                  <GlassActionButton title="重试" systemImage="arrow.clockwise" action={() => doSearch(currentPage.value)} />
                </VStack>
              </GlassSurface>
            </Section>
          ) : null}

          { }
          {results.value.length > 0 ? (
            <Section>
              <ZStack
                frame={{ maxWidth: "infinity", alignment: "center" }}
                listRowBackground={<></>}
                listRowSeparator="hidden"
              >
                <Text
                  font="caption"
                  foregroundStyle={secondaryLabelColor()}
                  frame={{ maxWidth: "infinity", alignment: "center" }}
                  padding={{ vertical: 4 }}
                >
                  {api.exhentai ? "🧿 ExHentai 里站" : "🌐 E-Hentai 表站"}
                  {` · 已找到 ${totalIsApproximate.value ? "约 " : ""}${totalCount.value.toLocaleString()} 条结果`}
                </Text>
              </ZStack>
              {feed.start>0 ? <HStack spacing={12} padding={{vertical:6}}>
                <Button buttonStyle="plain" action={()=>movePage(feed.start-1)}>
                  <Text font="subheadline" foregroundStyle={GLASS_TOKENS.accent}>↑ 上一页（第 {feed.start} 页）</Text>
                </Button>
                <Spacer />
                <Button buttonStyle="plain" action={()=>movePage(0)}>
                  <Text font="subheadline" foregroundStyle={GLASS_TOKENS.accent}>回到第 1 页</Text>
                </Button>
              </HStack> : null}
              {renderPosterGrid(visibleResults, {
                keyPrefix: "search",
                onLanguageDetected: handleLanguageDetected,
                onAppearItem: (item, index) => feed.appear(item.gid, index >= visibleResults.length - 6),
                onDisappearItem: (item) => feed.disappear(item.gid),
              })}
              <HStack key={"tail-"+feed.end} frame={{maxWidth:"infinity",alignment:"center"}} padding={{vertical:12}}
                onAppear={()=>{if(!feed.done&&!feed.error&&!feed.busy)void feed.more()}}>
                {feed.error ? <Button buttonStyle="plain" action={()=>void feed.more()}>
                  <Text foregroundStyle={GLASS_TOKENS.accent}>{feed.error} · 点击重试</Text>
                </Button> : <Text font="caption" foregroundStyle={secondaryLabelColor()}>
                  {feed.done?"已到末页":feed.busy?"正在加载第 "+(feed.end+2)+" 页…":"继续上滑浏览"}
                </Text>}
              </HStack>
            </Section>
          ) : null}

        </List>
      </VStack>
      {loading.value && results.value.length === 0 ? <LoadingRow /> : null}
    </ZStack>
  );
}



function tagScope(){ return searchScope()+"_tag_"+(api.exhentai?"ex":"eh") }
function TagSearchPage({ query }: { query: string }) {
  const hideAIContent = loadConfig().hideAIContent;
  
  const appearanceTick = useObservable(0);
  useEffect(() => {
    const listener = (v: number) => appearanceTick.setValue(v);
    appearanceSubscribers.add(listener);
    return () => {
      appearanceSubscribers.delete(listener);
    };
  }, []);
  void appearanceTick.value;

  const closeTag = Navigation.useDismiss();
  const closing=useRef(false);
  const dismiss=()=>{if(closing.current)return;closing.current=true;searchRequestSeq.current++;closeTag()};
  const keyword = useObservable(query);
  const results = useObservable<EHGalleryListItem[]>([]);
  const loading = useObservable(true);
  const errorMsg = useObservable("");
  const currentPage = useObservable(0);
  const totalCount = useObservable(0);
  const totalIsApproximate = useObservable(false);
  const pageCache = useRef(new Map<number, EHGallerySearchPage>());
  const searchRequestSeq = useRef(0);
  const activeQuery = useRef("");
  const filterRef = useRef<Filters>(emptyFilters());
  const filters = useObservable<Filters>(emptyFilters());
  const nearby = useRef(new Map<number, EHGallerySearchPage>());
  const estimated = useObservable(false);
  const shownCache = estimated.value ? nearby.current : pageCache.current;
  const scope=tagScope();
  const spots=useObservable<SearchSpot[]>(()=>readSpots(scope));
  const remember=(page:number,approx:boolean)=>{
    const first=pageCache.current.get(0),hit=(approx?nearby.current:pageCache.current).get(page);
    if(!first?.items.length||!hit?.items.length||scope!==tagScope())return;
    const previous=pageCache.current.get(page-1)||nearby.current.get(page-1);
    try{spots.setValue(recordSpot(scope,{q:activeQuery.current,filters:filterRef.current,page,approx,first,hit,previous,prevApprox:!pageCache.current.has(page-1)}))}
    catch{errorMsg.setValue("保存进度失败，请检查可用空间")}
  };
  const feed=useSearchFlow({exact:pageCache,nearby,query:activeQuery,filters:filterRef,seq:searchRequestSeq,list:results,page:currentPage,hide:hideAIContent,remember});
  const restore=(s:SearchSpot,promote=true)=>{
    searchRequestSeq.current++;
    const maps=restoreMaps(s);
    pageCache.current=maps.exact;nearby.current=maps.near;
    activeQuery.current=s.q;keyword.setValue(s.q);
    filterRef.current=s.filters;filters.setValue(s.filters);
    loading.setValue(false);errorMsg.setValue("");
    estimated.setValue(s.approx);
    currentPage.setValue(s.page);
    totalCount.setValue(s.first.totalCount);
    totalIsApproximate.setValue(s.first.totalIsApproximate);
    feed.begin(s.page,s.approx,s.hit.items);
    resultsListIdentity.setValue(resultsListIdentity.value+1);
    if(promote)remember(s.page,s.approx);
  };
  const clearSpots=()=>{Storage.set(scope,"[]");spots.setValue([])};


  const jumpSearch = async (target: number, task: JumpTask) => {
    const seq = searchRequestSeq.current;
    const active = () => task.active() && seq === searchRequestSeq.current;
    const q = activeQuery.current;
    if ((!q && !hasFilters(filterRef.current)) || loading.value) return;
    const useNearby = await quickResults(target, {active, progress: task.progress}, pageCache.current, nearby.current, q, filterRef.current);
    if (!active()) return;
    const hit = (useNearby ? nearby.current : pageCache.current).get(target);
    if (!hit) throw new Error("目标结果不可用，请重新搜索");
    ++searchRequestSeq.current;
    estimated.setValue(useNearby);
    feed.begin(target,useNearby,hit.items);
    currentPage.setValue(target);
    remember(target,useNearby);
    errorMsg.setValue("");
    resultsListIdentity.setValue(resultsListIdentity.value + 1);
  };
  const movePage = (target: number) => {
    if (!estimated.value && (pageCache.current.has(target) || pageCache.current.has(target-1))) { void doSearch(target, undefined, true); return; }
    const seq = ++searchRequestSeq.current;
    const active = () => seq === searchRequestSeq.current;
    void jumpSearch(target, {active, progress: () => {}}).catch(e => {
      if (active()) errorMsg.setValue(e?.message || "翻页失败");
    });
  };
  const resultsListIdentity = useObservable(0);
  const visibleResults = hideAIContent ? results.value.filter((item) => !item.isAI) : results.value;

  
  const doSearch = async (page: number = 0, kw?: string, shouldScrollToTop: boolean = false) => {
    const q = (kw ?? (pageCache.current.size ? activeQuery.current : keyword.value)).trim();
    if (page === 0) activeQuery.current = q;
    const criteria = filterRef.current;
    if (!q && !hasFilters(criteria)) return;
    const requestSeq = ++searchRequestSeq.current;
    const cached = pageCache.current.get(page);
    if (cached) {
      estimated.setValue(false);
      feed.begin(page,false,cached.items);
      if (totalCount.value !== cached.totalCount) totalCount.setValue(cached.totalCount);
      if (totalIsApproximate.value !== cached.totalIsApproximate) totalIsApproximate.setValue(cached.totalIsApproximate);
      currentPage.setValue(page);
      remember(page,false);
      errorMsg.setValue("");
      if (shouldScrollToTop) resultsListIdentity.setValue(resultsListIdentity.value + 1);
      return;
    }
    const previousPage = page > 0 ? pageCache.current.get(page - 1) : undefined;
    if (page > 0 && !previousPage?.nextCursor) return;
    loading.setValue(true);
    errorMsg.setValue("");
    try {
      const batch = await fetchResults(q, criteria, previousPage?.nextCursor);
      if (requestSeq !== searchRequestSeq.current) return;
      const response = page === 0 ? seedResults(pageCache.current, q, batch, criteria) : cacheSearchBatch(pageCache.current, page, batch);
      feed.begin(page,false,response.items);
      if (totalCount.value !== response.totalCount) totalCount.setValue(response.totalCount);
      if (totalIsApproximate.value !== response.totalIsApproximate) totalIsApproximate.setValue(response.totalIsApproximate);
      currentPage.setValue(page);
      remember(page,false);
      if (shouldScrollToTop) resultsListIdentity.setValue(resultsListIdentity.value + 1);
    } catch (e: any) {
      if (requestSeq === searchRequestSeq.current) errorMsg.setValue(e.message || "搜索失败");
    } finally {
      if (requestSeq === searchRequestSeq.current) loading.setValue(false);
    }
  };

  
  const applyFilters = (value: Filters) => {
    const q = keyword.value.trim();
    const hit = readSpots(scope).find((s) => s.q === q && JSON.stringify(s.filters) === JSON.stringify(value));
    if (hit && hit.page > 0) {
      restore(hit, true);
      return;
    }
    filterRef.current = value;
    filters.setValue(value);
    ++searchRequestSeq.current;
    currentPage.setValue(0);
    feed.begin(0,false,[]);
    errorMsg.setValue("");
    totalCount.setValue(0);
    totalIsApproximate.setValue(false);
    nearby.current = new Map<number, EHGallerySearchPage>();
    pageCache.current = new Map<number, EHGallerySearchPage>();
    estimated.setValue(false);
    loading.setValue(false);
    doSearch(0, q, true);
  };

  const opened=useRef("");
  useEffect(() => {
    const id=JSON.stringify([scope,query]);
    const leave=()=>{searchRequestSeq.current++};
    if(opened.current===id && results.value.length)return leave;
    opened.current=id;
    nearby.current = new Map<number, EHGallerySearchPage>();
    estimated.setValue(false);
    pageCache.current = new Map<number, EHGallerySearchPage>();
    resultsListIdentity.setValue(resultsListIdentity.value + 1);
    keyword.setValue(query);
    filterRef.current = emptyFilters();
    filters.setValue(emptyFilters());
    const saved = readSpots(scope).find(s => s.q === query);
    if (saved) restore(saved, false); else doSearch(0, query);
    return leave;
  }, [query,scope]);

  
  const handleLanguageDetected = (gid: number, language: string) => {
    results.setValue(
      results.value.map((it) =>
        it.gid === gid && !it.language ? { ...it, language } : it
      )
    );
  };

  


  return (
    <ZStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <PageBackground />
      <VStack spacing={0} frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>

        { }
        <HStack
          spacing={8}
          padding={{ horizontal: 12, vertical: 8 }}
          frame={{ maxWidth: "infinity", alignment: "leading" }}
          background={{ style: controlFill("rgba(255,255,255,0.72)", "rgba(120,120,128,0.30)"), shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.content, style: "continuous" } }}
          shadow={{ color: glassShadowColor("navigation"), radius: 12, y: 5 }}
        >
          <Button
            buttonStyle="plain"
            frame={{ minHeight: 46 }}
            background={{ style: elevatedControlFill(), shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.control, style: "continuous" } }}
      shadow={elevatedControlShadow()}
            
            action={dismiss}
          >
            <HStack spacing={6} padding={{ horizontal: 14, vertical: 10 }} frame={{ minHeight: 46 }}>
              <Image systemName="chevron.left" font="caption" foregroundStyle={labelColor()} />
              <Text font="subheadline" fontWeight="semibold" foregroundStyle={labelColor()}>返回</Text>
            </HStack>
          </Button>
          <HStack
            spacing={8}
            padding={{ horizontal: 12, vertical: 2 }}
            frame={{ maxWidth: "infinity", minHeight: 46 }}
            background={{ style: controlFill("rgba(255,255,255,0.72)", "rgba(120,120,128,0.18)"), shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.control, style: "continuous" } }}
      shadow={{ color: glassShadowColor("content"), radius: 8, y: 3 }}
          >
            <Image systemName="magnifyingglass" font="caption" foregroundStyle={secondaryLabelColor()} />
            <Text font="subheadline" fontWeight="medium" foregroundStyle={labelColor()} lineLimit={1} multilineTextAlignment="leading">{displayQuery(keyword.value)}</Text>
          </HStack>
        </HStack>

        <FilterBar value={filters.value} apply={applyFilters} spots={spots.value} restore={restore} clear={clearSpots}/>
        <SearchJumpBar key={`jump-${searchRequestSeq.current}`}
          page={currentPage.value}
          pages={Math.max(currentPage.value + (shownCache.get(currentPage.value)?.nextCursor ? 2 : 1), Math.ceil(totalCount.value / 20))}
          approximate={totalIsApproximate.value || (!!shownCache.get(currentPage.value)?.nextCursor && totalCount.value <= (currentPage.value + 1) * 20)}
          ready={!loading.value && results.value.length > 0 && shownCache.has(currentPage.value)}
          estimated={estimated.value} onJump={jumpSearch} />

        <List
          key={`tag-search-results-list-${resultsListIdentity.value}`}
          listStyle="plain"
          listRowSpacing={10}
          listSectionSpacing={24}
          scrollContentBackground="hidden"
          listRowBackground={<></>}
          listRowSeparator="hidden"
          navigationTitle=""
          navigationBarTitleDisplayMode="inline"
          frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        >
          {errorMsg.value ? (
            <Section>
              <GlassSurface>
                <VStack alignment="leading" spacing={8} padding={14} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                  <Text font="caption" foregroundStyle="red" multilineTextAlignment="leading">{errorMsg.value}</Text>
                  <GlassActionButton title="重试" systemImage="arrow.clockwise" action={() => doSearch(currentPage.value)} />
                </VStack>
              </GlassSurface>
            </Section>
          ) : null}

          { }
          {results.value.length > 0 ? (
            <Section>
              <Text
                font="caption"
                foregroundStyle={secondaryLabelColor()}
                frame={{ maxWidth: "infinity", alignment: "center" }}
                padding={{ vertical: 4 }}
                listRowBackground={<></>}
                listRowSeparator="hidden"
              >
                {api.exhentai ? "🧿 ExHentai 里站" : "🌐 E-Hentai 表站"} · 标签搜索 · 已找到 {totalIsApproximate.value ? "约 " : ""}{totalCount.value.toLocaleString()} 条结果
              </Text>
              {feed.start>0 ? <HStack spacing={12} padding={{vertical:6}}>
                <Button buttonStyle="plain" action={()=>movePage(feed.start-1)}>
                  <Text font="subheadline" foregroundStyle={GLASS_TOKENS.accent}>↑ 上一页（第 {feed.start} 页）</Text>
                </Button>
                <Spacer />
                <Button buttonStyle="plain" action={()=>movePage(0)}>
                  <Text font="subheadline" foregroundStyle={GLASS_TOKENS.accent}>回到第 1 页</Text>
                </Button>
              </HStack> : null}
              {renderPosterGrid(visibleResults, {
                keyPrefix: "search",
                onLanguageDetected: handleLanguageDetected,
                onAppearItem: (item, index) => feed.appear(item.gid, index >= visibleResults.length - 6),
                onDisappearItem: (item) => feed.disappear(item.gid),
              })}
              <HStack key={"tail-"+feed.end} frame={{maxWidth:"infinity",alignment:"center"}} padding={{vertical:12}}
                onAppear={()=>{if(!feed.done&&!feed.error&&!feed.busy)void feed.more()}}>
                {feed.error ? <Button buttonStyle="plain" action={()=>void feed.more()}>
                  <Text foregroundStyle={GLASS_TOKENS.accent}>{feed.error} · 点击重试</Text>
                </Button> : <Text font="caption" foregroundStyle={secondaryLabelColor()}>
                  {feed.done?"已到末页":feed.busy?"正在加载第 "+(feed.end+2)+" 页…":"继续上滑浏览"}
                </Text>}
              </HStack>
            </Section>
          ) : null}


          {!loading.value && results.value.length === 0 && !errorMsg.value ? (
            <Section>
              <GlassListRow>
                <Text font="subheadline" foregroundStyle={secondaryLabelColor()} multilineTextAlignment="leading">无结果</Text>
              </GlassListRow>
            </Section>
          ) : null}
        </List>
      </VStack>
      {loading.value && results.value.length === 0 ? <LoadingRow /> : null}
    </ZStack>
  );
}


type LocalLibraryMode = "history" | "favorites" | "tags";
type LocalLibraryRow = LocalGalleryRecord & { id: string };
type LocalTagFavoriteRow = LocalTagFavoriteRecord & { id: string };

function localLibraryRows(mode: "history" | "favorites"): LocalLibraryRow[] {
  const source = mode === "history" ? listLocalHistory() : listLocalFavorites();
  const visible = loadConfig().hideAIContent ? source.filter((record: LocalGalleryRecord) => !record.isAI) : source;
  return visible.map((record: LocalGalleryRecord) => ({ ...record, id: record.key }));
}

function localTagFavoriteRows(): LocalTagFavoriteRow[] {
  return listLocalTagFavorites().map((record: LocalTagFavoriteRecord) => ({ ...record, id: record.key }));
}

function parseManualTagInput(input: string): { namespace: string; name: string; query: string } | null {
  const value = input.trim();
  if (!value) return null;
  const separator = value.indexOf(":");
  if (separator > 0) {
    const namespace = value.slice(0, separator).trim().toLowerCase();
    const name = value.slice(separator + 1).trim().replace(/^"|"$/g, "");
    if (!name) return null;
    return { namespace, name, query: formatTagSearchQuery(namespace, name) };
  }
  const escaped = value.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
  return { namespace: "", name: value, query: /\s/.test(escaped) ? `"${escaped}"` : escaped };
}

function LocalLibraryView() {
  const dismiss = Navigation.useDismiss();
  const mode = useObservable<LocalLibraryMode>("history");
  const records = useObservable<LocalLibraryRow[]>(localLibraryRows("history"));
  const tagRecords = useObservable<LocalTagFavoriteRow[]>(localTagFavoriteRows());
  const manualTagInput = useObservable("");
  const manualTagSite = useObservable<"eh" | "ex">(api.exhentai ? "ex" : "eh");
  const manualTagError = useObservable("");
  const confirmPresented = useObservable(false);
  const pendingKind = useObservable<"clear" | "remove">("clear");
  const pendingRecordKey = useObservable("");
  const pendingRecordTitle = useObservable("");

  const reloadRecords = (nextMode = mode.value) => {
    if (nextMode === "tags") tagRecords.setValue(localTagFavoriteRows());
    else records.setValue(localLibraryRows(nextMode));
  };

  useEffect(() => subscribeLocalLibrary(() => reloadRecords()), []);

  const switchMode = (nextMode: LocalLibraryMode) => {
    mode.setValue(nextMode);
    reloadRecords(nextMode);
  };

  const activeRecordCount = mode.value === "tags" ? tagRecords.value.length : records.value.length;

  const addManualTag = () => {
    const parsed = parseManualTagInput(manualTagInput.value);
    if (!parsed) {
      manualTagError.setValue("请输入标签，例如 female:glasses");
      return;
    }
    setLocalTagFavorite({ site: manualTagSite.value, ...parsed });
    manualTagInput.setValue("");
    manualTagError.setValue("");
    reloadRecords("tags");
  };

  const openTagSearch = async (record: LocalTagFavoriteRecord) => {
    const previousSite = api.exhentai;
    api.exhentai = record.site === "ex";
    try {
      await presentFull(<NavigationStack><TagSearchPage query={record.query} /></NavigationStack>);
    } finally {
      api.exhentai = previousSite;
    }
  };

  const requestClear = () => {
    if (activeRecordCount === 0) return;
    pendingKind.setValue("clear");
    pendingRecordKey.setValue("");
    pendingRecordTitle.setValue("");
    confirmPresented.setValue(true);
  };

  const requestRemove = (record: LocalLibraryRow) => {
    pendingKind.setValue("remove");
    pendingRecordKey.setValue(record.key);
    pendingRecordTitle.setValue(record.title);
    confirmPresented.setValue(true);
  };

  const requestRemoveTag = (record: LocalTagFavoriteRow) => {
    pendingKind.setValue("remove");
    pendingRecordKey.setValue(record.key);
    pendingRecordTitle.setValue(record.namespace ? groupName(record.namespace)+" · "+tagLabel(record.namespace, record.name) : record.name);
    confirmPresented.setValue(true);
  };

  const performPendingAction = () => {
    if (pendingKind.value === "clear") {
      if (mode.value === "history") clearLocalHistory();
      else if (mode.value === "favorites") clearLocalFavorites();
      else clearLocalTagFavorites();
    } else if (pendingRecordKey.value) {
      if (mode.value === "history") removeLocalHistory(pendingRecordKey.value);
      else if (mode.value === "favorites") removeLocalFavorite(pendingRecordKey.value);
      else removeLocalTagFavorite(pendingRecordKey.value);
    }
    confirmPresented.setValue(false);
    reloadRecords();
  };

  const dialogTitle = pendingKind.value === "clear"
    ? (mode.value === "history" ? "清空浏览历史" : mode.value === "favorites" ? "清空作品收藏" : "清空标签收藏")
    : (mode.value === "history" ? "删除浏览记录" : mode.value === "favorites" ? "取消作品收藏" : "取消标签收藏");
  const dialogMessage = pendingKind.value === "clear"
    ? (mode.value === "history"
      ? "只会清除浏览历史，已经收藏的作品不会被取消收藏。"
      : mode.value === "favorites"
        ? "只会清空 App 内置作品收藏，不会影响浏览历史或 E-Hentai。"
        : "只会清空 App 内置标签收藏，不会影响作品收藏或 E-Hentai。")
    : (mode.value === "history"
      ? `确定删除《${pendingRecordTitle.value}》的浏览记录吗？`
      : `确定取消收藏“${pendingRecordTitle.value}”吗？`);

  return (
    <ZStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <PageBackground />
      <List
        listStyle="plain"
        listRowSpacing={4}
        listSectionSpacing={6}
        scrollContentBackground="hidden"
        listRowBackground={<></>}
        listRowSeparator="hidden"
        navigationTitle="本地资料库"
        navigationBarTitleDisplayMode="inline"
        navigationBarBackButtonHidden={true}
        toolbar={<Toolbar><ToolbarItem placement="topBarLeading"><Button title="返回" systemImage="chevron.left" action={dismiss} /></ToolbarItem></Toolbar>}
        alert={{
          title: dialogTitle,
          isPresented: confirmPresented,
          message: <Text>{dialogMessage}</Text>,
          actions: (
            <>
              <Button title={pendingKind.value === "clear" ? "全部清除" : (mode.value === "history" ? "删除记录" : "取消收藏")} role="destructive" action={performPendingAction} />
              <Button title="取消" role="cancel" action={() => confirmPresented.setValue(false)} />
            </>
          ),
        }}
      >
        <Section>
          <GlassSurface>
            <HStack spacing={8} padding={10} frame={{ maxWidth: "infinity" }}>
              {(["history", "favorites", "tags"] as const).map((item) => {
                const active = mode.value === item;
                const title = item === "history"
                  ? `浏览历史 ${localLibraryRows("history").length}`
                  : item === "favorites"
                    ? `作品收藏 ${localLibraryRows("favorites").length}`
                    : `标签收藏 ${localTagFavoriteRows().length}`;
                return (
                  <Button key={item} buttonStyle="plain" frame={{ maxWidth: "infinity", minHeight: 40 }} background={active ? { style: GLASS_TOKENS.accent, shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.control, style: "continuous" } } : undefined} action={() => switchMode(item)}>
                    <Text font="caption" fontWeight="semibold" foregroundStyle={active ? "white" : labelColor()} lineLimit={1}>{title}</Text>
                  </Button>
                );
              })}
            </HStack>
          </GlassSurface>
          {activeRecordCount > 0 ? (
            <HStack
              spacing={6}
              padding={{ horizontal: 10, vertical: 2 }}
              frame={{ maxWidth: "infinity", minHeight: 38, alignment: "center" }}
              contentShape={{ type: "rect", cornerRadius: GLASS_TOKENS.radius.control, style: "continuous" }}
              listRowInsets={{ top: 0, leading: 0, bottom: 0, trailing: 0 }}
              listRowBackground={<></>}
              listRowSeparator="hidden"
              onTapGesture={requestClear}
            >
              <Image systemName="trash" font="subheadline" foregroundStyle="#ff3b30" />
              <Text font="subheadline" fontWeight="semibold" foregroundStyle="#ff3b30">
                {mode.value === "history" ? "清空浏览历史" : mode.value === "favorites" ? "清空作品收藏" : "清空标签收藏"}
              </Text>
            </HStack>
          ) : null}
        </Section>
        {mode.value !== "tags" && records.value.length > 0 ? (
          <Section>
            <ForEach
              data={records}
              builder={(record: LocalLibraryRow) => (
                <GalleryRow
                  key={record.id}
                  item={localRecordToGalleryItem(record)}
                  localSite={record.site}
                  localLibraryCaption={mode.value === "history" ? `浏览 ${record.visitCount} 次` : "App 本地收藏"}
                  localLibraryActionTitle={mode.value === "history" ? "删除记录" : "取消收藏"}
                  onLocalLibraryAction={() => requestRemove(record)}
                />
              )}
            />
          </Section>
        ) : null}
        {mode.value === "tags" ? (
          <Section>
            <GlassSurface>
              <VStack alignment="leading" spacing={10} padding={14} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                <Text font="subheadline" fontWeight="semibold" foregroundStyle={labelColor()}>手动收藏标签</Text>
                <HStack spacing={8}>
                  <Button title={manualTagSite.value === "eh" ? "E-Hentai" : "ExHentai"} systemImage="globe" action={() => manualTagSite.setValue(manualTagSite.value === "eh" ? "ex" : "eh")} />
                  <TextField title="标签" value={manualTagInput.value} onChanged={(value) => manualTagInput.setValue(value)} prompt="female:glasses 或任意关键词" onSubmit={addManualTag} textFieldStyle="plain" frame={{ maxWidth: "infinity" }} />
                  <Button title="收藏" systemImage="heart" disabled={!manualTagInput.value.trim()} action={addManualTag} />
                </HStack>
                <Text font="caption2" foregroundStyle={manualTagError.value ? "red" : tertiaryLabelColor()} multilineTextAlignment="leading">
                  {manualTagError.value || "支持 namespace:tag；不写 namespace 时按普通关键词搜索。点站点按钮可切换收藏来源。"}
                </Text>
              </VStack>
            </GlassSurface>
          </Section>
        ) : null}
        {mode.value === "tags" && tagRecords.value.length > 0 ? (
          <Section>
            <ForEach data={tagRecords} builder={(record: LocalTagFavoriteRow) => (
              <GlassListRow key={record.id}>
                <HStack spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                  <Button buttonStyle="plain" frame={{ maxWidth: "infinity", alignment: "leading" }} action={() => openTagSearch(record)}>
                    <VStack alignment="leading" spacing={4} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                      <HStack spacing={6}>
                        <Image systemName="tag.fill" font="caption" foregroundStyle="#7C6CF0" />
                        <Text font="subheadline" fontWeight="semibold" foregroundStyle={labelColor()}>{record.namespace ? groupName(record.namespace)+" · "+tagLabel(record.namespace, record.name) : record.name}</Text>
                      </HStack>
                      <Text font="caption2" foregroundStyle={secondaryLabelColor()}>{record.site === "ex" ? "ExHentai 里站" : "E-Hentai 表站"} · 点击搜索</Text>
                    </VStack>
                  </Button>
                  <HStack spacing={5} padding={{ horizontal: 4, vertical: 5 }} contentShape={{ type: "rect", cornerRadius: 8, style: "continuous" }} onTapGesture={() => requestRemoveTag(record)}>
                    <Image systemName="heart.slash" font="caption" foregroundStyle="#ff3b30" />
                    <Text font="subheadline" fontWeight="semibold" foregroundStyle="#ff3b30">取消收藏</Text>
                  </HStack>
                </HStack>
              </GlassListRow>
            )} />
          </Section>
        ) : null}
        {activeRecordCount === 0 ? (
          <Section><GlassListRow><Text font="subheadline" foregroundStyle={secondaryLabelColor()}>{mode.value === "history" ? "暂无浏览历史" : mode.value === "favorites" ? "暂无作品收藏" : "暂无标签收藏，可在上方手动添加"}</Text></GlassListRow></Section>
        ) : null}
      </List>
    </ZStack>
  );
}

function SettingsSurface({ children }: { children?: any }) {
  return (
    <ZStack
      frame={{ maxWidth: "infinity" as const }}
      background={{ style: detailSurfaceFill(), shape: glassShape("content") }}
      clipShape={glassShape("content")}
      shadow={detailSurfaceShadow()}
      listRowBackground={<></>}
      listRowSeparator="hidden"
    >
      {children}
    </ZStack>
  );
}

function settingsIconColor(): Color {
  if (resolvedAppearance === "light") return "#7144A5" as Color;
  if (resolvedAppearance === "dark") return "#CBB5F2" as Color;
  return "purple" as Color;
}

function SettingsToggle({
  title,
  systemImage,
  value,
  onChanged,
}: {
  title: string;
  systemImage?: string;
  value: boolean;
  onChanged: (value: boolean) => void;
}) {
  return (
    <HStack alignment="center" spacing={9} frame={{ maxWidth: "infinity" }}>
      {systemImage ? (
        <Image
          systemName={systemImage}
          font="body"
          renderingMode="template"
          foregroundStyle={settingsIconColor()}
        />
      ) : null}
      <Toggle
        title={title}
        value={value}
        onChanged={onChanged}
        foregroundStyle={settingsPrimaryTextColor()}
        frame={{ maxWidth: "infinity" }}
      />
    </HStack>
  );
}

function SettingsMenu({ title, systemImage, children }: { title: string; systemImage: string; children?: any }) {
  return (
    <Menu
      label={
        <HStack alignment="center" spacing={8} frame={{ minWidth: 138, minHeight: 44, alignment: "trailing" }}>
          <Image systemName={systemImage} font="body" renderingMode="template" foregroundStyle={settingsIconColor()} />
          <Text font="body" fontWeight="semibold" foregroundStyle={settingsSecondaryTextColor()} lineLimit={1}>
            {title}
          </Text>
        </HStack>
      }
      buttonStyle="plain"
      menuIndicator="hidden"
    >
      {children}
    </Menu>
  );
}

function GitHubSyncSection({
  requestTokenDestruction,
  requestRemoteDataDeletion,
  remoteDeletionFeedback,
}: {
  requestTokenDestruction: () => void;
  requestRemoteDataDeletion: () => void;
  remoteDeletionFeedback: string;
}) {
  const tokenDraft = useObservable("");
  const passDraft = useObservable("");
  const statusTick = useObservable(0);
  const busy = useObservable(false);
  const feedback = useObservable("");
  const syncStatus = getGitHubSyncStatus();
  const connected = !!getGitHubToken() && !!syncStatus.meta;
  useEffect(() => subscribeGitHubSync(() => statusTick.setValue(Date.now())), []);
  void statusTick.value;
  const runAction = async (action: () => Promise<void>, success: string) => {
    busy.setValue(true); feedback.setValue("");
    try { await action(); feedback.setValue(success); }
    catch (e: any) { feedback.setValue(e.message || "同步失败"); }
    finally { busy.setValue(false); }
  };
  return (
    <Section>
      <VStack alignment="leading" spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }} listRowBackground={<></>} listRowSeparator="hidden">
        <ShelfHeader title="GitHub 专属私有同步" caption="私有仓库 personal-use-data 保存加密收藏、历史、书签和进度" />
        <SettingsSurface>
          <VStack alignment="leading" spacing={10} padding={14} frame={{ maxWidth: "infinity", alignment: "leading" }}>
            <Text font="caption" foregroundStyle={secondaryLabelColor()} multilineTextAlignment="leading">Token 与同步口令仅保存在本机 Keychain。账号 Cookie 仅保存在本机 Keychain（更新脚本不会丢失），不会上传到 GitHub。数据变更将在约 1 分钟内尝试上传；下次打开也会补传。</Text>
            {!connected ? <>
              <SecureField title="读写 Token（仅限 personal-use-data）" value={tokenDraft.value} onChanged={(v) => tokenDraft.setValue(v)} />
              <SecureField title="同步口令（跨设备解密用）" value={passDraft.value} onChanged={(v) => passDraft.setValue(v)} />
              <GlassActionButton title="连接私有同步仓库" systemImage="lock.shield" tint="accentColor" loading={busy.value} action={() => runAction(async () => { await connectGitHub(tokenDraft.value, passDraft.value); tokenDraft.setValue(""); passDraft.setValue(""); }, "已连接到 spikeZzzzzz/personal-use-data") } />
              <Text font="caption2" foregroundStyle={tertiaryLabelColor()} multilineTextAlignment="leading">Fine-grained personal access token 最小权限：{"\n"}• Repository access：Only select repositories → personal-use-data{"\n"}• Repository permissions → Contents：Read and write{"\n"}（不需要 All repositories 或 Administration 权限）</Text>
            </> : <>
              <HStack alignment="center" spacing={8} frame={{ maxWidth: "infinity" }}><Text font="body" foregroundStyle={labelColor()}>连接状态</Text><Spacer /><Text font="subheadline" foregroundStyle={secondaryLabelColor()}>已连接</Text></HStack>
              <Text font="caption2" foregroundStyle={tertiaryLabelColor()} multilineTextAlignment="leading">仓库：{syncStatus.meta?.owner}/{syncStatus.meta?.repository}{"\n"}文件：{githubSyncFilePath()}{"\n"}{syncStatus.message}</Text>
              <GlassActionButton title="立刻上传" systemImage="arrow.up.circle" tint="accentColor" loading={busy.value} action={() => runAction(uploadGitHubData, "加密数据已上传")} />
              <GlassActionButton title="从 GitHub 读取并合并" systemImage="arrow.down.circle" tint={browserImportLabelColor()} loading={busy.value} action={() => runAction(downloadAndMergeGitHubData, "远程资料已合并到本机")} />
              <GlassActionButton title="同步调试信息" systemImage="ladybug" tint={browserImportLabelColor()} action={() => feedback.setValue(getGitHubSyncDebugInfo())} />
              <GlassActionButton title="删除 GitHub 数据" systemImage="trash" destructive loading={syncStatus.busy} action={requestRemoteDataDeletion} />
              <Text font="caption2" foregroundStyle={tertiaryLabelColor()} multilineTextAlignment="leading">只删除仓库中的远端加密数据文件，不删除私有仓库、Token、本地资料或本机加密密钥。继续使用同步并修改本地资料后，数据可能再次自动上传。</Text>
              <GlassActionButton title="焚毁本机 Token" systemImage="flame" destructive action={requestTokenDestruction} />
            </>}
            {remoteDeletionFeedback ? <Text font="caption" foregroundStyle={remoteDeletionFeedback.includes("失败") || remoteDeletionFeedback.includes("无法") ? "red" : secondaryLabelColor()} multilineTextAlignment="leading">{remoteDeletionFeedback}</Text> : null}
            {feedback.value ? <Text font="caption" foregroundStyle={feedback.value.includes("失败") || feedback.value.includes("无法") ? "red" : secondaryLabelColor()} multilineTextAlignment="leading">{feedback.value}</Text> : null}
          </VStack>
        </SettingsSurface>
      </VStack>
    </Section>
  );
}

function SettingsView({
  isLoggedIn,
  onLogin,
  onExhentaiChange,
  onAppearanceChange,
  onContentPreferenceChange,
  onExit,
}: {
  isLoggedIn: Observable<boolean>;
  onLogin: () => void;
  onExhentaiChange: () => void;
  onAppearanceChange: () => void;
  onContentPreferenceChange: (hideAIContent: boolean) => void;
  onExit?: () => void;
}) {
  
  const appearanceTick = useObservable(0);
  useEffect(() => {
    const listener = (v: number) => appearanceTick.setValue(v);
    appearanceSubscribers.add(listener);
    return () => {
      appearanceSubscribers.delete(listener);
    };
  }, []);
  void appearanceTick.value;
  const config = useObservable(loadConfig());
  const privateBrowsing = useObservable(isPrivateBrowsingEnabled());
  const hideAIContent = useObservable(config.value.hideAIContent);
  const cookieDraft = useObservable("");
  const cookieLoading = useObservable(false);
  const cookieError = useObservable("");
  const cacheSize = useObservable(0);
  const downloadCacheSize = useObservable(0);
  const temporaryCacheSize = useObservable(0);
  const cacheFeedbackTitle = useObservable("");
  const cacheFeedbackMessage = useObservable("");
  const cacheConfirmationPresented = useObservable(false);
  const pendingCacheClear = useObservable<"downloads" | "all" | null>(null);
  const tokenDestructionStage = useObservable<0 | 1 | 2>(0);
  const remoteDataDeletionStage = useObservable<0 | 1 | 2>(0);
  useEffect(() => {
    const timer = setTimeout(() => {
      cacheSize.setValue(getImageCacheSize());
      downloadCacheSize.setValue(getDownloadCacheSize());
      temporaryCacheSize.setValue(getTemporaryCacheSize());
    }, 0);
    return () => clearTimeout(timer);
  }, []);

  const remoteDeletionFeedback = useObservable("");
  const requestTokenDestruction = () => {
    pendingCacheClear.setValue(null);
    remoteDataDeletionStage.setValue(0);
    tokenDestructionStage.setValue(1);
    cacheConfirmationPresented.setValue(true);
  };
  const requestRemoteDataDeletion = () => {
    pendingCacheClear.setValue(null);
    tokenDestructionStage.setValue(0);
    remoteDataDeletionStage.setValue(1);
    remoteDeletionFeedback.setValue("");
    cacheConfirmationPresented.setValue(true);
  };
  const cancelCurrentConfirmation = () => {
    pendingCacheClear.setValue(null);
    tokenDestructionStage.setValue(0);
    remoteDataDeletionStage.setValue(0);
  };
  const advanceTokenDestruction = () => {
    cacheConfirmationPresented.setValue(false);
    tokenDestructionStage.setValue(2);
    setTimeout(() => cacheConfirmationPresented.setValue(true), 120);
  };
  const advanceRemoteDataDeletion = () => {
    cacheConfirmationPresented.setValue(false);
    remoteDataDeletionStage.setValue(2);
    setTimeout(() => cacheConfirmationPresented.setValue(true), 120);
  };
  const confirmRemoteDataDeletion = async () => {
    remoteDataDeletionStage.setValue(0);
    try {
      await deleteRemoteGitHubData();
      remoteDeletionFeedback.setValue("GitHub 远端加密数据已删除；本地资料、私有仓库和 Token 均已保留。");
    } catch (e: any) {
      remoteDeletionFeedback.setValue(`删除 GitHub 数据失败：${e.message || "未知错误"}`);
    }
  };
  const confirmTokenDestruction = () => {
    destroyGitHubToken();
    tokenDestructionStage.setValue(0);
  };
  const refreshCacheSizes = () => {
    cacheSize.setValue(getImageCacheSize());
    downloadCacheSize.setValue(getDownloadCacheSize());
    temporaryCacheSize.setValue(getTemporaryCacheSize());
  };
  const showCacheFeedback = (title: string, message: string) => {
    cacheFeedbackTitle.setValue(title);
    cacheFeedbackMessage.setValue(message);
  };
  const requestCacheClear = (kind: "downloads" | "all") => {
    tokenDestructionStage.setValue(0);
    remoteDataDeletionStage.setValue(0);
    pendingCacheClear.setValue(kind);
    cacheConfirmationPresented.setValue(true);
  };
  const performConfirmedCacheClear = () => {
    const kind = pendingCacheClear.value;
    pendingCacheClear.setValue(null);
    if (kind === "downloads") {
      const res = clearDownloadCache();
      refreshCacheSizes();
      showCacheFeedback(
        res.removed > 0 ? "打包下载已清理" : "打包下载无需清理",
        res.removed > 0
          ? `已删除 ${res.removed} 个文件，释放 ${formatFileSize(res.freed)}。`
          : "没有打包下载或残留文件。",
      );
      return;
    }
    if (kind === "all") {
      const image = clearImageCache();
      const downloads = clearDownloadCache();
      const temporary = clearTemporaryCache();
      const runtime = clearAllRuntimeCaches();
      refreshCacheSizes();
      showCacheFeedback(
        "全部缓存已清理",
        `共删除 ${image.removed + downloads.removed + temporary.removed} 个文件，释放 ${formatFileSize(image.freed + downloads.freed + temporary.freed)}，并重置 ${runtime} 项会话缓存。登录状态、本地资料库和搜索历史均未改变。`,
      );
    }
  };

  const handleSaveCookie = async () => {
    const cookieStr = cookieDraft.value.trim();
    if (!cookieStr) {
      cookieError.setValue("请输入 Cookie");
      return;
    }
    const cookies = parseCookieString(cookieStr);
    if (
      !cookies.find((c: any) => c.name === "ipb_member_id") ||
      !cookies.find((c: any) => c.name === "ipb_pass_hash")
    ) {
      cookieError.setValue("Cookie 缺少 ipb_member_id 或 ipb_pass_hash");
      return;
    }
    cookieLoading.setValue(true);
    cookieError.setValue("");
    try {
      api.updateCookie(cookies);
      const valid = await api.validateLogin();
      if (!valid) {
        cookieError.setValue("登录验证失败，Cookie 可能已过期");
        return;
      }
      api.exhentai = true;
      saveConfig({ cookie: cookieStr, exhentai: true, siteChosen140: true });
      config.setValue(loadConfig());
      onLogin();
    } catch (e: any) {
      cookieError.setValue(e.message || "登录失败");
    } finally {
      cookieLoading.setValue(false);
    }
  };

  return (
    <ZStack frame={{ maxWidth: "infinity", maxHeight: "infinity" }}>
      <PageBackground />
      <List
        listStyle="plain"
        listRowSpacing={10}
        listSectionSpacing={24}
        scrollContentBackground="hidden"
        listRowBackground={<></>}
        listRowSeparator="hidden"
        navigationTitle="更多"
        navigationBarTitleDisplayMode="inline"
        frame={{ maxWidth: "infinity", maxHeight: "infinity" }}
        alert={{
          isPresented: cacheConfirmationPresented,
          title: remoteDataDeletionStage.value === 2
            ? "最后确认删除 GitHub 数据"
            : remoteDataDeletionStage.value === 1
              ? "删除 GitHub 数据？"
              : tokenDestructionStage.value === 2
                ? "最后确认焚毁 Token"
                : tokenDestructionStage.value === 1
                  ? "焚毁 GitHub Token？"
                  : pendingCacheClear.value === "all" ? "彻底清理全部缓存" : "清理打包下载",
          message: (
            <Text>
              {remoteDataDeletionStage.value === 2
                ? "确定删除 GitHub 仓库中的远端加密数据文件吗？该远端文件需要重新上传才能恢复。私有仓库、Token、本地资料和本机加密密钥不会被删除。"
                : remoteDataDeletionStage.value === 1
                  ? "这是远端删除操作，只删除 sehviewer/data-v1.enc，不删除仓库或本地资料。操作需要再次确认；之后若继续修改本地资料，自动同步可能重新上传该文件。"
                  : tokenDestructionStage.value === 2
                    ? "确定永久删除本机保存的 GitHub Token？远端私有仓库和加密数据不会被删除。"
                    : tokenDestructionStage.value === 1
                      ? "这只会删除本机 Token，不会删除 GitHub 仓库或加密数据。操作需要再次确认。"
                      : pendingCacheClear.value === "all"
                        ? "将清除图片、打包下载、临时文件和当前会话缓存。不会删除 Cookie、登录状态、搜索历史、本地收藏或浏览历史。确定继续？"
                        : "将删除 App 生成并保留的全部 ZIP 和打包残留。已保存到其他位置的文件不受影响。"}
            </Text>
          ),
          actions: (
            <Group>
              <Button title={remoteDataDeletionStage.value > 0 || tokenDestructionStage.value > 0 ? "保留" : "取消"} role="cancel" action={cancelCurrentConfirmation} />
              <Button
                title={remoteDataDeletionStage.value === 2
                  ? "删除远端数据"
                  : remoteDataDeletionStage.value === 1
                    ? "继续"
                    : tokenDestructionStage.value === 2 ? "焚毁" : tokenDestructionStage.value === 1 ? "继续" : pendingCacheClear.value === "all" ? "彻底清理" : "清理"}
                role={remoteDataDeletionStage.value === 1 || tokenDestructionStage.value === 1 ? undefined : "destructive"}
                action={remoteDataDeletionStage.value === 2
                  ? confirmRemoteDataDeletion
                  : remoteDataDeletionStage.value === 1
                    ? advanceRemoteDataDeletion
                    : tokenDestructionStage.value === 2 ? confirmTokenDestruction : tokenDestructionStage.value === 1 ? advanceTokenDestruction : performConfirmedCacheClear}
              />
            </Group>
          ),
        }}
      >
        { }
        <Section>
          <VStack alignment="leading" spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }} listRowBackground={<></>} listRowSeparator="hidden">
            <ShelfHeader title="内容与隐私" caption="管理本地资料、浏览记录与内容显示偏好" />
            <SettingsSurface>
              <VStack alignment="leading" spacing={10} padding={14} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                <GlassActionButton title="自动更新" systemImage="arrow.down.circle" action={()=>void presentFull(<NavigationStack><PrivateUpdatePanel/></NavigationStack>)}/>
                <GlassActionButton title="观看历史与搜索记录" systemImage="clock.arrow.circlepath" action={()=>void launchShelf()}/>
{onExit ? <GlassActionButton title="退出阅读器" systemImage="xmark.circle" destructive action={onExit}/> : null}
                <GlassActionButton title="账号收藏" systemImage="heart.circle" action={()=>void openAccountFavorites(hideAIContent.value)}/>
                <GlassActionButton title="本地资料库" systemImage="books.vertical.fill" tint={browserImportLabelColor()} action={async () => { await presentFull(<NavigationStack><LocalLibraryView /></NavigationStack>); }} />
                <SettingsToggle
                  title="屏蔽 AI 内容"
                  systemImage="wand.and.stars.inverse"
                  value={hideAIContent.value}
                  onChanged={(enabled) => {
                    hideAIContent.setValue(enabled);
                    config.setValue({ ...config.value, hideAIContent: enabled });
                    saveConfig({ hideAIContent: enabled });
                    onContentPreferenceChange(enabled);
                  }}
                />
                <SettingsToggle
                  title="无痕浏览"
                  systemImage="eye.slash.fill"
                  value={privateBrowsing.value}
                  onChanged={(enabled) => {
                    privateBrowsing.setValue(enabled);
                    setPrivateBrowsingEnabled(enabled);
                  }}
                />
                <Text font="caption2" foregroundStyle={tertiaryLabelColor()} multilineTextAlignment="leading">
                  屏蔽 AI 内容会隐藏已识别为 AI 的作品；无痕浏览不会保存新的浏览记录。两项设置都不会删除已有历史、App 本地收藏，也不会影响 E-Hentai 账号收藏。
                </Text>
              </VStack>
            </SettingsSurface>
          </VStack>
        </Section>

        <Section>
          <VStack alignment="leading" spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }} listRowBackground={<></>} listRowSeparator="hidden">
            <ShelfHeader title="外观" caption="界面深浅模式" />
            <SettingsSurface>
              <VStack alignment="leading" spacing={12} padding={14} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                <Text font="body" foregroundStyle={labelColor()}>深浅模式</Text>
                <HStack spacing={8} frame={{ maxWidth: "infinity" }}>
                  {[
                    ["system", "跟随系统"],
                    ["light", "浅色"],
                    ["dark", "深色"],
                  ].map(([mode, label]) => {
                    const active = (config.value.appearance || "system") === mode;
                    return (
                      <Button
                        key={mode}
                        buttonStyle="plain"
                        frame={{ maxWidth: "infinity", minHeight: 40 }}
                        background={active ? { style: GLASS_TOKENS.accent, shape: { type: "rect", cornerRadius: GLASS_TOKENS.radius.control, style: "continuous" } } : undefined}
                        shadow={active ? { color: "rgba(124,108,240,0.28)" as Color, radius: 6, y: 2 } : undefined}
                        action={() => {
                          const next = mode as AppearanceMode;
                          config.setValue({ ...config.value, appearance: next });
                          saveConfig({ appearance: next });
                          const previousResolvedAppearance = resolvedAppearance;
                          currentAppearance = next;
                          resolvedAppearance = next === "system" ? systemAppearance : next;
                          if (previousResolvedAppearance !== resolvedAppearance) notifyAppearanceChanged();
                          onAppearanceChange();
                        }}
                      >
                        <Text
                          font="subheadline"
                          fontWeight={active ? "semibold" : "regular"}
                          foregroundStyle={active ? "white" : labelColor()}
                          padding={{ horizontal: 8, vertical: 8 }}
                        >
                          {label}
                        </Text>
                      </Button>
                    );
                  })}
                </HStack>
                <Text font="caption2" foregroundStyle={tertiaryLabelColor()} frame={{ maxWidth: "infinity" as const }}>
                  切换后若部分界面（导航栏/玻璃材质）未跟随，请退出 App 重新打开
                </Text>
              </VStack>
            </SettingsSurface>
          </VStack>
        </Section>

        { }
        <Section>
          <VStack alignment="leading" spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }} listRowBackground={<></>} listRowSeparator="hidden">
            <ShelfHeader title="站点" caption={api.exhentai ? "当前：ExHentai 里站" : "当前：E-Hentai 表站"} />
            <SettingsSurface>
              <VStack alignment="leading" spacing={12} padding={14} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                <HStack alignment="center" spacing={8} frame={{ maxWidth: "infinity" }}>
                  <Text font="body" foregroundStyle={labelColor()}>当前站点</Text>
                  <Spacer />
                  <Text font="subheadline" foregroundStyle={secondaryLabelColor()}>
                    {api.exhentai ? "🧿 ExHentai 里站" : "🌐 E-Hentai 表站"}
                  </Text>
                </HStack>
                <SettingsToggle
                  title="启用里站 (ExHentai)"
                  value={api.exhentai}
                  onChanged={(v) => {
                    if (v && !isLoggedIn.value) {
                      return;
                    }
                    api.exhentai = v;
                    config.setValue({ ...config.value, exhentai: api.exhentai });
                    saveConfig({ exhentai: api.exhentai, siteChosen140: true });
                    onExhentaiChange();
                  }}
                />
                {!isLoggedIn.value ? (
                  <Text font="caption" foregroundStyle="orange" multilineTextAlignment="leading">
                    ⚠️ 里站需要登录才能使用
                  </Text>
                ) : api.exhentai && !api.hasIgneous ? (
                  <Text font="caption" foregroundStyle="orange" multilineTextAlignment="leading">
                    ⚠️ 当前 Cookie 未检测到 igneous：通常不影响里站访问。若访问异常，请在 Safari 打开 exhentai.org（需登录）重新获取 Cookie
                  </Text>
                ) : null}
              </VStack>
            </SettingsSurface>
          </VStack>
        </Section>

        <GitHubSyncSection
          requestTokenDestruction={requestTokenDestruction}
          requestRemoteDataDeletion={requestRemoteDataDeletion}
          remoteDeletionFeedback={remoteDeletionFeedback.value}
        />

        { }
        <Section>
          <VStack alignment="leading" spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }} listRowBackground={<></>} listRowSeparator="hidden">
            <ShelfHeader title="账号" caption={isLoggedIn.value ? "已登录 ✓" : "未登录"} />
            <SettingsSurface>
              <VStack alignment="leading" spacing={12} padding={14} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                {!isLoggedIn.value ? (
                  <>
                    <Text font="caption" foregroundStyle={secondaryLabelColor()} multilineTextAlignment="leading">
                      粘贴登录后的 Cookie（含 ipb_member_id 与 ipb_pass_hash）：
                    </Text>
                    <GlassTextField
                      value={cookieDraft.value}
                      onChanged={(v) => cookieDraft.setValue(v)}
                      title="Cookie"
                      prompt="ipb_member_id=xxx; ipb_pass_hash=xxx"
                      systemImage="key"
                    />
                    {cookieError.value ? (
                      <Text font="caption" foregroundStyle="red" multilineTextAlignment="leading">{cookieError.value}</Text>
                    ) : null}
                    <GlassActionButton
                      title="从浏览器导入"
                      systemImage="square.and.arrow.down"
                      tint={browserImportLabelColor()}
                      action={async () => {
                        try {
                        const imported = readBrowserCookie();
                        if (imported) {
                          cookieDraft.setValue(imported.text);
                          cookieError.setValue("已导入并校验 Cookie（来源：" + imported.source + "）");
                        } else {
                          cookieError.setValue("未找到有效 Cookie。请先在 Safari 目标站点登录，再点「获取 Cookie」并刷新此页面。");
                        }
                        } catch (e: any) {
                          cookieError.setValue(e.message || "导入失败");
                        }
                      }}
                    />
                    <GlassActionButton
                      title="保存并验证"
                      systemImage="checkmark"
                      tint="accentColor"
                      loading={cookieLoading.value}
                      action={handleSaveCookie}
                    />
                    <Text font="caption2" foregroundStyle={tertiaryLabelColor()} multilineTextAlignment="leading">
                      快速获取：{"\n"}
                      1. Safari 打开 e-hentai.org、exhentai.org 或其登录子域名，点扩展图标确认「SEhViewer Cookie 助手」已启用{"\n"}
                      2. 登录后点页面左下角获取 Cookie，也可使用扩展菜单里的同名命令{"\n"}
                      3. 回到这里点「从浏览器导入」→「保存并验证」；若页面没出现按钮，请检查该网站的扩展权限是否为“允许”
                    </Text>
                  </>
                ) : (
                  <>
                    <GlassActionButton
                      title="重新登录"
                      systemImage="arrow.counterclockwise"
                      tint={reloginLabelColor()}
                      action={async () => {
                        await Navigation.present(
                          <LoginView onLogin={() => onLogin()} />,
                        );
                      }}
                    />
                    <GlassActionButton
                      title="退出登录"
                      systemImage="rectangle.portrait.and.arrow.right"
                      destructive
                      action={() => {
                        api.updateCookie([]);
                        api.exhentai = false;
                        saveConfig({ cookie: "", exhentai: false });
                        
                        cookieDraft.setValue("");
                        cookieError.setValue("");
                        onLogin();
                        onExhentaiChange();
                      }}
                    />
                  </>
                )}
              </VStack>
            </SettingsSurface>
          </VStack>
        </Section>

        { }
        <Section>
          <VStack alignment="leading" spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }} listRowBackground={<></>} listRowSeparator="hidden">
            <ShelfHeader title="阅读" caption="翻页方式、方向与缓存" />
            <SettingsSurface>
              <VStack alignment="leading" spacing={12} padding={14} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                { }
                <HStack alignment="center" spacing={8} frame={{ maxWidth: "infinity" }}>
                  <Text font="body" foregroundStyle={settingsPrimaryTextColor()}>翻页方式</Text>
                  <Spacer />
                  <Text>滑动翻页</Text>
                </HStack>

                { }
                <HStack alignment="center" spacing={8} frame={{ maxWidth: "infinity" }}>
                  <Text font="body" foregroundStyle={settingsPrimaryTextColor()}>翻页方向</Text>
                  <Spacer />
                  <SettingsMenu title={config.value.pageDirection === "vertical" ? "上下滑动" : "从左往右滑动"} systemImage="arrow.left.and.right">
                    <Button
                      title={config.value.pageDirection !== "vertical" ? "✓ 从左往右滑动（右滑下页）" : "从左往右滑动（右滑下页）"}
                      buttonStyle="plain"
                      action={() => {
                        config.setValue({ ...config.value, pageDirection: "right_to_left" });
                        saveConfig({ pageDirection: "right_to_left" });
                      }}
                    />
                    <Button
                      title={config.value.pageDirection === "vertical" ? "✓ 上下滑动（上滑下页）" : "上下滑动（上滑下页）"}
                      buttonStyle="plain"
                      action={() => {
                        config.setValue({ ...config.value, pageDirection: "vertical" });
                        saveConfig({ pageDirection: "vertical" });
                      }}
                    />
                  </SettingsMenu>
                </HStack>

                { }
                </VStack>
            </SettingsSurface>
          </VStack>
        </Section>

        { }
        <Section>
          <VStack alignment="leading" spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }} listRowBackground={<></>} listRowSeparator="hidden">
            <ShelfHeader title="存储与缓存" caption="分项清理，或一次清除全部可重建数据" />
            <SettingsSurface>
              <VStack alignment="leading" spacing={12} padding={14} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                <HStack alignment="center" spacing={8} frame={{ maxWidth: "infinity" }}>
                  <Text font="body" foregroundStyle={labelColor()}>图片缓存</Text>
                  <Spacer />
                  <Text font="subheadline" foregroundStyle={secondaryLabelColor()}>{formatFileSize(cacheSize.value)}</Text>
                </HStack>
                <Text font="caption2" foregroundStyle={tertiaryLabelColor()} multilineTextAlignment="leading">
                  列表缩略图、详情图片和阅读图片缓存。磁盘缓存超过 512 MB 或 30 天会自动清理。
                </Text>
                <GlassActionButton
                  title="清理图片缓存"
                  systemImage="photo.badge.minus"
                  destructive
                  action={() => {
                    const res = clearImageCache();
                    refreshCacheSizes();
                    showCacheFeedback(
                      res.removed > 0 || res.runtimeRemoved > 0 ? "图片缓存已清理" : "图片缓存无需清理",
                      res.removed > 0 || res.runtimeRemoved > 0
                        ? `已删除 ${res.removed} 个图片文件，释放 ${formatFileSize(res.freed)}，并重置 ${res.runtimeRemoved} 项图片运行缓存。`
                        : "图片磁盘缓存和运行缓存均为空。",
                    );
                  }}
                />

                <HStack alignment="center" spacing={8} frame={{ maxWidth: "infinity" }}>
                  <Text font="body" foregroundStyle={labelColor()}>打包下载与残留</Text>
                  <Spacer />
                  <Text font="subheadline" foregroundStyle={secondaryLabelColor()}>{formatFileSize(downloadCacheSize.value)}</Text>
                </HStack>
                <Text font="caption2" foregroundStyle={tertiaryLabelColor()} multilineTextAlignment="leading">
                  已生成的 ZIP，以及异常退出后可能残留的打包临时目录。
                </Text>
                <GlassActionButton
                  title="清理打包下载"
                  systemImage="archivebox"
                  destructive
                  action={() => requestCacheClear("downloads")}
                />

                <HStack alignment="center" spacing={8} frame={{ maxWidth: "infinity" }}>
                  <Text font="body" foregroundStyle={labelColor()}>临时文件</Text>
                  <Spacer />
                  <Text font="subheadline" foregroundStyle={secondaryLabelColor()}>{formatFileSize(temporaryCacheSize.value)}</Text>
                </HStack>
                <GlassActionButton
                  title="清理临时文件"
                  systemImage="clock.arrow.circlepath"
                  destructive
                  action={() => {
                    const res = clearTemporaryCache();
                    refreshCacheSizes();
                    showCacheFeedback(
                      res.removed > 0 ? "临时文件已清理" : "临时文件无需清理",
                      res.removed > 0
                        ? `已删除 ${res.removed} 个异常残留临时项目，释放 ${formatFileSize(res.freed)}。`
                        : "没有发现 SEhViewer 临时残留。",
                    );
                  }}
                />

                <GlassActionButton
                  title="重置页面与内存缓存"
                  systemImage="memorychip"
                  destructive
                  action={() => {
                    const removed = clearAllRuntimeCaches();
                    refreshCacheSizes();
                    showCacheFeedback(
                      removed > 0 ? "页面与内存缓存已重置" : "页面与内存缓存无需重置",
                      removed > 0
                        ? `已清除 ${removed} 项缩略图、Sprite、阅读地址、主页列表和分页游标缓存。`
                        : "当前没有可清理的页面与内存缓存。",
                    );
                  }}
                />

                <GlassActionButton
                  title="彻底清理全部缓存"
                  systemImage="trash.slash"
                  destructive
                  action={() => requestCacheClear("all")}
                />

                {cacheFeedbackMessage.value ? (
                  <VStack
                    alignment="leading"
                    spacing={4}
                    padding={{ horizontal: 12, vertical: 10 }}
                    frame={{ maxWidth: "infinity", alignment: "leading" }}
                    fixedSize={{ horizontal: false, vertical: true }}
                    background={{ style: "#34C759", shape: { type: "rect", cornerRadius: 10, style: "continuous" } }}
                  >
                    <Text font="subheadline" fontWeight="semibold" foregroundStyle="#FFFFFF" frame={{ maxWidth: "infinity", alignment: "leading" }} fixedSize={{ horizontal: false, vertical: true }}>{cacheFeedbackTitle.value}</Text>
                    <Text font="caption2" foregroundStyle="#FFFFFF" multilineTextAlignment="leading" frame={{ maxWidth: "infinity", alignment: "leading" }} fixedSize={{ horizontal: false, vertical: true }}>{cacheFeedbackMessage.value}</Text>
                  </VStack>
                ) : null}

                <HStack alignment="center" spacing={8} frame={{ maxWidth: "infinity" }}>
                  <Text font="body" foregroundStyle={labelColor()}>本地 Cookie</Text>
                  <Spacer />
                  <Text font="subheadline" foregroundStyle={secondaryLabelColor()}>
                    {isLoggedIn.value ? "已保存" : "无"}
                  </Text>
                </HStack>
                <Text font="caption2" foregroundStyle={tertiaryLabelColor()} multilineTextAlignment="leading">
                  清除本地保存的 Cookie（含登录状态），图片缓存不受影响。退出登录只清输入框，这里会同时清除本机存储。
                </Text>
                <GlassActionButton
                  title="清除本地 Cookie"
                  systemImage="key.slash"
                  destructive
                  action={async () => {
                    const ok = await confirm({
                      title: "清除本地 Cookie",
                      message: "将清除本机保存的 Cookie 并退出登录，确定？",
                      confirmLabel: "清除",
                      cancelLabel: "取消",
                    });
                    if (!ok) return;
                    api.updateCookie([]);
                    api.exhentai = false;
                    saveConfig({ cookie: "", exhentai: false });
                    cookieDraft.setValue("");
                    cookieError.setValue("");
                    onLogin();
                    onExhentaiChange();
                    await alert({
                      title: "已清除",
                      message: "本地 Cookie 已清除，并已退出登录。",
                    });
                  }}
                />
              </VStack>
            </SettingsSurface>
          </VStack>
        </Section>

        { }
        <Section>
          <VStack alignment="leading" spacing={10} frame={{ maxWidth: "infinity", alignment: "leading" }} listRowBackground={<></>} listRowSeparator="hidden">
            <ShelfHeader title="关于" caption="个人使用 v2.4.9 · 自动更新 & 私有同步" />
            <SettingsSurface>
              <VStack alignment="leading" spacing={4} padding={14} frame={{ maxWidth: "infinity", alignment: "leading" }}>
                <Text font="body" foregroundStyle={labelColor()}>个人使用</Text>
                <Text font="caption" foregroundStyle={secondaryLabelColor()} multilineTextAlignment="leading">
                  基于 Suairk / JSEhViewer 修改（个人使用版）。Cookie 仅保存在本机钥匙串，更新脚本不会丢失。
                </Text>
              </VStack>
            </SettingsSurface>
          </VStack>
        </Section>
      </List>
    </ZStack>
  );
}



function loadConfig(): Config {
  try {
    const raw: string = Storage.get("ehviewer_config") as string;
    if (raw) {
      const saved = JSON.parse(raw);
      if (!saved.verticalReader137 || saved.readerMode==="tap" || !saved.swipe220) {
        return { ...defaultConfig, ...saved, readerMode: "swipe", pageDirection: "vertical" };
      }
      return { ...defaultConfig, ...saved,readerMode:"swipe" };
    }
  } catch {}
  return { ...defaultConfig };
}

const COOKIE_KEY = "sehviewer.account.cookie.v1";
function loadAccountCookie(): string {
  try {
    const secure = Keychain.get(COOKIE_KEY);
    if (secure) return secure;
  } catch {}
  try {
    const raw: string = Storage.get("ehviewer_config") as string;
    const legacy = raw ? String(JSON.parse(raw).cookie || "") : "";
    if (legacy) {
      if (Keychain.set(COOKIE_KEY, legacy, { accessibility: "unlocked_this_device", synchronizable: false }) && Keychain.get(COOKIE_KEY) === legacy) {
        const cfg = JSON.parse(raw);
        delete cfg.cookie;
        Storage.set("ehviewer_config", JSON.stringify(cfg));
      }
      return legacy;
    }
  } catch {}
  return "";
}
function saveAccountCookie(cookieStr: string): boolean {
  const value = cookieStr.trim();
  if (!value) return clearAccountCookie();
  try {
    const ok = Keychain.set(COOKIE_KEY, value, { accessibility: "unlocked_this_device", synchronizable: false }) && Keychain.get(COOKIE_KEY) === value;
    if (ok) {
      const raw: string = Storage.get("ehviewer_config") as string;
      if (raw) { const cfg = JSON.parse(raw); if (cfg.cookie) { delete cfg.cookie; Storage.set("ehviewer_config", JSON.stringify(cfg)); } }
    }
    return ok;
  } catch { return false; }
}
function clearAccountCookie(): boolean {
  try { Keychain.remove(COOKIE_KEY); } catch {}
  try {
    const raw: string = Storage.get("ehviewer_config") as string;
    if (raw) { const cfg = JSON.parse(raw); delete cfg.cookie; Storage.set("ehviewer_config", JSON.stringify(cfg)); }
  } catch {}
  return true;
}

function saveConfig(partial: Partial<Config>): void {
  const current = loadConfig();
  const updated: any = { ...current, ...partial, verticalReader137: true,swipe220:true,readerMode:"swipe" };
  delete updated.githubToken;
  if (typeof partial.cookie === "string") {
    if (partial.cookie) { if (saveAccountCookie(partial.cookie)) delete updated.cookie; }
    else { clearAccountCookie(); delete updated.cookie; }
  } else {
    delete updated.cookie;
  }
  try {
    Storage.set("ehviewer_config", JSON.stringify(updated));
  } catch {}
}



const updateVersion="2.4.9";
const updateKey="sehviewer.private.update.reader.v1";
const updateSource="https://api.github.com/repos/spikeZzzzzz/personal-use";
const updateRaw="https://raw.githubusercontent.com/spikeZzzzzz/personal-use/main";
const updateFiles=["api.ts","browser.tsx","filters.ts","github-sync.ts","local-library.ts","shelf.ts","tag-names.ts","types.ts","index.tsx","script.json"];
let checkingUpdate=false;
function updateToken(){try{return Keychain.get(updateKey)||""}catch{return ""}}
function updateMessage(msg:string){Storage.set(updateKey+".message",msg);return msg}
function newerVersion(v:string,current:string){
 const a=v.split(".").map(Number),b=current.split(".").map(Number);
 for(let i=0;i<3;i++)if(a[i]!==b[i])return a[i]>b[i];
 return false
}
async function privateFetch(path:string,token:string){
 let res;
 const headers:Record<string,string>={Accept:"application/vnd.github+json","User-Agent":"PersonalUse-Update","Cache-Control":"no-cache"};
 if(token)headers.Authorization="Bearer "+token;
 try{res=await fetch(updateSource+path,{method:"GET",redirect:"error",headers})}
 catch{throw Error("连接 GitHub 失败，请稍后重试")}
 if(res.status===401||res.status===403||res.status===404)throw Error("无法读取仓库更新（HTTP "+res.status+"）");
 if(res.status!==200)throw Error("检查失败 · HTTP "+res.status);
 try{return JSON.parse(await res.text())}catch{throw Error("GitHub 响应无效")}
}
async function readRelease(token:string){
 let info:any;
 try{
   const doc=await privateFetch("/contents/release.json?ref=main",token);
   if(doc.encoding!=="base64"||doc.size>16000||typeof doc.content!=="string")throw Error("更新清单无效");
   const data=Data.fromBase64String(doc.content.replace(/\s/g,""));
   if(!data)throw Error("无法读取更新清单");
   info=JSON.parse(data.toDecodedString());
 }catch(e){
   if(token)throw e;
   let res;
   try{res=await fetch(updateRaw+"/release.json?t="+Date.now(),{method:"GET",headers:{"Cache-Control":"no-cache"}})}
   catch{throw Error("连接 GitHub 失败，请稍后重试")}
   if(res.status!==200)throw Error("检查失败 · HTTP "+res.status);
   try{info=JSON.parse(await res.text())}catch{throw Error("更新清单无效")}
 }
 if(info.name!=="SEhViewer Shelf 200"||!/^\d+\.\d+\.\d+$/.test(info.version)||!/^[a-f0-9]{40}$/.test(info.blob)||!Number.isInteger(info.size)||info.size<1000||info.size>16000000)throw Error("更新清单不匹配");
 return info
}
async function fetchTextFile(name:string,sha:string,token:string){
 try{
   const blob=await privateFetch("/git/blobs/"+sha,token);
   if(blob.sha!==sha||blob.encoding!=="base64"||typeof blob.content!=="string")throw Error("文件校验失败 · "+name);
   const data=Data.fromBase64String(blob.content.replace(/\s/g,""));
   if(!data)throw Error("文件解码失败 · "+name);
   return data.toDecodedString();
 }catch(e){
   if(token)throw e;
   const res=await fetch(updateRaw+"/"+encodeURIComponent(name)+"?t="+Date.now(),{method:"GET",headers:{"Cache-Control":"no-cache"}});
   if(res.status!==200)throw Error("下载失败 · "+name+" HTTP "+res.status);
   return await res.text();
 }
}
function applyDirectUpdate(info:any,content:Record<string,string>){
 const fm=FileManager,root=(Script.directory||"").replace(/\/+$/,"");
 if(!root||!fm.existsSync(root+"/script.json"))throw Error("[路径] 当前环境不允许直接更新，请通过远程脚本导入新版");
 const current=JSON.parse(fm.readAsStringSync(root+"/script.json"));
 if(current.name!==info.name||current.entry!=="index.tsx")throw Error("[校验] 当前脚本标识不匹配");
 if(!newerVersion(info.version,current.version))return "本机已安装 "+current.version+"，重新运行即可";
 const before:Record<string,string>={};
 const changed:string[]=[];
 for(const f of updateFiles){
   before[f]=fm.existsSync(root+"/"+f)?fm.readAsStringSync(root+"/"+f):"";
   if(content[f]!==undefined&&content[f]!==before[f])changed.push(f);
 }
 if(!changed.length)return "本机文件已是最新";
 const backup=(fm.documentsDirectory||"").replace(/\/+$/,"")+"/sehPrivateUpdates/previous-"+current.version;
 try{fm.createDirectorySync(backup,true)}catch(e:any){throw Error("[备份目录] "+(e?.message||e))}
 for(const f of changed){
   try{if(before[f])fm.writeAsStringSync(backup+"/"+f,before[f])}catch(e:any){throw Error("[备份 "+f+"] "+(e?.message||e))}
 }
 const touched:string[]=[];
 try{
   for(const f of changed){
     touched.push(f);
     fm.writeAsStringSync(root+"/"+f,content[f]);
     if(fm.readAsStringSync(root+"/"+f)!==content[f])throw Error("写入校验失败 · "+f);
   }
 }catch(e:any){
   let ok=true;
   for(const f of touched.reverse())try{if(before[f])fm.writeAsStringSync(root+"/"+f,before[f])}catch{ok=false}
   throw Error("[写入] "+(e?.message||e)+(ok?"（原版本已恢复）":"（请重新导入）"))
 }
 return "已安装 "+info.version+"（更新 "+changed.length+" 个文件），请退出阅读器并重新运行"
}
function installRelease(info:any,archive:Data){
 const fm=FileManager,root=Script.directory;
 if(!root||!fm.existsSync(root+"/script.json"))throw Error("当前环境不允许直接更新，请在私有仓库下载新版");
 const current=JSON.parse(fm.readAsStringSync(root+"/script.json"));
 if(current.name!==info.name||current.entry!=="index.tsx")throw Error("当前脚本标识不匹配，请用原名导入新版");
 if(!newerVersion(info.version,current.version))return "本机已安装 "+current.version+"，重新运行即可";
 const base=fm.documentsDirectory+"/sehPrivateUpdates",dir=base+"/stage-"+Date.now();
 fm.createDirectorySync(dir,true);
 const backup=base+"/previous-"+current.version;
 if(!/^\d+\.\d+\.\d+$/.test(current.version))throw Error("本地版本号异常");
 let touched:string[]=[];
 try{
   fm.writeAsDataSync(dir+"/release.zip",archive);
   fm.createDirectorySync(dir+"/src",true);
   fm.unzipSync(dir+"/release.zip",dir+"/src");
   const config=JSON.parse(fm.readAsStringSync(dir+"/src/script.json"));
   if(config.version!==info.version||config.name!==current.name||config.entry!=="index.tsx"||config.remoteResource)throw Error("安装包与清单不符");
   const content:Record<string,string>={},before:Record<string,string>={};
   fm.createDirectorySync(backup,true);
   for(const f of updateFiles){
     const next=fm.readAsStringSync(dir+"/src/"+f);
     if(!next||next.length!==info.lengths[f])throw Error("更新文件不完整 · "+f);
     content[f]=next;before[f]=fm.readAsStringSync(root+"/"+f);
     fm.writeAsStringSync(backup+"/"+f,before[f]);
     if(fm.readAsStringSync(backup+"/"+f)!==before[f])throw Error("备份校验失败");
   }
   try{
     for(const f of updateFiles){
       if(content[f]===before[f])continue;
       touched.push(f);
       fm.writeAsStringSync(root+"/"+f,content[f]);
       if(fm.readAsStringSync(root+"/"+f)!==content[f])throw Error("写入校验失败")
     }
   }catch{
     let ok=true;
     for(const f of touched.reverse())try{if(fm.readAsStringSync(root+"/"+f)!==before[f])fm.writeAsStringSync(root+"/"+f,before[f]);if(fm.readAsStringSync(root+"/"+f)!==before[f])ok=false}catch{ok=false}
     throw Error(ok?"无法写入脚本，原版本已保留。请从私有仓库重新导入":"恢复未完成，请从私有仓库重新导入")
   }
   return "已安装 "+info.version+"，请退出当前阅读器并重新运行"
 }finally{try{if(fm.existsSync(dir))fm.removeSync(dir)}catch{}}
}
async function checkPrivateUpdate(draft="",automatic=false){
 if(checkingUpdate)return "正在检查，请稍候";
 const token=draft.trim()||updateToken();
 if(token&&!token.startsWith("github_pat_"))return "请使用 GitHub 精细权限令牌";
 checkingUpdate=true;
 try{
   const info=await readRelease(token);
   if(draft.trim()){
     if(!Keychain.set(updateKey,token,{accessibility:"unlocked_this_device",synchronizable:false})||updateToken()!==token)throw Error("本机钥匙串保存失败");
     Storage.set(updateKey+".auto","1")
   }
   Storage.set(updateKey+".last",String(Date.now()));
   if(!newerVersion(info.version,updateVersion))return updateMessage("已连接 · 当前版本 "+updateVersion+" 已是最新");
   if(automatic&&Storage.get(updateKey+".auto")==="0")return "已停用";
   let msg="";
   if(info.files&&typeof info.files==="object"){
     const content:Record<string,string>={};
     for(const f of updateFiles){
       const sha=info.files[f];
       if(!sha)throw Error("[清单] 缺少 "+f);
       const text=await fetchTextFile(f,sha,token);
       if(!text||text.length!==info.lengths[f])throw Error("[校验] 文件不完整 · "+f);
       content[f]=text;
     }
     const cfg=JSON.parse(content["script.json"]);
     if(cfg.version!==info.version||cfg.name!==info.name||cfg.entry!=="index.tsx"||cfg.remoteResource)throw Error("[校验] script.json 不匹配");
     msg=applyDirectUpdate(info,content);
   }else{
     const blob=await privateFetch("/git/blobs/"+info.blob,token);
     if(blob.sha!==info.blob||blob.size!==info.size||blob.encoding!=="base64"||typeof blob.content!=="string")throw Error("安装包信息不匹配");
     const data=Data.fromBase64String(blob.content.replace(/\s/g,""));
     if(!data)throw Error("安装包下载不完整");
     msg=installRelease(info,data);
   }
   updateMessage(msg);
   if(automatic)await alert({title:"自动更新",message:msg});
   return msg
 }catch(e:any){return updateMessage("更新未完成 · "+(e?.message||"请稍后重试"))}
 finally{checkingUpdate=false}
}
function startUpdateCheck(){
 if(Storage.get(updateKey+".auto")==="0")return;
 if(Date.now()-Number(Storage.get(updateKey+".last")||0)>=1800000)void checkPrivateUpdate("",true)
}
function PrivateUpdatePanel(){
 const dismiss=Navigation.useDismiss(),draft=useObservable(""),busy=useObservable(false),enabled=useObservable(Storage.get(updateKey+".auto")!=="0");
 const msg=useObservable(String(Storage.get(updateKey+".message")||"已默认开启启动自动更新（无需令牌）"));
 const check=async()=>{
   if(busy.value)return;busy.setValue(true);msg.setValue("正在检查 GitHub 更新…");
   try{msg.setValue(await checkPrivateUpdate(draft.value));draft.setValue("");enabled.setValue(Storage.get(updateKey+".auto")!=="0")}finally{busy.setValue(false)}
 };
 return <ScrollView navigationTitle="自动更新" navigationBarTitleDisplayMode="inline">
 <VStack alignment="leading" spacing={16} padding={18}>
 <Button title="返回" action={dismiss} buttonStyle="plain"/>
 <Text font="headline">个人使用 {updateVersion}</Text>
 <Text>{msg.value}</Text>
 <Text font="caption">仅从 spikeZzzzzz/personal-use 拉取程序代码，不上传 Cookie、收藏和历史。公开仓库无需填写令牌；以后若改回私有再填只读令牌即可。</Text>
 <SecureField title="只读令牌（公开仓库可留空）" value={draft.value} onChanged={v=>draft.setValue(v)} />
 <GlassActionButton title={busy.value?"检查中…":"立即检查更新"} systemImage="arrow.down.circle" disabled={busy.value} action={()=>void check()}/>
 <Text font="caption">默认在启动时自动检查（间隔至少 30 分钟）。发现更高版本会自动下载、校验、备份并安装，退出重开即可生效。</Text>
 <GlassActionButton title={enabled.value?"关闭启动自动更新":"开启启动自动更新"} systemImage="arrow.clockwise" disabled={busy.value} action={()=>{const v=!enabled.value;Storage.set(updateKey+".auto",v?"1":"0");enabled.setValue(v)}}/>
 <Button title="删除本机更新令牌" disabled={busy.value} action={()=>{if(checkingUpdate)return;Storage.set(updateKey+".auto","0");enabled.setValue(false);Keychain.remove(updateKey);draft.setValue("");msg.setValue(updateMessage(updateToken()?"删除失败，请重试":"已移除更新令牌"))}}/>
 </VStack></ScrollView>
}


function MainApp() {
  const rootDismiss = Navigation.useDismiss();
  useEffect(()=>{startUpdateCheck()},[]);
  const tabIndex = useObservable<number>(()=>readSpots(searchScope()).length ? 1 : 0);
  const isLoggedIn = useObservable(api.isLoggedIn);
  const exhentaiEnabled = useObservable(api.exhentai);
  const hideAIContent = useObservable(loadConfig().hideAIContent);
  const appearanceMode = useObservable<AppearanceMode>(currentAppearance);
  const appearanceScheme = useObservable<"light" | "dark">(resolvedAppearance);
  
  
  


  
  useEffect(() => {
    const config = loadConfig();
    currentAppearance = config.appearance || "system";
    resolvedAppearance = currentAppearance === "system" ? systemAppearance : currentAppearance;
    appearanceMode.setValue(currentAppearance);
    appearanceScheme.setValue(resolvedAppearance);
    const handleSystemAppearance = (value: "light" | "dark") => {
      if (currentAppearance !== "system" || resolvedAppearance === value) return;
      resolvedAppearance = value;
      appearanceScheme.setValue(value);
      notifyAppearanceChanged();
    };
    AppEvents.colorScheme.addListener(handleSystemAppearance);
    const savedCookie = loadAccountCookie();
    if (savedCookie) {
      const cookies = savedCookie
        .split(";")
        .map((pair: string) => {
          const [name, ...rest] = pair.trim().split("=");
          return { name: name.trim(), value: rest.join("=").trim() };
        })
        .filter((c: any) => c.name && c.value);
      if (cookies.length > 0) {
        api.updateCookie(cookies);
        isLoggedIn.setValue(api.isLoggedIn);
      }
    }
    api.exhentai = api.isLoggedIn && (!config.siteChosen140 || config.exhentai);
    exhentaiEnabled.setValue(api.exhentai);
    const unsubscribeSync = subscribeLocalLibrary(() => { if (!isApplyingRemoteLibraryMerge()) scheduleGitHubUpload(); });
    const syncStatus = getGitHubSyncStatus();
    if (syncStatus.connected && syncStatus.meta?.lastLocalChangeAt) uploadGitHubData().catch(() => {});
    return () => {
      AppEvents.colorScheme.removeListener(handleSystemAppearance);
      unsubscribeSync();
    };
  }, []);

  return (
    <TabView
      tabIndex={tabIndex.value}
      onTabIndexChanged={(v) => tabIndex.setValue(v)}
      preferredColorScheme={appearanceScheme.value}
    >
      { }
      <NavigationStack tag={0} tabItem={<Label title="浏览" systemImage="photo.on.rectangle" />}>
        <BrowseView refreshSignal={exhentaiEnabled.value} hideAIContent={hideAIContent.value} onExit={rootDismiss} />
      </NavigationStack>

      { }
      <NavigationStack tag={1} tabItem={<Label title="搜索" systemImage="magnifyingglass" />}>
        <SearchView key={searchScope()} hideAIContent={hideAIContent.value} />
      </NavigationStack>

      { }
      <NavigationStack tag={2} tabItem={<Label title="收藏" systemImage="heart.fill" />}>
        <AccountFavorites key={searchScope()} active={tabIndex.value===2} hideAI={hideAIContent.value} embedded={true}/>
      </NavigationStack>
      <NavigationStack tag={3} tabItem={<Label title="更多" systemImage="ellipsis.circle.fill" />}>
        <SettingsView
          isLoggedIn={isLoggedIn}
          onLogin={() => { isLoggedIn.setValue(api.isLoggedIn); exhentaiEnabled.setValue(api.exhentai); }}
          onExhentaiChange={() => { exhentaiEnabled.setValue(api.exhentai); }}
          onContentPreferenceChange={(enabled) => { hideAIContent.setValue(enabled); }}
          onAppearanceChange={() => {
            appearanceMode.setValue(currentAppearance);
            appearanceScheme.setValue(resolvedAppearance);
          }}
          onExit={rootDismiss}
        />
      </NavigationStack>
    </TabView>
  );
}



function AppRoot() {
  return (
    <EnvironmentValuesReader keys={["colorScheme"]}>
      {(environment) => {
        systemAppearance = environment.colorScheme;
        if (currentAppearance === "system") resolvedAppearance = systemAppearance;
        return <MainApp />;
      }}
    </EnvironmentValuesReader>
  );
}

async function run() {
  
  currentAppearance = loadConfig().appearance || "system";
  resolvedAppearance = currentAppearance === "system" ? systemAppearance : currentAppearance;
  await presentFull(
    <NavigationStack>
      <AppRoot />
    </NavigationStack>,
  );
  Script.exit();
}

run();

