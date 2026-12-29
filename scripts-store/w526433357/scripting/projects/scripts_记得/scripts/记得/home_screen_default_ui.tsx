import App from './app'

/** 由主页标签直接挂载，不弹出主页面，不退出常驻实例。 */
export default function HomeScreenView() {
  return <App embedded />
}
