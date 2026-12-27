import { Image, ZStack } from "scripting"
import { carBounds } from "./widget-images"

type ThemeCarProps = {
  car: UIImage
  width: number
  height: number
  // offset 是原生修饰符，若以同名参数传入，组件和子视图会各平移一次。
  slotOffset: { x: number; y: number }
}

export function ThemeCar({ car, width, height, slotOffset }: ThemeCarProps) {
  const box = typeof carBounds === "function" ? carBounds(car) : undefined
  if (!box || !(car.width > 0 && car.height > 0)) {
    return <Image image={car} resizable scaleToFit renderingMode="original" widgetAccentedRenderingMode="fullColor"
      frame={{width, height}} offset={slotOffset} accessibilityLabel="车辆图片"/>
  }

  // 等比缩放整张图，再把可见车身的中心移到主题为它预留的区域中心。
  const scale = Math.min(width / (car.width * box.w), height / (car.height * box.h))
  const frame = { width: car.width * scale, height: car.height * scale }
  const shift = {
    x: (0.5 - box.x - box.w / 2) * frame.width,
    y: (0.5 - box.y - box.h / 2) * frame.height,
  }
  return <ZStack frame={{width, height}} clipped offset={slotOffset}>
    <Image image={car} resizable scaleToFit renderingMode="original" widgetAccentedRenderingMode="fullColor"
      frame={frame} offset={shift} accessibilityLabel="车辆图片"/>
  </ZStack>
}
