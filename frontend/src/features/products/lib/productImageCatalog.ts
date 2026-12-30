export interface ProductCatalogImageEntry {
  readonly url: string
  readonly name: string
}

export const PRODUCT_IMAGE_CATALOG: Readonly<Record<string, ProductCatalogImageEntry>> = {
  'GAS12-PLX': { url: '/images/products/catalog/gas12-plx.png', name: 'Gas Petrolimex 12kg (van chụp)' },
  'GAS12-SP': { url: '/images/products/catalog/gas12-sp.png', name: 'Gas Saigon Petro 12kg' },
  'GAS12-PV': { url: '/images/products/catalog/gas12-pv.png', name: 'Gas PetroVietnam 12kg (PV Gas)' },
  'GAS12-GD': { url: '/images/products/catalog/gas12-gd.png', name: 'Gas Gia Đình 12kg' },
  'GAS12-TT': { url: '/images/products/catalog/gas12-tt.png', name: 'Gas TotalGaz 12kg' },

  'GAS45-PLX': { url: '/images/products/catalog/gas45-plx.png', name: 'Gas Petrolimex công nghiệp 45kg' },
  'GAS45-SP': { url: '/images/products/catalog/gas45-sp.png', name: 'Gas Saigon Petro công nghiệp 45kg' },
  'GAS45-PV': { url: '/images/products/catalog/gas45-pv.png', name: 'Gas PetroVietnam công nghiệp 45kg' },
  'GAS45-GD': { url: '/images/products/catalog/gas45-gd.png', name: 'Gas Gia Đình công nghiệp 45kg' },

  'GAO-ST25-VG5': { url: '/images/products/catalog/gao-st25-vg5.png', name: 'Vua Gạo ST25 5kg' },
  'GAO-HNT-TL5': { url: '/images/products/catalog/gao-hnt-tl5.png', name: 'Gạo Hạt Ngọc Trời Thiên Long 5kg' },
  'GAO-HNT-BD5': { url: '/images/products/catalog/gao-hnt-bd5.png', name: 'Gạo Hạt Ngọc Trời Bắc Đẩu 5kg' },
  'GAO-NH-10': { url: '/images/products/catalog/gao-nh-10.png', name: 'Gạo Nàng Hoa 10kg' },
  'GAO-NH-25': { url: '/images/products/catalog/gao-nh-25.png', name: 'Gạo Nàng Hoa 25kg' },

  'NUOC-LV-19L': { url: '/images/products/catalog/nuoc-lv-19l.png', name: 'Nước khoáng La Vie bình 19L' },
  'NUOC-LV-VIVA': { url: '/images/products/catalog/nuoc-lv-viva.png', name: 'Nước tinh khiết La Vie Viva có vòi 18.5L' },
  'NUOC-VH-20L': { url: '/images/products/catalog/nuoc-vh-20l.png', name: 'Nước khoáng Vĩnh Hảo bình 20L' },
  'NUOC-VHW-20L': { url: '/images/products/catalog/nuoc-vhw-20l.png', name: 'Nước tinh khiết Vihawa bình 20L' },
  'NUOC-IL-19L': { url: '/images/products/catalog/nuoc-il-19l.png', name: 'Nước uống Ion-Life bình 19L' },
  'NUOC-BD-19L': { url: '/images/products/catalog/nuoc-bd-19l.png', name: 'Nước tinh khiết Bidrico bình 19L' },
  'NUOC-AQF-500': { url: '/images/products/catalog/nuoc-aqf-500.png', name: 'Nước Aquafina thùng 24 chai 500ml' },
  'NUOC-STR-20L': { url: '/images/products/catalog/nuoc-str-20l.png', name: 'Nước Satori bình 20L' },

  'BEP-RN-360': { url: '/images/products/catalog/bep-rn-360.png', name: 'Bếp gas đôi Rinnai RV-360(G)N' },
  'BEP-RN-260': { url: '/images/products/catalog/bep-rn-260.png', name: 'Bếp gas đôi Rinnai RV-260(G)N' },
  'BEP-RN-375': { url: '/images/products/catalog/bep-rn-375.png', name: 'Bếp gas đôi Rinnai RV-375(G)N' },
  'BEP-RN-4680': { url: '/images/products/catalog/bep-rn-4680.png', name: 'Bếp gas đôi Rinnai RV-4680(G)' },
  'BEP-RN-715GL': { url: '/images/products/catalog/bep-rn-715gl.png', name: 'Bếp gas đôi Rinnai RV-715Slim(GL-D)' },
  'BEP-RN-AM2G': { url: '/images/products/catalog/bep-rn-am2g.png', name: 'Bếp gas âm Rinnai RVB-2Gi(B)' },

  'BEP-NM-601': { url: '/images/products/catalog/bep-nm-601.png', name: 'Bếp gas đôi Namilux NA-601ASM' },
  'BEP-NM-682': { url: '/images/products/catalog/bep-nm-682.png', name: 'Bếp gas đôi Namilux NA-682AFM' },
  'BEP-NM-705': { url: '/images/products/catalog/bep-nm-705.png', name: 'Bếp gas đôi Namilux NA-705AXM' },
  'BEP-NM-DL2163': { url: '/images/products/catalog/bep-nm-dl2163.png', name: 'Bếp gas đôi Namilux DL2163' },
  'BEP-NM-DL2463': { url: '/images/products/catalog/bep-nm-dl2463.png', name: 'Bếp gas đôi Namilux DL2463' },
  'BEP-NM-MINI2': { url: '/images/products/catalog/bep-nm-mini2.png', name: 'Bếp gas mini Namilux Mother NA-242PF' },

  'BEP-SH-3105': { url: '/images/products/catalog/bep-sh-3105.png', name: 'Bếp gas đôi Sunhouse SHB3105MD' },
  'BEP-SH-3223': { url: '/images/products/catalog/bep-sh-3223.png', name: 'Bếp gas đôi Sunhouse SHB3223MT' },
  'BEP-SH-3365': { url: '/images/products/catalog/bep-sh-3365.png', name: 'Bếp gas đôi Sunhouse SHB3365' },
  'BEP-SH-AM88': { url: '/images/products/catalog/bep-sh-am88.png', name: 'Bếp gas đôi Sunhouse Mama MMB0782L' },

  'BEP-PL-V71': { url: '/images/products/catalog/bep-pl-v71.png', name: 'Bếp gas đôi Paloma PA-V71ER' },
  'BEP-PL-7PSJ': { url: '/images/products/catalog/bep-pl-7psj.png', name: 'Bếp gas đôi Paloma PA-7PSJ' },
  'BEP-SK-690G': { url: '/images/products/catalog/bep-sk-690g.png', name: 'Bếp gas đôi Sakura SG-690G' },
  'BEP-BS-290': { url: '/images/products/catalog/bep-bs-290.png', name: 'Bếp gas đôi Bluestar NG-5780C' },
  'BEP-CN-5A1': { url: '/images/products/catalog/bep-cn-5a1.png', name: 'Bếp gas công nghiệp Wonderful 5A1' },

  'LK-DIEU-RN': { url: '/images/products/catalog/lk-dieu-rn.png', name: 'Điếu inox bếp gas Rinnai' },
  'LK-MD-NM601': { url: '/images/products/catalog/lk-md-nm601.png', name: 'Mâm chia lửa đồng Namilux' },
  'LK-KIENG-CG': { url: '/images/products/catalog/lk-kieng-cg.png', name: 'Kiềng chắn gió tiết kiệm gas 5 chân' },
  'LK-NUT-KIM': { url: '/images/products/catalog/lk-nut-kim.png', name: 'Núm vặn bếp gas hợp kim nhôm' },
  'LK-NUT-8MM': { url: '/images/products/catalog/lk-nut-8mm.png', name: 'Núm vặn bếp gas nhựa trục 8mm' },
  'LK-VAN-CHUP': { url: '/images/products/catalog/lk-van-chup.png', name: 'Van chụp gas Petrolimex' },
  'LK-DAY-THEP': { url: '/images/products/catalog/lk-day-thep.png', name: 'Dây dẫn gas lõi thép chống chuột' },
}

export function getCatalogProductImage(code?: string | null): string | null {
  if (!code) return null
  const entry = PRODUCT_IMAGE_CATALOG[code.trim().toUpperCase()]
  return entry ? entry.url : null
}
