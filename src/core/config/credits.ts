/** Third-party 3D assets shown in the footer (CC BY requires visible attribution). See ATTRIBUTIONS.md. */
export interface AssetCredit {
  title: string
  author: string
  url: string
  license: string
  licenseUrl: string
}

const CC_BY_3 = { license: 'CC BY 3.0', licenseUrl: 'https://creativecommons.org/licenses/by/3.0/' } as const
const CC_BY_4 = { license: 'CC BY 4.0', licenseUrl: 'https://creativecommons.org/licenses/by/4.0/' } as const
const CC0 = { license: 'CC0', licenseUrl: 'https://creativecommons.org/publicdomain/zero/1.0/' } as const

export const ASSET_CREDITS: AssetCredit[] = [
  { title: 'T-shirt', author: 'Poly by Google', url: 'https://poly.pizza/m/bdOMzzh-fSl', ...CC_BY_3 },
  { title: 'Cap', author: 'Michael Fuchs', url: 'https://poly.pizza/m/7V3WmCnNaUo', ...CC_BY_3 },
  { title: 'Baseball cap', author: 'jeremy', url: 'https://poly.pizza/m/dzfCdDABuiQ', ...CC_BY_3 },
  {
    title: 'SunglassesKhronos',
    author: 'Eric Chadwick / Darmstadt Graphics Group',
    url: 'https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/SunglassesKhronos',
    ...CC_BY_4,
  },
  { title: 'Glasses', author: 'iPoly3D', url: 'https://poly.pizza/m/p5QgQxkMBE', ...CC0 },
  { title: 'Glasses', author: 'iPoly3D', url: 'https://poly.pizza/m/9SQY3Gsq2s', ...CC0 },
]
