import { Button, Script, Text, Widget } from "scripting";
import { ReloadIntent } from "./app_intents";
import { api } from "./class/api";
import { View as Small, WidgetData } from "./widget/small";
import { View as Medium } from "./widget/medium";
import { View as Circular } from "./widget/circular";
import { View as Inline } from "./widget/inline";

const reloadButton = (node: JSX.Element) => (
  <Button intent={ReloadIntent(undefined)} buttonStyle={"plain"}>
    {node}
  </Button>
);

function makeWidgetView(props: WidgetData): JSX.Element {
  switch (Widget.family) {
    case "accessoryCircular":
      return reloadButton(<Circular {...props} />);
    case "accessoryInline":
    case "accessoryRectangular":
      return reloadButton(<Inline {...props} />);
    case "systemSmall":
      return reloadButton(<Small {...props} />);
    case "systemMedium":
    case "systemLarge":
    case "systemExtraLarge":
      return reloadButton(<Medium {...props} />);
    default:
      throw new Error("未适配的 Widget 尺寸");
  }
}

async function renderWidget(): Promise<void> {
  let view: JSX.Element;

  try {
    if (!api.token) throw new Error("请填写 Token");

    const data = await api.getBalance();
    if (!data.is_available) throw new Error("账户余额不可用");
    const info = data.balance_infos[0];
    if (!info) throw new Error("未获取到余额信息");

    const total = parseFloat(info.total_balance) || 0;
    const spend = api.getTodaySpend(total);
    const { weekly, average } = api.getWeeklySpend();
    const props: WidgetData = {
      currency: info.currency,
      total,
      granted: parseFloat(info.granted_balance) || 0,
      toppedUp: parseFloat(info.topped_up_balance) || 0,
      spend,
      weekly,
      average,
    };
    view = makeWidgetView(props);
  } catch (error) {
    view = <Text>{String(error)}</Text>;
  }

  Widget.present(view);
  Script.exit();
}

renderWidget();
